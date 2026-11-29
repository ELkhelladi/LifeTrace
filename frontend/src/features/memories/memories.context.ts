import { createContext } from "react";
import type {
  MediaMemoryType,
  Memory,
  MemoryPatch,
} from "../../shared/types";
import type { CloudinaryUploadResult } from "./mediaUpload.service";

export interface MemoriesContextValue {
  memories: Memory[];
  memoriesLoading: boolean;
  memoriesError: string;
  /** Souvenirs dont l'analyse IA est en cours. */
  analyzingIds: string[];
  analyzeExistingMemory: (memoryId: string) => Promise<void>;
  refreshMemories: () => Promise<void>;
  createNoteMemory: (title: string, content: string) => Promise<string>;
  uploadMediaMemory: (
    file: File,
    expectedType?: MediaMemoryType,
    customTitle?: string
  ) => Promise<CloudinaryUploadResult>;
  patchMemory: (memoryId: string, patch: MemoryPatch) => Promise<void>;
  removeMemory: (memoryId: string) => Promise<void>;
}

export const MemoriesContext = createContext<MemoriesContextValue | null>(null);
