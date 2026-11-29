import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  type GenerativeModel,
} from "firebase/ai";
import { app } from "../config/firebase";
import { checkOnDeviceAvailability } from "./hybridAi.service";
import { extractPdfText } from "./pdfText";
import { normalizeMimeType } from "../features/memories/media.utils";
import { dayKeyToDate, isValidDayKey, toDayKey } from "../shared/utils/dateQuery";
import { analyzeOffline } from "./localRulesAnalyzer";
import { getMemoryTimestampSeconds } from "../shared/utils/format";
import type { Memory, MemoryAnalysis } from "../shared/types";

/**
 * Pipeline d'analyse hybride (même logique que la partie « binôme ») :
 *  - notes + PDF (texte)          → Gemini Nano local (Chrome)
 *  - images, audio, vidéo         → Gemini Cloud multimodal
 * Chaque souvenir reçoit un résumé, des entités (personnes, lieux, tâches) et une date,
 * ce qui permet ensuite de reconstituer l'histoire d'une journée (voir storyService).
 */

const CLOUD_MODEL = import.meta.env.VITE_GEMINI_CLOUD_MODEL || "gemini-3.5-flash-lite";
const MAX_INLINE_BYTES = 14 * 1024 * 1024;
const LOCAL_TEXT_LIMIT = 6_000; // fenêtre de contexte réduite de Gemini Nano
const STORED_TEXT_LIMIT = 20_000; // limite de taille d'un document Firestore

const ai = getAI(app, { backend: new GoogleAIBackend() });
let localModel: GenerativeModel | null = null;
let cloudModel: GenerativeModel | null = null;

const ON_DEVICE_CREATE_OPTIONS = {
  expectedInputs: [{ type: "text" as const, languages: ["fr"] }],
  expectedOutputs: [{ type: "text" as const, languages: ["fr"] }],
};

function getLocalModel(): GenerativeModel {
  localModel ??= getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: { createOptions: ON_DEVICE_CREATE_OPTIONS },
  });
  return localModel;
}

export function getCloudModel(): GenerativeModel {
  cloudModel ??= getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: { model: CLOUD_MODEL },
  });
  return cloudModel;
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const AUDIO_TYPES = [
  "audio/aac", "audio/flac", "audio/mp3", "audio/mpeg", "audio/mpga", "audio/m4a",
  "audio/mp4", "audio/ogg", "audio/opus", "audio/wav", "audio/webm",
];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/mpeg"];

const SCHEMA = `{
  "summary": "Résumé fidèle en 1 à 3 phrases",
  "category": "Famille | Travail | Voyage | Santé | Apprentissage | Projet | Quotidien | Culture | Personnel",
  "tags": ["3 à 5 mots-clés"],
  "eventDate": "YYYY-MM-DD ou null",
  "people": ["noms exacts des personnes"],
  "places": ["lieux exacts"],
  "tasks": ["actions concrètes à faire (ou [])"]
}`;

function buildPrompt(intro: string, referenceDay: string): string {
  return [
    "Tu es le moteur d'analyse de mémoire personnelle de Life Trace.",
    intro,
    "",
    "Règles strictes :",
    "- Reste fidèle au contenu : n'invente aucun fait, nom, lieu ou date.",
    "- Conserve l'orthographe exacte des noms de personnes et de lieux.",
    `- eventDate : date de l'événement en YYYY-MM-DD uniquement si elle est certaine ; la date de référence est ${referenceDay} (utilise-la pour « hier », « demain »…). Sinon null.`,
    "- Réponds en français.",
    "- Retourne UNIQUEMENT un objet JSON valide, sans texte ni balise markdown.",
    "",
    `Schéma : ${SCHEMA}`,
  ].join("\n");
}

function cleanList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const text = item.trim().replace(/^#/, "");
    if (text) seen.add(text);
    if (seen.size >= max) break;
  }
  return [...seen];
}

type AnalysisCore = Pick<
  MemoryAnalysis,
  "summary" | "category" | "tags" | "eventDate" | "people" | "places" | "tasks"
>;

function parseAnalysis(raw: string, fallbackSummary: string): AnalysisCore {
  const cleaned = raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);

  if (match) {
    try {
      const data = JSON.parse(match[0]) as Record<string, unknown>;
      const summary =
        typeof data.summary === "string" && data.summary.trim()
          ? data.summary.trim()
          : fallbackSummary;
      return {
        summary,
        category:
          typeof data.category === "string" && data.category.trim()
            ? data.category.trim()
            : "Personnel",
        tags: cleanList(data.tags, 5),
        eventDate: isValidDayKey(data.eventDate) ? data.eventDate : null,
        people: cleanList(data.people, 10),
        places: cleanList(data.places, 10),
        tasks: cleanList(data.tasks, 8),
      };
    } catch {
      // repli ci-dessous
    }
  }

  return {
    summary: cleaned.slice(0, 400) || fallbackSummary,
    category: "Personnel",
    tags: [],
    eventDate: null,
    people: [],
    places: [],
    tasks: [],
  };
}

async function blobToBase64(blob: Blob): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Lecture impossible."));
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.readAsDataURL(blob);
  });
  return dataUrl.split(",")[1] ?? "";
}

async function loadBlob(memory: AnalysisMemory, file?: Blob): Promise<Blob> {
  if (file) return file;
  if (!memory.url) throw new Error("Aucun fichier à analyser pour ce souvenir.");
  try {
    const response = await fetch(memory.url);
    if (!response.ok) throw new Error(String(response.status));
    return await response.blob();
  } catch {
    throw new Error("Impossible de relire le fichier depuis le Cloud (réseau ou autorisation).");
  }
}

export type AnalysisMemory = Pick<
  Memory,
  "type" | "title" | "content" | "url" | "mimeType" | "originalFilename" | "extractedText"
> & { createdAt?: unknown };

export interface AnalysisResult {
  analysis: MemoryAnalysis;
  /** Texte extrait d'un PDF, à conserver pour la recherche. */
  extractedText?: string;
}

interface RawResult {
  /** Réponse brute d'un modèle (à parser) — absente pour l'analyseur par règles. */
  raw?: string;
  core?: AnalysisCore;
  route: MemoryAnalysis["route"];
  source: MemoryAnalysis["source"];
  note?: string;
}

/**
 * Notes et PDF : 100 % local, jamais envoyés au Cloud.
 *  1. Gemini Nano (Chrome) s'il est disponible ;
 *  2. sinon (machine trop modeste, Nano non installé, échec) → analyseur par règles locales,
 *     qui fonctionne partout, sans Internet. Relancer « Analyser » utilisera Nano dès qu'il est prêt.
 */
async function analyzeTextStrictlyLocal(
  text: string,
  intro: string,
  referenceDay: string
): Promise<RawResult> {
  const rulesResult = (note: string): RawResult => ({
    core: analyzeOffline(text, dayKeyToDate(referenceDay)),
    route: "local_rules",
    source: "on_device",
    note,
  });

  const device = await checkOnDeviceAvailability();
  if (!device.isReady) {
    return rulesResult(
      "Gemini Nano indisponible sur cet appareil : analyse par règles locales (aucune donnée envoyée). Relancez « Analyser » quand Nano est prêt."
    );
  }

  try {
    const truncated = text.length > LOCAL_TEXT_LIMIT;
    const prompt = `${buildPrompt(intro, referenceDay)}\n\nContenu :\n"""\n${text.slice(0, LOCAL_TEXT_LIMIT)}\n"""`;
    const result = await getLocalModel().generateContent(prompt);
    const raw = result.response.text();
    if (!raw || !raw.trim()) {
      throw new Error("Réponse vide de Gemini Nano.");
    }
    console.info("[Life Trace AI] Analyse exécutée en LOCAL (ON_DEVICE · Gemini Nano).");
    return {
      raw,
      route: "local_text",
      source: "on_device",
      note: truncated
        ? "Texte long : seuls les 6 000 premiers caractères ont été analysés en local."
        : undefined,
    };
  } catch (error) {
    console.warn("[Life Trace AI] Gemini Nano a échoué, règles locales :", error);
    return rulesResult("Gemini Nano a échoué : analyse par règles locales (aucune donnée envoyée).");
  }
}

/** Image / audio / vidéo / PDF scanné → Gemini Cloud multimodal. */
async function analyzeMultimodalCloud(
  blob: Blob,
  mimeType: string,
  intro: string,
  referenceDay: string
): Promise<RawResult> {
  if (blob.size > MAX_INLINE_BYTES) {
    throw new Error("Fichier trop volumineux pour l'analyse IA (maximum 14 Mo). Le souvenir reste enregistré.");
  }
  const data = await blobToBase64(blob);
  const result = await getCloudModel().generateContent([
    buildPrompt(intro, referenceDay),
    { type: "inlineData", inlineData: { data, mimeType } },
  ]);
  console.info("[Life Trace AI] Analyse multimodale exécutée dans le CLOUD (Gemini Cloud).");
  return { raw: result.response.text(), route: "cloud_multimodal", source: "in_cloud" };
}

export async function analyzeMemory(input: { memory: AnalysisMemory; file?: Blob }): Promise<AnalysisResult> {
  const { memory, file } = input;
  const createdSeconds = getMemoryTimestampSeconds(memory.createdAt);
  const referenceDay = toDayKey(createdSeconds ? new Date(createdSeconds * 1000) : new Date());
  const title = memory.title || memory.originalFilename || "Souvenir";

  let outcome: RawResult;
  let extractedText: string | undefined;

  if (memory.type === "note") {
    outcome = await analyzeTextStrictlyLocal(
      `${title}\n${memory.content}`,
      "Analyse cette note personnelle et extrais l'essentiel.",
      referenceDay
    );
  } else if (memory.type === "pdf") {
    const blob = await loadBlob(memory, file);
    let text = memory.extractedText ?? "";
    if (!text) {
      try {
        text = await extractPdfText(blob);
      } catch {
        text = "";
      }
    }

    if (text.length >= 40) {
      extractedText = text.slice(0, STORED_TEXT_LIMIT);
      outcome = await analyzeTextStrictlyLocal(
        `${title}\n${text}`,
        "Analyse le texte de ce document PDF et extrais l'essentiel.",
        referenceDay
      );
    } else {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new Error(
          "PDF scanné sans texte extractible : l'analyse visuelle Cloud nécessite une connexion Internet. Le PDF reste enregistré localement."
        );
      }
      outcome = await analyzeMultimodalCloud(
        blob,
        "application/pdf",
        "Ce PDF est probablement scanné : lis-le et extrais l'essentiel.",
        referenceDay
      );
      outcome.note = "PDF sans texte extractible : analysé par Gemini Cloud (lecture visuelle).";
    }
  } else {
    const blob = await loadBlob(memory, file);
    const mimeType = normalizeMimeType(file?.type || memory.mimeType || blob.type || "");
    const allowed =
      memory.type === "image" ? IMAGE_TYPES : memory.type === "audio" ? AUDIO_TYPES : VIDEO_TYPES;

    if (!allowed.includes(mimeType)) {
      throw new Error(`Format non analysable par Gemini (${mimeType || "inconnu"}). Le souvenir reste enregistré.`);
    }

    const intro =
      memory.type === "image"
        ? "Décris cette image : scène, personnes, lieux, texte visible et contexte."
        : memory.type === "audio"
          ? "Écoute cet enregistrement audio : résume ce qui est dit (décisions, personnes, lieux, tâches)."
          : "Regarde cette vidéo : résume ce qui se passe et ce qui est dit (personnes, lieux, événements).";

    outcome = await analyzeMultimodalCloud(blob, mimeType, intro, referenceDay);
  }

  const core = outcome.core ?? parseAnalysis(outcome.raw ?? "", title);
  const analysis: MemoryAnalysis = {
    ...core,
    route: outcome.route,
    source: outcome.source,
    analyzedAt: Date.now(),
    ...(outcome.note ? { note: outcome.note } : {}),
  };

  return { analysis, ...(extractedText ? { extractedText } : {}) };
}
