import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  addMemoryOptimistic,
  deleteMemory,
  getUserMemories,
  subscribeUserMemories,
  updateMemory,
} from "./memories.service";
import {
  uploadToCloudinary,
  type CloudinaryUploadResult,
} from "./mediaUpload.service";
import { offlineSyncService } from "../offline/offlineSync.service";
import { extractPdfText } from "../../ai/pdfText";
import type { MediaMemoryType, Memory, MemoryPatch } from "../../shared/types";
import { getErrorMessage } from "../../shared/utils/errors";
import { sortMemoriesByDate } from "../../shared/utils/format";
import { validateMediaFile } from "./media.utils";
import { useAuth } from "../auth/useAuth";
import { MemoriesContext } from "./memories.context";
import { analyzeMemory, type AnalysisMemory } from "../../ai/memoryAnalysis.service";
import { useToast } from "../../shared/toast/useToast";

export function MemoriesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [analyzingIds, setAnalyzingIds] = useState<string[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [memoriesError, setMemoriesError] = useState("");

  const refreshMemories = useCallback(async () => {
    if (!user) {
      setMemories([]);
      setLoadedUid(null);
      return;
    }

    setRefreshing(true);
    setMemoriesError("");

    try {
      const data = await getUserMemories(user.uid);
      setMemories(sortMemoriesByDate(data));
      setLoadedUid(user.uid);
    } catch (err) {
      setMemoriesError(getErrorMessage(err));
      setLoadedUid(user.uid);
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    void offlineSyncService.setUserId(user?.uid ?? null);
    if (!user) {
      return;
    }

    const unsubscribe = subscribeUserMemories(
      user.uid,
      (data) => {
        setMemories(sortMemoriesByDate(data));
        setMemoriesError("");
        setLoadedUid(user.uid);
      },
      (err) => {
        setMemoriesError(getErrorMessage(err));
        setLoadedUid(user.uid);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [user]);

  /** Analyse IA hybride (local / Cloud) puis enregistrement du résultat — n'échoue jamais bruyamment. */
  const runAnalysis = useCallback(
    async (memoryId: string, memory: AnalysisMemory, file?: Blob) => {
      if (!user) return;
      setAnalyzingIds((prev) => (prev.includes(memoryId) ? prev : [...prev, memoryId]));

      try {
        const { analysis, extractedText } = await analyzeMemory({ memory, file });
        const patch: MemoryPatch = {
          analysis,
          summary: analysis.summary,
          category: analysis.category,
          tags: analysis.tags,
          aiInferenceSource: analysis.source,
          ...(extractedText ? { extractedText } : {}),
        };

        // JSON → supprime tout `undefined` imbriqué, que Firestore refuse.
        const safePatch = JSON.parse(JSON.stringify(patch)) as MemoryPatch;
        await updateMemory(memoryId, user.uid, safePatch);
        setMemories((prev) =>
          prev.map((item) => (item.id === memoryId ? { ...item, ...safePatch } : item))
        );

        showToast({
          type: "success",
          title: "Souvenir analysé",
          message:
            analysis.source === "on_device"
              ? "Analysé sur votre appareil (Gemini Nano)."
              : "Analysé par Gemini Cloud.",
        });
      } catch (err) {
        const errorMsg = getErrorMessage(err);
        await offlineSyncService.enqueueAnalysis({
          userId: user.uid,
          memoryId,
          memorySnapshot: memory,
          error: errorMsg,
        });
        showToast({
          type: "warning",
          title: "Analyse IA en attente",
          message: errorMsg,
          durationMs: 6500,
        });
      } finally {
        setAnalyzingIds((prev) => prev.filter((id) => id !== memoryId));
      }
    },
    [user, showToast]
  );

  const analyzeExistingMemory = useCallback(
    async (memoryId: string) => {
      const target = memories.find((item) => item.id === memoryId);
      if (!target) return;
      await runAnalysis(memoryId, target);
    },
    [memories, runAnalysis]
  );

  const createNoteMemory = useCallback(
    async (title: string, content: string) => {
      if (!user) throw new Error("Vous devez être connecté.");
      const cleanTitle = title.trim();
      const cleanContent = content.trim();
      if (!cleanTitle || !cleanContent) {
        throw new Error("Veuillez renseigner un titre et un contenu.");
      }

      const { id, writePromise } = addMemoryOptimistic(user.uid, {
        title: cleanTitle,
        content: cleanContent,
        type: "note",
      });

      const optimisticMemory: Memory = {
        id,
        userId: user.uid,
        title: cleanTitle,
        content: cleanContent,
        type: "note",
        hasPendingWrites: true,
        syncStatus: navigator.onLine ? "synchronizing" : "waiting_for_sync",
        createdAt: { seconds: Math.floor(Date.now() / 1000) },
      };

      setMemories((prev) => sortMemoriesByDate([optimisticMemory, ...prev]));

      void writePromise.catch(() => {
        setMemories((prev) =>
          prev.map((m) => (m.id === id ? { ...m, syncStatus: "sync_failed" } : m))
        );
      });

      void runAnalysis(id, { type: "note", title: cleanTitle, content: cleanContent });
      return id;
    },
    [user, runAnalysis]
  );

  const uploadMediaMemory = useCallback(
    async (
      file: File,
      expectedType?: MediaMemoryType,
      customTitle?: string
    ): Promise<CloudinaryUploadResult> => {
      if (!user) throw new Error("Vous devez être connecté.");

      const validated = validateMediaFile(file, expectedType);
      const mediaTitle = customTitle?.trim() || validated.file.name;

      // Mode hors-ligne ou erreur réseau : stockage durable dans IndexedDB + mémoire locale immédiate
      const saveOfflineMedia = async (): Promise<CloudinaryUploadResult> => {
        let extractedText: string | undefined;
        if (validated.mediaType === "pdf") {
          try {
            const text = await extractPdfText(validated.file);
            if (text.length >= 40) {
              extractedText = text.slice(0, 20_000);
            }
          } catch {
            // Ignorer si l'extraction échoue
          }
        }

        const { id: mediaId, writePromise } = addMemoryOptimistic(user.uid, {
          title: mediaTitle,
          content: "",
          type: validated.mediaType,
          bytes: validated.file.size,
          originalFilename: validated.file.name,
          mimeType: validated.file.type,
          uploadStatus: "PENDING_UPLOAD",
          ...(extractedText ? { extractedText } : {}),
        });

        await offlineSyncService.enqueueUpload({
          userId: user.uid,
          memoryId: mediaId,
          mediaType: validated.mediaType,
          file: validated.file,
          customTitle: mediaTitle,
        });

        const optimisticMemory: Memory = {
          id: mediaId,
          userId: user.uid,
          title: mediaTitle,
          content: "",
          type: validated.mediaType,
          bytes: validated.file.size,
          originalFilename: validated.file.name,
          mimeType: validated.file.type,
          uploadStatus: "PENDING_UPLOAD",
          hasPendingWrites: true,
          syncStatus: "saved_locally",
          ...(extractedText ? { extractedText } : {}),
          createdAt: { seconds: Math.floor(Date.now() / 1000) },
        };

        setMemories((prev) => sortMemoriesByDate([optimisticMemory, ...prev]));
        void writePromise.catch(() => undefined);

        void runAnalysis(
          mediaId,
          {
            type: validated.mediaType,
            title: mediaTitle,
            content: "",
            mimeType: validated.file.type,
            originalFilename: validated.file.name,
            ...(extractedText ? { extractedText } : {}),
          },
          validated.file
        );

        return {
          url: "",
          publicId: "",
          resourceType: validated.resourceType,
          format: validated.file.name.split(".").pop() || "",
          bytes: validated.file.size,
          originalFilename: validated.file.name,
          mediaType: validated.mediaType,
          mimeType: validated.file.type,
        };
      };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return saveOfflineMedia();
      }

      try {
        const result = await uploadToCloudinary(
          validated.file,
          validated.mediaType
        );

        const { id: mediaId, writePromise } = addMemoryOptimistic(user.uid, {
          title: mediaTitle,
          content: result.url,
          type: result.mediaType,
          url: result.url,
          publicId: result.publicId,
          resourceType: result.resourceType,
          format: result.format,
          bytes: result.bytes,
          originalFilename: result.originalFilename,
          mimeType: result.mimeType,
          uploadStatus: "SYNCHRONIZED",
        });

        void writePromise.catch(() => undefined);
        void runAnalysis(
          mediaId,
          {
            type: result.mediaType,
            title: mediaTitle,
            content: result.url,
            url: result.url,
            mimeType: result.mimeType,
            originalFilename: result.originalFilename,
          },
          validated.file
        );
        return result;
      } catch {
        // Repli durable si Cloudinary est injoignable
        return saveOfflineMedia();
      }
    },
    [user, runAnalysis]
  );

  const patchMemory = useCallback(
    async (memoryId: string, patch: MemoryPatch) => {
      if (!user) throw new Error("Vous devez être connecté.");

      await updateMemory(memoryId, user.uid, patch);
      setMemories((prev) =>
        prev.map((item) =>
          item.id === memoryId ? { ...item, ...patch } : item
        )
      );
    },
    [user]
  );

  const removeMemory = useCallback(
    async (memoryId: string) => {
      if (!user) throw new Error("Vous devez être connecté.");

      await deleteMemory(memoryId, user.uid);
      setMemories((prev) => prev.filter((item) => item.id !== memoryId));
    },
    [user]
  );

  const isInitialLoading = Boolean(user && loadedUid !== user.uid);

  return (
    <MemoriesContext.Provider
      value={{
        memories: user ? memories : [],
        memoriesLoading: isInitialLoading || refreshing,
        memoriesError: user ? memoriesError : "",
        analyzingIds,
        analyzeExistingMemory,
        refreshMemories,
        createNoteMemory,
        uploadMediaMemory,
        patchMemory,
        removeMemory,
      }}
    >
      {children}
    </MemoriesContext.Provider>
  );
}
