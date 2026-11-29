import { useContext } from "react";
import { MemoriesContext } from "./memories.context";

export function useMemories() {
  const ctx = useContext(MemoriesContext);
  if (!ctx) {
    throw new Error("useMemories doit être utilisé dans MemoriesProvider.");
  }
  return ctx;
}
