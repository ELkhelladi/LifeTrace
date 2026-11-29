import type { AIInferenceSource } from "./memory.types";

export type DeviceModelAvailability =
  | "available"
  | "downloadable"
  | "downloading"
  | "unavailable"
  | "unsupported";

export type AIRunMode =
  | "prefer_on_device"
  | "only_on_device"
  | "prefer_in_cloud"
  | "only_in_cloud";

export interface AIAnalysisResult {
  text: string;
  source: AIInferenceSource;
  modeUsed: AIRunMode;
  summary?: string;
  category?: string;
  tags?: string[];
  durationMs?: number;
  fallbackOccurred?: boolean;
}

export interface DeviceModelStatus {
  availability: DeviceModelAvailability;
  downloadProgress: number | null;
  isDownloading: boolean;
  isReady: boolean;
  checkedAt: number;
  details: string;
}
