import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../../config/firebase";
import { uploadToCloudinary } from "../memories/mediaUpload.service";
import { analyzeMemory, type AnalysisMemory } from "../../ai/memoryAnalysis.service";
import { checkOnDeviceAvailability } from "../../ai/hybridAi.service";
import {
  deletePendingAnalysis,
  deletePendingUpload,
  getLastSyncTime,
  getPendingAnalysesForUser,
  getPendingUploadByMemoryId,
  getPendingUploadsForUser,
  savePendingAnalysis,
  savePendingUpload,
  setLastSyncTime,
  type PendingAnalysisJob,
  type PendingUploadJob,
} from "./offline.db";
import type { MediaMemoryType, MemoryPatch } from "../../shared/types";
import { getErrorMessage } from "../../shared/utils/errors";

export interface OfflineSyncState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingUploads: PendingUploadJob[];
  pendingAnalyses: PendingAnalysisJob[];
  completedUploadsCount: number;
  lastSyncAt: number | null;
}

type SyncListener = (state: OfflineSyncState) => void;

class OfflineSyncService {
  private userId: string | null = null;
  private isOnline: boolean = typeof navigator !== "undefined" ? navigator.onLine : true;
  private isSyncing = false;
  private pendingUploads: PendingUploadJob[] = [];
  private pendingAnalyses: PendingAnalysisJob[] = [];
  private completedUploadsCount = 0;
  private lastSyncAt: number | null = null;
  private listeners = new Set<SyncListener>();
  private initializedListeners = false;

  constructor() {
    this.attachNetworkListeners();
  }

  private attachNetworkListeners() {
    if (this.initializedListeners || typeof window === "undefined") return;
    this.initializedListeners = true;

    window.addEventListener("online", () => {
      this.isOnline = true;
      this.emit();
      void this.syncNow();
    });

    window.addEventListener("offline", () => {
      this.isOnline = false;
      this.emit();
    });
  }

  public getState(): OfflineSyncState {
    return {
      isOnline: this.isOnline,
      isSyncing: this.isSyncing,
      pendingUploads: this.pendingUploads,
      pendingAnalyses: this.pendingAnalyses,
      completedUploadsCount: this.completedUploadsCount,
      lastSyncAt: this.lastSyncAt,
    };
  }

  public subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  public async setUserId(userId: string | null): Promise<void> {
    this.userId = userId;
    if (!userId) {
      this.pendingUploads = [];
      this.pendingAnalyses = [];
      this.completedUploadsCount = 0;
      this.emit();
      return;
    }

    await this.reloadFromDb();
    if (this.isOnline) {
      void this.syncNow();
    }
  }

  public async reloadFromDb(): Promise<void> {
    if (!this.userId) return;
    const [uploads, analyses, lastSync] = await Promise.all([
      getPendingUploadsForUser(this.userId),
      getPendingAnalysesForUser(this.userId),
      getLastSyncTime(),
    ]);

    // Réinitialiser les tâches interrompues (PROCESSING -> PENDING) après un rechargement de page.
    for (const job of uploads) {
      if (job.status === "PROCESSING") {
        job.status = "PENDING";
        job.updatedAt = Date.now();
        await savePendingUpload(job);
      }
    }
    for (const job of analyses) {
      if (job.status === "PROCESSING") {
        job.status = "PENDING";
        job.updatedAt = Date.now();
        await savePendingAnalysis(job);
      }
    }

    this.pendingUploads = uploads.sort((a, b) => a.createdAt - b.createdAt);
    this.pendingAnalyses = analyses.sort((a, b) => a.createdAt - b.createdAt);
    this.lastSyncAt = lastSync;
    this.emit();
  }

  public async enqueueUpload(params: {
    userId: string;
    memoryId: string;
    mediaType: MediaMemoryType;
    file: File;
    customTitle?: string;
  }): Promise<PendingUploadJob> {
    const existing = await getPendingUploadByMemoryId(params.memoryId);
    if (existing) return existing;

    const now = Date.now();
    const job: PendingUploadJob = {
      id: `upload_${params.memoryId}`,
      userId: params.userId,
      memoryId: params.memoryId,
      mediaType: params.mediaType,
      fileBlob: params.file,
      filename: params.file.name,
      mimeType: params.file.type || "application/octet-stream",
      bytes: params.file.size,
      customTitle: params.customTitle,
      status: "PENDING",
      progress: 0,
      retries: 0,
      createdAt: now,
      updatedAt: now,
    };

    await savePendingUpload(job);
    await this.reloadFromDb();
    return job;
  }

  public async enqueueAnalysis(params: {
    userId: string;
    memoryId: string;
    memorySnapshot: AnalysisMemory;
    error?: string;
  }): Promise<PendingAnalysisJob> {
    const now = Date.now();
    const job: PendingAnalysisJob = {
      id: `analysis_${params.memoryId}`,
      userId: params.userId,
      memoryId: params.memoryId,
      memorySnapshot: params.memorySnapshot,
      status: params.error ? "FAILED" : "PENDING",
      error: params.error,
      retries: 0,
      createdAt: now,
      updatedAt: now,
    };

    await savePendingAnalysis(job);
    await this.reloadFromDb();
    return job;
  }

  public async retryAll(): Promise<void> {
    for (const job of this.pendingUploads) {
      if (job.status === "FAILED") {
        job.status = "PENDING";
        job.error = undefined;
        job.updatedAt = Date.now();
        await savePendingUpload(job);
      }
    }
    for (const job of this.pendingAnalyses) {
      if (job.status === "FAILED") {
        job.status = "PENDING";
        job.error = undefined;
        job.updatedAt = Date.now();
        await savePendingAnalysis(job);
      }
    }
    await this.reloadFromDb();
    await this.syncNow();
  }

  public async syncNow(): Promise<void> {
    if (!this.userId || this.isSyncing) return;
    this.isSyncing = true;
    this.emit();

    try {
      await this.processPendingUploads();
      await this.processPendingAnalyses();

      const now = Date.now();
      await setLastSyncTime(now);
      this.lastSyncAt = now;
    } finally {
      this.isSyncing = false;
      await this.reloadFromDb();
    }
  }

  private async processPendingUploads(): Promise<void> {
    if (!this.isOnline || !this.userId) return;

    const jobs = this.pendingUploads.filter((j) => j.status === "PENDING");
    for (const job of jobs) {
      if (!this.isOnline) break;

      try {
        job.status = "PROCESSING";
        job.progress = 20;
        job.updatedAt = Date.now();
        await savePendingUpload(job);
        this.emit();

        const file = new File([job.fileBlob], job.filename, { type: job.mimeType });
        const result = await uploadToCloudinary(file, job.mediaType);

        job.progress = 85;
        await savePendingUpload(job);
        this.emit();

        const memoryRef = doc(db, "memories", job.memoryId);
        await updateDoc(memoryRef, {
          url: result.url,
          content: result.url,
          publicId: result.publicId,
          resourceType: result.resourceType,
          format: result.format,
          bytes: result.bytes,
          originalFilename: result.originalFilename,
          mimeType: result.mimeType,
          uploadStatus: "SYNCHRONIZED",
          updatedAt: serverTimestamp(),
        });

        // Supprimer le Blob local uniquement après confirmation Cloudinary + Firestore.
        await deletePendingUpload(job.id);
        this.completedUploadsCount += 1;
      } catch (err) {
        job.status = "FAILED";
        job.progress = 0;
        job.retries += 1;
        job.error = getErrorMessage(err);
        job.updatedAt = Date.now();
        await savePendingUpload(job);

        // Mettre à jour le statut d'erreur dans Firestore (local cache).
        try {
          const memoryRef = doc(db, "memories", job.memoryId);
          await updateDoc(memoryRef, {
            uploadStatus: "UPLOAD_FAILED",
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignorer si le document n'existe plus
        }
      }
    }
  }

  private async processPendingAnalyses(): Promise<void> {
    if (!this.userId) return;

    const jobs = this.pendingAnalyses.filter((j) => j.status === "PENDING");
    if (jobs.length === 0) return;

    const device = await checkOnDeviceAvailability();

    for (const job of jobs) {
      const isLocalTextType =
        job.memorySnapshot.type === "note" || job.memorySnapshot.type === "pdf";

      if (isLocalTextType && !device.isReady) {
        // Ne pas envoyer au Cloud : attendre que Gemini Nano soit prêt.
        continue;
      }

      if (!isLocalTextType && !this.isOnline) {
        continue;
      }

      try {
        job.status = "PROCESSING";
        job.updatedAt = Date.now();
        await savePendingAnalysis(job);
        this.emit();

        const pendingUpload = await getPendingUploadByMemoryId(job.memoryId);
        const { analysis, extractedText } = await analyzeMemory({
          memory: job.memorySnapshot,
          file: pendingUpload?.fileBlob,
        });

        const patch: MemoryPatch = {
          analysis,
          summary: analysis.summary,
          category: analysis.category,
          tags: analysis.tags,
          aiInferenceSource: analysis.source,
          ...(extractedText ? { extractedText } : {}),
        };
        const safePatch = JSON.parse(JSON.stringify(patch)) as Record<string, unknown>;
        const memoryRef = doc(db, "memories", job.memoryId);
        await updateDoc(memoryRef, {
          ...safePatch,
          updatedAt: serverTimestamp(),
        });

        await deletePendingAnalysis(job.id);
      } catch (err) {
        job.status = "FAILED";
        job.retries += 1;
        job.error = getErrorMessage(err);
        job.updatedAt = Date.now();
        await savePendingAnalysis(job);
      }
    }
  }
}

export const offlineSyncService = new OfflineSyncService();
