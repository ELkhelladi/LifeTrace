import { anonymizeText, restoreText } from "../../ai/anonymizer";
import { getCloudModel } from "../../ai/memoryAnalysis.service";
import { formatDayLong, formatMemoryTime } from "../../shared/utils/dateQuery";
import { getMemoryTypeLabel } from "../../shared/utils/format";
import type { Memory } from "../../shared/types";

export interface DayStory {
  title: string;
  story: string;
  /** in_cloud : racontée par Gemini · offline : assemblage local sans IA */
  source: "in_cloud" | "offline";
}

export function getMemoryDigest(memory: Memory): string {
  const text =
    memory.analysis?.summary ||
    memory.summary ||
    (memory.type === "note" ? memory.content.slice(0, 300) : memory.originalFilename || "");
  return (text || memory.title || "Souvenir").trim();
}

function describe(memory: Memory, index: number): string {
  const time = formatMemoryTime(memory);
  const people = memory.analysis?.people.length ? ` | Personnes : ${memory.analysis.people.join(", ")}` : "";
  const places = memory.analysis?.places.length ? ` | Lieux : ${memory.analysis.places.join(", ")}` : "";
  return `[${index + 1}] ${time ? `${time} · ` : ""}${getMemoryTypeLabel(memory.type)} · « ${memory.title} » — ${getMemoryDigest(memory)}${people}${places}`;
}

/** Assemblage chronologique sans IA, utilisé si le Cloud est indisponible. */
function offlineStory(day: string, memories: Memory[]): DayStory {
  const connectors = ["D'abord", "Ensuite", "Puis", "Plus tard", "Enfin"];
  const parts = memories.map((memory, index) => {
    const connector = index === 0 ? connectors[0] : index === memories.length - 1 ? connectors[4] : connectors[Math.min(index, 3)];
    const digest = getMemoryDigest(memory).replace(/\.$/, "");
    // Minuscule seulement après un article (« L'équipe… »), jamais sur un nom propre.
    const lowered = /^(l'|la |le |les |un |une |des |ce |cette )/i.test(digest)
      ? `${digest.charAt(0).toLowerCase()}${digest.slice(1)}`
      : digest;
    return `${connector}, ${lowered} [${index + 1}].`;
  });
  return { title: `Ma journée du ${formatDayLong(day)}`, story: parts.join(" "), source: "offline" };
}

export async function generateDayStory(day: string, memories: Memory[]): Promise<DayStory> {
  if (memories.length === 0) {
    throw new Error("Aucun souvenir pour cette journée.");
  }

  const context = memories.map(describe).join("\n");
  const safe = anonymizeText(context);

  const prompt = [
    "Tu es Life Trace, un assistant de mémoire personnelle.",
    `Raconte la journée du ${formatDayLong(day)} comme une histoire cohérente, à partir des souvenirs numérotés ci-dessous.`,
    "",
    "Règles :",
    "- Écris à la première personne (« je »), en français, dans l'ordre chronologique.",
    "- Relie les événements entre eux (cause → conséquence, mêmes personnes, mêmes lieux) avec des transitions naturelles.",
    "- Utilise UNIQUEMENT les informations fournies : n'invente ni heure, ni émotion, ni lien non indiqué.",
    "- Quand un lien entre deux souvenirs n'est qu'une supposition, dis-le clairement.",
    "- Cite les souvenirs utilisés avec leur numéro, par exemple [2].",
    "- 100 à 200 mots, un seul paragraphe fluide.",
    '- Retourne UNIQUEMENT un JSON valide : {"title": "titre court", "story": "l\'histoire"}',
    "",
    "Souvenirs :",
    safe.text,
  ].join("\n");

  try {
    const result = await getCloudModel().generateContent(prompt);
    const raw = restoreText(result.response.text(), safe.replacements);
    const cleaned = raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      const data = JSON.parse(match[0]) as { title?: unknown; story?: unknown };
      if (typeof data.story === "string" && data.story.trim()) {
        return {
          title: typeof data.title === "string" && data.title.trim() ? data.title.trim() : `Ma journée du ${formatDayLong(day)}`,
          story: data.story.trim(),
          source: "in_cloud",
        };
      }
    }
    if (cleaned) return { title: `Ma journée du ${formatDayLong(day)}`, story: cleaned, source: "in_cloud" };
  } catch (error) {
    console.warn("[Life Trace] Histoire Cloud indisponible, assemblage local :", error);
  }

  return offlineStory(day, memories);
}
