import {
  collection,
  addDoc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  serverTimestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../../config/firebase";
import type { Memory, MemoryPatch, NewMemory } from "../../shared/types";

export const MEMORIES_COLLECTION = "memories";

const memoriesCollection = collection(db, MEMORIES_COLLECTION);

function stripUndefinedFields<T extends Record<string, unknown>>(
  data: T
): Partial<T> {
  const cleaned: Partial<T> = {};

  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      cleaned[key as keyof T] = value as T[keyof T];
    }
  }

  return cleaned;
}

export async function addMemory(
  userId: string,
  memory: NewMemory
): Promise<string> {
  const payload = stripUndefinedFields({
    ...memory,
    userId,
    createdAt: serverTimestamp(),
  });

  const docRef = await addDoc(memoriesCollection, payload);
  return docRef.id;
}

/**
 * Crée un souvenir de manière optimiste : génère la référence Firestore immédiatement
 * et lance setDoc sans attendre l'accusé de réception du serveur.
 */
export function addMemoryOptimistic(
  userId: string,
  memory: NewMemory
): { id: string; writePromise: Promise<void> } {
  const docRef = doc(memoriesCollection);
  const payload = stripUndefinedFields({
    ...memory,
    userId,
    createdAt: serverTimestamp(),
  });

  const writePromise = setDoc(docRef, payload);
  return { id: docRef.id, writePromise };
}

export function subscribeUserMemories(
  userId: string,
  onUpdate: (memories: Memory[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const memoriesQuery = query(
    memoriesCollection,
    where("userId", "==", userId)
  );

  return onSnapshot(
    memoriesQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      const online = typeof navigator !== "undefined" ? navigator.onLine : true;
      const items = snapshot.docs.map((document) => {
        const hasPendingWrites = document.metadata.hasPendingWrites;
        return {
          ...document.data(),
          id: document.id,
          hasPendingWrites,
          syncStatus: hasPendingWrites
            ? online
              ? "synchronizing"
              : "waiting_for_sync"
            : "synchronized",
        } as Memory;
      });
      onUpdate(items);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function getUserMemories(
  userId: string
): Promise<Memory[]> {
  const memoriesQuery = query(
    memoriesCollection,
    where("userId", "==", userId)
  );

  const snapshot = await getDocs(memoriesQuery);

  return snapshot.docs.map((document) => ({
    ...document.data(),
    id: document.id,
  })) as Memory[];
}

export async function updateMemory(
  memoryId: string,
  userId: string,
  patch: MemoryPatch
): Promise<void> {
  const memoryRef = doc(db, MEMORIES_COLLECTION, memoryId);
  const snapshot = await getDoc(memoryRef);

  if (!snapshot.exists()) {
    throw new Error("Souvenir introuvable.");
  }

  const data = snapshot.data();
  if (data?.userId !== userId) {
    throw new Error("Accès refusé pour la modification de ce souvenir.");
  }

  const cleanPatch = stripUndefinedFields({
    ...patch,
    updatedAt: serverTimestamp(),
  });

  await updateDoc(memoryRef, cleanPatch);
}

export async function deleteMemory(
  memoryId: string,
  userId: string
): Promise<void> {
  const memoryRef = doc(db, MEMORIES_COLLECTION, memoryId);
  const snapshot = await getDoc(memoryRef);

  if (!snapshot.exists()) {
    throw new Error("Souvenir introuvable.");
  }

  const data = snapshot.data();
  if (data?.userId !== userId) {
    throw new Error("Accès refusé pour la suppression de ce souvenir.");
  }

  await deleteDoc(memoryRef);
}
