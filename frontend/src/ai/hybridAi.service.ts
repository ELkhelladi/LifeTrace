import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  type GenerativeModel,
} from "firebase/ai";
import { app } from "../config/firebase";
import type {
  AIAnalysisResult,
  AIInferenceSource,
  AIRunMode,
  DeviceModelAvailability,
  DeviceModelStatus,
  Memory,
} from "../shared/types";
import { formatMemoryDate, getMemoryTypeLabel } from "../shared/utils/format";

const CLOUD_MODEL_NAME = "gemini-3.5-flash-lite";

// Initialisation Firebase AI Logic avec Gemini Developer API
// App Check est automatiquement attaché par le SDK Firebase initialisé dans firebase.ts
const ai = getAI(app, {
  backend: new GoogleAIBackend(),
});

const LANGUAGE_MODEL_OPTIONS = {
  expectedInputs: [{ type: "text" as const, languages: ["fr"] }],
  expectedOutputs: [{ type: "text" as const, languages: ["fr"] }],
};

const modelsByMode: Record<AIRunMode, GenerativeModel> = {
  prefer_on_device: getGenerativeModel(ai, {
    mode: InferenceMode.PREFER_ON_DEVICE,
    inCloudParams: { model: CLOUD_MODEL_NAME },
    onDeviceParams: { createOptions: LANGUAGE_MODEL_OPTIONS },
  }),
  only_on_device: getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: { createOptions: LANGUAGE_MODEL_OPTIONS },
  }),
  prefer_in_cloud: getGenerativeModel(ai, {
    mode: InferenceMode.PREFER_IN_CLOUD,
    inCloudParams: { model: CLOUD_MODEL_NAME },
    onDeviceParams: { createOptions: LANGUAGE_MODEL_OPTIONS },
  }),
  only_in_cloud: getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: { model: CLOUD_MODEL_NAME },
  }),
};

interface ChromeLanguageModelGlobal {
  availability?: (options?: {
    expectedInputs?: Array<{ type: string; languages?: string[] }>;
    expectedOutputs?: Array<{ type: string; languages?: string[] }>;
  }) => Promise<string>;
  create?: (options?: {
    expectedInputs?: Array<{ type: string; languages?: string[] }>;
    expectedOutputs?: Array<{ type: string; languages?: string[] }>;
  }) => Promise<{ destroy?: () => void }>;
}

function getChromeLanguageModelAPI(): ChromeLanguageModelGlobal | null {
  const g = globalThis as typeof globalThis & {
    LanguageModel?: ChromeLanguageModelGlobal;
  };
  return g.LanguageModel ?? null;
}

function mapAvailabilityLabel(availability: DeviceModelAvailability): string {
  switch (availability) {
    case "available":
      return "Gemini Nano est prêt localement dans Chrome. Les opérations éligibles s'exécutent sur votre appareil.";
    case "downloadable":
      return "Gemini Nano est compatible et prêt à être téléchargé sur cet appareil. Cliquez pour l'activer.";
    case "downloading":
      return "Téléchargement de Gemini Nano en cours dans Chrome...";
    case "unavailable":
      return "Gemini Nano n'est pas disponible sur cet appareil ou sa configuration Chrome. Le fallback Cloud Gemini reste actif.";
    case "unsupported":
      return "API Chrome Built-in AI non détectée dans ce navigateur. Life Trace utilise Gemini dans le Cloud en toute transparence.";
  }
}

export async function checkOnDeviceAvailability(): Promise<DeviceModelStatus> {
  const api = getChromeLanguageModelAPI();
  const now = Date.now();

  if (!api?.availability) {
    return {
      availability: "unsupported",
      downloadProgress: null,
      isDownloading: false,
      isReady: false,
      checkedAt: now,
      details: mapAvailabilityLabel("unsupported"),
    };
  }

  try {
    const raw = await api.availability(LANGUAGE_MODEL_OPTIONS);

    const availability: DeviceModelAvailability =
      raw === "available" ||
      raw === "downloadable" ||
      raw === "downloading" ||
      raw === "unavailable"
        ? raw
        : "unavailable";

    return {
      availability,
      downloadProgress: availability === "available" ? 1 : null,
      isDownloading: availability === "downloading",
      isReady: availability === "available",
      checkedAt: now,
      details: mapAvailabilityLabel(availability),
    };
  } catch {
    return {
      availability: "unavailable",
      downloadProgress: null,
      isDownloading: false,
      isReady: false,
      checkedAt: now,
      details: mapAvailabilityLabel("unavailable"),
    };
  }
}

export async function initializeLocalModel(
  onProgress?: (progress: number) => void
): Promise<DeviceModelStatus> {
  await modelsByMode.prefer_on_device.initializeDeviceModel((progress) => {
    onProgress?.(progress);
  });

  return checkOnDeviceAvailability();
}

function mapInferenceSource(rawSource: unknown): AIInferenceSource {
  return rawSource === InferenceSource.ON_DEVICE ? "on_device" : "in_cloud";
}

function buildMemoriesContext(memories: Memory[], limit = 15): string {
  if (memories.length === 0) return "";

  const lines = memories.slice(0, limit).map((memory, index) => {
    const date = formatMemoryDate(memory.createdAt);
    const kind = getMemoryTypeLabel(memory.type);
    const body =
      memory.type === "note"
        ? memory.content.slice(0, 350)
        : memory.summary || memory.originalFilename || memory.title;
    const tags = memory.tags?.length ? ` | Tags: ${memory.tags.join(", ")}` : "";
    const cat = memory.category ? ` | Catégorie: ${memory.category}` : "";

    return `${index + 1}. [${kind} - ${date}] Titre: "${memory.title}"${cat}${tags} — Contenu: ${body}`;
  });

  return lines.join("\n");
}

function formatMemoryForSingleTask(memory: Memory): string {
  const kind = getMemoryTypeLabel(memory.type);
  const date = formatMemoryDate(memory.createdAt);
  const details =
    memory.type === "note"
      ? memory.content
      : `Fichier ${kind} (${memory.format || "inconnu"}), nom original: ${memory.originalFilename || memory.title}`;

  return `Type: ${kind}\nDate: ${date}\nTitre: ${memory.title}\nContenu: ${details}`;
}

export async function askLifeTrace(
  prompt: string,
  options?: {
    memories?: Memory[];
    mode?: AIRunMode;
  }
): Promise<AIAnalysisResult> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    throw new Error("Veuillez saisir une question.");
  }

  const mode: AIRunMode = options?.mode ?? "prefer_on_device";
  const model = modelsByMode[mode];
  const memories = options?.memories ?? [];

  const finalPrompt =
    memories.length > 0
      ? [
          "Tu es l'assistant personnel bienveillant de Life Trace.",
          "Réponds en français de manière claire, concise et fidèle aux souvenirs ci-dessous. Si une information n'y figure pas, précise-le honnêtement.",
          "",
          "Souvenirs de l'utilisateur :",
          buildMemoriesContext(memories, 12),
          "",
          `Question de l'utilisateur : ${cleanPrompt}`,
        ].join("\n")
      : [
          "Tu es l'assistant personnel bienveillant de Life Trace. Réponds en français de façon claire et structurée.",
          "",
          cleanPrompt,
        ].join("\n");

  const startedAt = performance.now();
  const result = await model.generateContent(finalPrompt);
  const durationMs = Math.round(performance.now() - startedAt);
  const source = mapInferenceSource(result.response.inferenceSource);

  return {
    text: result.response.text(),
    source,
    modeUsed: mode,
    durationMs,
    fallbackOccurred:
      mode === "prefer_on_device" && source === "in_cloud",
  };
}

export async function summarizeMemoryWithAI(
  memory: Memory,
  mode: AIRunMode = "prefer_on_device"
): Promise<AIAnalysisResult> {
  const model = modelsByMode[mode];
  const prompt = [
    "Résume ce souvenir personnel en français en 1 à 2 phrases claires et fidèles, sans rien inventer.",
    "",
    formatMemoryForSingleTask(memory),
  ].join("\n");

  const startedAt = performance.now();
  const result = await model.generateContent(prompt);
  const durationMs = Math.round(performance.now() - startedAt);
  const source = mapInferenceSource(result.response.inferenceSource);
  const summary = result.response.text().trim();

  return {
    text: summary,
    summary,
    source,
    modeUsed: mode,
    durationMs,
    fallbackOccurred:
      mode === "prefer_on_device" && source === "in_cloud",
  };
}

function parseClassificationJSON(rawText: string): {
  category: string;
  tags: string[];
} {
  const cleaned = rawText
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as {
        category?: unknown;
        tags?: unknown;
      };
      const category =
        typeof parsed.category === "string" && parsed.category.trim()
          ? parsed.category.trim()
          : "Personnel";
      const tags = Array.isArray(parsed.tags)
        ? parsed.tags
            .filter((item): item is string => typeof item === "string")
            .map((tag) => tag.trim().replace(/^#/, ""))
            .filter(Boolean)
            .slice(0, 5)
        : [];

      return { category, tags };
    } catch {
      // Fallback ci-dessous
    }
  }

  return {
    category: "Personnel",
    tags: [],
  };
}

export async function classifyMemoryWithAI(
  memory: Memory,
  mode: AIRunMode = "prefer_on_device"
): Promise<AIAnalysisResult> {
  const model = modelsByMode[mode];
  const prompt = [
    "Classe ce souvenir personnel et propose 3 à 5 mots-clés pertinents.",
    'Choisis une catégorie parmi : "Famille", "Travail", "Voyage", "Santé", "Apprentissage", "Projet", "Quotidien", "Culture", "Personnel".',
    'Réponds UNIQUEMENT en JSON valide au format : {"category": "...", "tags": ["tag1", "tag2", "tag3"]}',
    "",
    formatMemoryForSingleTask(memory),
  ].join("\n");

  const startedAt = performance.now();
  const result = await model.generateContent(prompt);
  const durationMs = Math.round(performance.now() - startedAt);
  const source = mapInferenceSource(result.response.inferenceSource);
  const rawText = result.response.text();
  const { category, tags } = parseClassificationJSON(rawText);

  return {
    text: rawText,
    category,
    tags,
    source,
    modeUsed: mode,
    durationMs,
    fallbackOccurred:
      mode === "prefer_on_device" && source === "in_cloud",
  };
}

export async function synthesizeMemoriesWithAI(
  memories: Memory[],
  topic?: string,
  mode: AIRunMode = "prefer_in_cloud"
): Promise<AIAnalysisResult> {
  if (memories.length === 0) {
    throw new Error("Ajoutez au moins un souvenir pour générer une synthèse.");
  }

  const model = modelsByMode[mode];
  const focusInstruction = topic?.trim()
    ? `Axe demandé : ${topic.trim()}.`
    : "Fais ressortir les thèmes principaux, moments marquants et points d'attention.";

  const prompt = [
    "Tu es Life Trace, un assistant de mémoire personnelle.",
    "Réalise une synthèse structurée en français à partir des souvenirs ci-dessous, avec des puces claires et sans inventer de faits.",
    focusInstruction,
    "",
    buildMemoriesContext(memories, 25),
  ].join("\n");

  const startedAt = performance.now();
  const result = await model.generateContent(prompt);
  const durationMs = Math.round(performance.now() - startedAt);
  const source = mapInferenceSource(result.response.inferenceSource);

  return {
    text: result.response.text(),
    source,
    modeUsed: mode,
    durationMs,
    fallbackOccurred:
      mode === "prefer_on_device" && source === "in_cloud",
  };
}
