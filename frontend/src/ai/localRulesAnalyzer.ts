import { parseDateQuery } from "../shared/utils/dateQuery";
import type { MemoryAnalysis } from "../shared/types";

/**
 * Analyseur 100 % hors-ligne (aucun réseau, aucun modèle) pour les notes et PDF.
 * Il prend le relais quand Gemini Nano n'est pas disponible et qu'Internet est coupé.
 * Méthode : résumé extractif + règles linguistiques françaises. Moins fin qu'un LLM,
 * mais toujours disponible et totalement privé.
 */

type Core = Pick<MemoryAnalysis, "summary" | "category" | "tags" | "eventDate" | "people" | "places" | "tasks">;

const STOPWORDS = new Set(
  `le la les un une des du de d l et ou mais donc or ni car que qui quoi dont où au aux en dans sur sous avec sans pour par chez vers entre
   ce cet cette ces mon ma mes ton ta tes son sa ses notre nos votre vos leur leurs je tu il elle on nous vous ils elles me te se lui y
   est sont était été être avoir a ai as ont avait fait faire dit plus moins très aussi comme si ne pas tout tous toute toutes bien
   alors puis ensuite enfin hier demain aujourd hui avant après pendant depuis jusqu quand`.split(/\s+/)
);

const NOT_NAMES = new Set(
  `le la les un une des ce cet cette ces je tu il elle on nous vous ils elles mon ma mes notre nos hier demain aujourd'hui puis ensuite
   enfin d'abord mais et ou donc car pour dans avec chez après avant pendant depuis quand si comme alors voici voilà
   lundi mardi mercredi jeudi vendredi samedi dimanche janvier février mars avril mai juin juillet août septembre octobre novembre décembre
   note pdf page projet réunion`.split(/\s+/)
);

const PLACE_NOUNS =
  "faculté|université|école|lycée|collège|bureau|maison|gare|aéroport|hôpital|clinique|café|restaurant|bibliothèque|salle|campus|marché|mosquée|plage|banque|pharmacie|stade|hôtel|musée|cinéma|usine|laboratoire";

const CATEGORIES: [string, RegExp][] = [
  ["Santé", /\b(médecin|docteur|hôpital|clinique|pharmacie|santé|malade|douleur|ordonnance|analyse médicale|dentiste|sport)\b/i],
  ["Apprentissage", /\b(cours|examen|révision|réviser|étudier|faculté|université|école|devoir|exposé|thèse|formation|leçon)\b/i],
  ["Voyage", /\b(voyage|avion|vol|hôtel|train|aéroport|valise|billet|vacances|séjour)\b/i],
  ["Famille", /\b(maman|papa|mère|père|frère|sœur|soeur|famille|enfant|cousin|oncle|tante|grand-mère|grand-père|mariage)\b/i],
  ["Projet", /\b(hackathon|prototype|démo|application|appli|projet|développement|code|déploiement)\b/i],
  ["Travail", /\b(réunion|client|équipe|bureau|collègue|deadline|contrat|entretien|stage|rapport|présentation|manager)\b/i],
  ["Culture", /\b(film|livre|roman|musée|concert|exposition|série|musique|théâtre)\b/i],
];

const TASK_PATTERN =
  /\b(il faut|il faudra|je dois|on doit|nous devons|à faire|à préparer|à rendre|penser à|n'oublie|ne pas oublier|rappel|préparer|apporter|envoyer|appeler|finir|terminer|rendre|réviser|acheter|réserver|confirmer|todo)\b/i;

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…])\s+(?=[A-ZÀ-ÖØ-Ý0-9«"'])|\n+/u)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 2);
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 3 && !STOPWORDS.has(word));
}

function summarize(sentences: string[], fullText: string): string {
  const compact = fullText.replace(/\s+/g, " ").trim();
  if (compact.length <= 280) return compact;

  const frequency = new Map<string, number>();
  for (const word of words(compact)) frequency.set(word, (frequency.get(word) ?? 0) + 1);

  const scored = sentences.map((sentence, index) => {
    const tokens = words(sentence);
    const base = tokens.reduce((sum, word) => sum + (frequency.get(word) ?? 0), 0) / Math.max(tokens.length, 4);
    return { sentence, index, score: base + (index === 0 ? 1.5 : 0) + (TASK_PATTERN.test(sentence) ? 0.6 : 0) };
  });

  const picked = scored.sort((a, b) => b.score - a.score).slice(0, 3).sort((a, b) => a.index - b.index);
  const result = picked.map((item) => item.sentence).join(" ");
  return result.length > 420 ? `${result.slice(0, 417).trimEnd()}…` : result;
}

/** Un mot en début de phrase n'est retenu comme nom propre que s'il est suivi d'un verbe courant. */
const NAME_FOLLOWERS =
  /^\s+(?:m'|(?:a|est|nous|me|dit|dira|propose|veut|va|vient|viendra|pense|rappelle|appelle|et|sera|était|avait|doit|peut|pourrait|voudrait|aime|arrive)(?![\p{L}]))/iu;

function extractEntities(text: string): { people: string[]; places: string[] } {
  const people = new Set<string>();
  const places = new Set<string>();

  // « à la faculté », « au bureau »… → lieu (lookarounds Unicode : \b ne gère pas « à », « é »)
  const placePattern = new RegExp(
    `(?<![\\p{L}])(?:à la|à l'|à|au|aux|dans la|dans le|dans l'|de la|du)\\s*(${PLACE_NOUNS})(?![\\p{L}])`,
    "giu"
  );
  for (const match of text.matchAll(placePattern)) {
    const noun = match[1].toLowerCase();
    places.add(noun.charAt(0).toUpperCase() + noun.slice(1));
  }

  // Séquences de mots capitalisés (noms propres)
  const properNoun = /(?<![\p{L}'’-])([A-ZÀ-ÖØ-Ý][\p{L}'’-]+(?:\s+[A-ZÀ-ÖØ-Ý][\p{L}'’-]+)*)/gu;
  for (const match of text.matchAll(properNoun)) {
    const name = match[1].trim();
    const index = match.index ?? 0;
    const first = name.split(/\s+/)[0].toLowerCase();
    if (NOT_NAMES.has(first) || NOT_NAMES.has(name.toLowerCase()) || name.length < 3) continue;

    const before = text.slice(Math.max(0, index - 14), index).toLowerCase();
    const after = text.slice(index + match[1].length, index + match[1].length + 18);
    const atSentenceStart = /(^|[.!?…]\s*|\n\s*)$/.test(text.slice(0, index));

    if (/(?<![\p{L}])chez\s+$/u.test(before)) {
      places.add(`Chez ${name}`);
      people.add(name);
    } else if (/(?<![\p{L}])(à|au|aux|en|vers|dans|près de|depuis)\s+$/u.test(before)) {
      places.add(name);
    } else if (atSentenceStart && !name.includes(" ") && !NAME_FOLLOWERS.test(after)) {
      continue; // probablement un simple mot de début de phrase
    } else {
      people.add(name);
    }
  }

  // Un lieu reconnu ne doit pas être compté comme personne
  for (const place of places) people.delete(place);
  return { people: [...people].slice(0, 10), places: [...places].slice(0, 10) };
}

function detectCategory(text: string): string {
  for (const [label, pattern] of CATEGORIES) if (pattern.test(text)) return label;
  return "Personnel";
}

function detectTags(text: string, entities: string[]): string[] {
  const frequency = new Map<string, number>();
  for (const word of words(text)) if (word.length > 4) frequency.set(word, (frequency.get(word) ?? 0) + 1);
  const entityWords = new Set(entities.flatMap((entity) => words(entity)));
  return [...frequency.entries()]
    .filter(([word]) => !entityWords.has(word))
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 4)
    .map(([word]) => word);
}

export function analyzeOffline(text: string, referenceDate = new Date()): Core {
  const clean = text.replace(/\u0000/g, "").trim();
  const sentences = splitSentences(clean);
  const { people, places } = extractEntities(clean);

  const tasks = sentences
    .filter((sentence) => TASK_PATTERN.test(sentence))
    .map((sentence) => (sentence.length > 120 ? `${sentence.slice(0, 117).trimEnd()}…` : sentence))
    .slice(0, 5);

  return {
    summary: summarize(sentences, clean) || "Souvenir sans texte exploitable.",
    category: detectCategory(clean),
    tags: detectTags(clean, [...people, ...places]),
    // Dates explicites ou « hier / aujourd'hui » seulement : « vendredi » peut être futur.
    eventDate: parseDateQuery(clean, referenceDate, { weekdays: false }),
    people,
    places,
    tasks,
  };
}
