import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { MediaMemoryType } from "../../shared/types";
import type { AnalysisMemory } from "../../ai/memoryAnalysis.service";

export type OfflineJobStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

export interface PendingUploadJob {
  id: string;
  userId: string;
  memoryId: string;
  mediaType: MediaMemoryType;
  fileBlob: Blob;
  filename: string;
  mimeType: string;
  bytes: number;
  customTitle?: string;
  status: OfflineJobStatus;
  progress: number;
  error?: string;
  retries: number;
  createdAt: number;
  updatedAt: number;
}

export interface PendingAnalysisJob {
  id: string;
  userId: string;
  memoryId: string;
  memorySnapshot: AnalysisMemory;
  status: OfflineJobStatus;
  error?: string;
  retries: number;
  createdAt: number;
  updatedAt: number;
}

interface SyncMetaEntry {
  key: string;
  value: number;
}

interface LifeTraceOfflineDB extends DBSchema {
  pending_uploads: {
    key: string;
    value: PendingUploadJob;
    indexes: {
      "by-user": string;
      "by-status": OfflineJobStatus;
      "by-memory": string;
    };
  };
  pending_analyses: {
    key: string;
    value: PendingAnalysisJob;
    indexes: {
      "by-user": string;
      "by-status": OfflineJobStatus;
      "by-memory": string;
    };
  };
  sync_meta: {
    key: string;
    value: SyncMetaEntry;
  };
}

const DB_NAME = "life-trace-offline";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<LifeTraceOfflineDB>> | null = null;

export function getOfflineDb(): Promise<IDBPDatabase<LifeTraceOfflineDB>> {
  if (!dbPromise) {
    dbPromise = openDB<LifeTraceOfflineDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("pending_uploads")) {
          const uploadStore = db.createObjectStore("pending_uploads", { keyPath: "id" });
          uploadStore.createIndex("by-user", "userId");
          uploadStore.createIndex("by-status", "status");
          uploadStore.createIndex("by-memory", "memoryId");
        }
        if (!db.objectStoreNames.contains("pending_analyses")) {
          const analysisStore = db.createObjectStore("pending_analyses", { keyPath: "id" });
          analysisStore.createIndex("by-user", "userId");
          analysisStore.createIndex("by-status", "status");
          analysisStore.createIndex("by-memory", "memoryId");
        }
        if (!db.objectStoreNames.contains("sync_meta")) {
          db.createObjectStore("sync_meta", { keyPath: "key" });
        }
      },
    });
  }
  return dbPromise;
}

export async function savePendingUpload(job: PendingUploadJob): Promise<void> {
  const db = await getOfflineDb();
  await db.put("pending_uploads", job);
}

export async function getPendingUploadsForUser(userId: string): Promise<PendingUploadJob[]> {
  const db = await getOfflineDb();
  return db.getAllFromIndex("pending_uploads", "by-user", userId);
}

export async function getPendingUploadByMemoryId(
  memoryId: string
): Promise<PendingUploadJob | undefined> {
  const db = await getOfflineDb();
  const list = await db.getAllFromIndex("pending_uploads", "by-memory", memoryId);
  return list[0];
}

export async function deletePendingUpload(id: string): Promise<void> {
  const db = await getOfflineDb();
  await db.delete("pending_uploads", id);
}

export async function savePendingAnalysis(job: PendingAnalysisJob): Promise<void> {
  const db = await getOfflineDb();
  await db.put("pending_analyses", job);
}

export async function getPendingAnalysesForUser(userId: string): Promise<PendingAnalysisJob[]> {
  const db = await getOfflineDb();
  return db.getAllFromIndex("pending_analyses", "by-user", userId);
}

export async function deletePendingAnalysis(id: string): Promise<void> {
  const db = await getOfflineDb();
  await db.delete("pending_analyses", id);
}

export async function getLastSyncTime(): Promise<number | null> {
  const db = await getOfflineDb();
  const entry = await db.get("sync_meta", "lastSyncAt");
  return entry?.value ?? null;
}

export async function setLastSyncTime(timestamp: number): Promise<void> {
  const db = await getOfflineDb();
  await db.put("sync_meta", { key: "lastSyncAt", value: timestamp });
}
