export type MemoryType =
  | "note"
  | "image"
  | "pdf"
  | "audio"
  | "video";

export type MediaMemoryType = Exclude<MemoryType, "note">;

export type AIInferenceSource = "on_device" | "in_cloud";

/** Résultat de l'analyse IA hybride d'un souvenir. */
export interface MemoryAnalysis {
  summary: string;
  category: string;
  tags: string[];
  /** Date de l'événement (YYYY-MM-DD) si elle est connue avec certitude. */
  eventDate: string | null;
  people: string[];
  places: string[];
  tasks: string[];
  /** local_text : note/PDF analysés par Gemini Nano · cloud_multimodal : image/audio/vidéo par Gemini Cloud */
  route: "local_text" | "local_rules" | "cloud_text" | "cloud_multimodal";
  source: AIInferenceSource;
  analyzedAt: number;
  /** Limite éventuelle (texte tronqué, repli Cloud anonymisé…). */
  note?: string;
}

export type UploadStatus =
  | "PENDING_UPLOAD"
  | "UPLOADING"
  | "SYNCHRONIZED"
  | "UPLOAD_FAILED";

export type SyncStatus =
  | "saved_locally"
  | "waiting_for_sync"
  | "synchronizing"
  | "synchronized"
  | "sync_failed";

export interface Memory {
  id: string;
  userId: string;
  title: string;
  content: string;
  type: MemoryType;
  url?: string;
  publicId?: string;
  resourceType?: string;
  format?: string;
  bytes?: number;
  originalFilename?: string;
  mimeType?: string;
  uploadStatus?: UploadStatus;
  hasPendingWrites?: boolean;
  syncStatus?: SyncStatus;
  summary?: string;
  category?: string;
  tags?: string[];
  aiInferenceSource?: AIInferenceSource;
  createdAt?: unknown;
  updatedAt?: unknown;
  /** Horodatage client (ms) : sert tant que le serveur n'a pas confirmé createdAt (mode hors-ligne). */
  clientCreatedAt?: number;
  analysis?: MemoryAnalysis;
  /** Texte extrait d'un PDF (tronqué) pour la recherche et l'analyse. */
  extractedText?: string;
  partnerMetadata?: Record<string, unknown>;
}

export type NewMemory = Omit<
  Memory,
  "id" | "userId" | "createdAt" | "updatedAt"
>;

export type MemoryPatch = Partial<
  Omit<Memory, "id" | "userId" | "createdAt">
>;

export interface MemoryFilter {
  query?: string;
  type?: MemoryType | "all";
  category?: string;
  tag?: string;
}
