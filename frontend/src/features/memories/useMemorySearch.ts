import { useMemo, useState } from "react";
import type { Memory, MemoryFilter, MemoryType } from "../../shared/types";

export interface MemoryStats {
  total: number;
  totalBytes: number;
  byType: Record<MemoryType, number>;
  summarizedCount: number;
}

export function useMemorySearch(memories: Memory[]) {
  const [filter, setFilter] = useState<MemoryFilter>({
    query: "",
    type: "all",
  });

  const filteredMemories = useMemo(() => {
    const queryText = (filter.query || "").trim().toLowerCase();
    const activeType = filter.type || "all";

    return memories.filter((memory) => {
      if (activeType !== "all" && memory.type !== activeType) {
        return false;
      }

      if (filter.category && memory.category !== filter.category) {
        return false;
      }

      if (!queryText) {
        return true;
      }

      const haystack = [
        memory.title,
        memory.type === "note" ? memory.content : "",
        memory.summary || "",
        memory.category || "",
        memory.originalFilename || "",
        memory.analysis?.summary || "",
        ...(memory.analysis?.people || []),
        ...(memory.analysis?.places || []),
        memory.extractedText || "",
        ...(memory.tags || []),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(queryText);
    });
  }, [memories, filter]);

  const stats: MemoryStats = useMemo(() => {
    const byType: Record<MemoryType, number> = {
      note: 0,
      image: 0,
      pdf: 0,
      audio: 0,
      video: 0,
    };

    let totalBytes = 0;
    let summarizedCount = 0;

    for (const memory of memories) {
      byType[memory.type] = (byType[memory.type] || 0) + 1;
      if (memory.bytes) totalBytes += memory.bytes;
      if (memory.summary) summarizedCount += 1;
    }

    return {
      total: memories.length,
      totalBytes,
      byType,
      summarizedCount,
    };
  }, [memories]);

  const setQuery = (query: string) =>
    setFilter((prev) => ({ ...prev, query }));

  const setTypeFilter = (type: MemoryType | "all") =>
    setFilter((prev) => ({ ...prev, type }));

  const clearFilters = () =>
    setFilter({ query: "", type: "all" });

  return {
    filter,
    filteredMemories,
    stats,
    setQuery,
    setTypeFilter,
    clearFilters,
  };
}
