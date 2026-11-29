import type { Memory, MemoryType } from "../types";

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getMemoryTypeLabel(type: MemoryType): string {
  switch (type) {
    case "note":
      return "Note";
    case "image":
      return "Image";
    case "pdf":
      return "PDF";
    case "audio":
      return "Audio";
    case "video":
      return "Vidéo";
  }
}

export function getMemoryTimestampSeconds(createdAt: unknown): number {
  if (!createdAt || typeof createdAt !== "object") return 0;
  if ("seconds" in createdAt && typeof (createdAt as { seconds?: unknown }).seconds === "number") {
    return (createdAt as { seconds: number }).seconds;
  }
  return 0;
}

export function formatMemoryDate(createdAt: unknown): string {
  const seconds = getMemoryTimestampSeconds(createdAt);
  if (!seconds) return "À l'instant";
  return new Date(seconds * 1000).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function sortMemoriesByDate(items: Memory[]): Memory[] {
  return [...items].sort(
    (a, b) =>
      getMemoryTimestampSeconds(b.createdAt) -
      getMemoryTimestampSeconds(a.createdAt)
  );
}
