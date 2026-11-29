import { getMemoryTimestampSeconds } from "./format";
import type { Memory } from "../types";

const MONTHS = [
  "janvier", "fevrier", "mars", "avril", "mai", "juin",
  "juillet", "aout", "septembre", "octobre", "novembre", "decembre",
];
const WEEKDAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

export function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isValidDayKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function dayKeyToDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDayLong(key: string): string {
  return dayKeyToDate(key).toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function build(y: number, m: number, d: number): string | null {
  const key = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return isValidDayKey(key) ? key : null;
}

/** Une date sans année est supposée passée : si elle tombe dans le futur, on prend l'année précédente. */
function withInferredYear(day: number, month: number, now: Date): string | null {
  const thisYear = build(now.getFullYear(), month, day);
  if (!thisYear) return null;
  return dayKeyToDate(thisYear) > now ? build(now.getFullYear() - 1, month, day) : thisYear;
}

/** Comprend « hier », « vendredi dernier », « le 12 novembre », « 27/11 », « 2026-11-27 »… */
export function parseDateQuery(
  input: string,
  now = new Date(),
  options: { weekdays?: boolean } = {}
): string | null {
  const text = normalize(input);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return build(+iso[1], +iso[2], +iso[3]);

  const slash = text.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/);
  if (slash) {
    const year = slash[3] ? (slash[3].length === 2 ? 2000 + +slash[3] : +slash[3]) : null;
    return year ? build(year, +slash[2], +slash[1]) : withInferredYear(+slash[1], +slash[2], now);
  }

  const monthPattern = MONTHS.join("|");
  const long = text.match(new RegExp(`\\b(\\d{1,2}|1er)\\s+(${monthPattern})(?:\\s+(\\d{4}))?\\b`));
  if (long) {
    const day = long[1] === "1er" ? 1 : +long[1];
    const month = MONTHS.indexOf(long[2]) + 1;
    return long[3] ? build(+long[3], month, day) : withInferredYear(day, month, now);
  }

  const shift = (days: number) => {
    const date = new Date(today);
    date.setDate(date.getDate() - days);
    return toDayKey(date);
  };
  if (/\bavant[- ]hier\b/.test(text)) return shift(2);
  if (/\bhier\b/.test(text)) return shift(1);
  if (/\baujourd'?hui\b|\bce jour\b/.test(text)) return shift(0);

  if (options.weekdays === false) return null;

  for (let index = 0; index < WEEKDAYS.length; index += 1) {
    if (new RegExp(`\\b${WEEKDAYS[index]}\\b`).test(text)) {
      let back = (today.getDay() - index + 7) % 7;
      if (back === 0 && /dernier|passe/.test(text)) back = 7;
      return shift(back);
    }
  }
  return null;
}

/** Jour de l'événement : date trouvée par l'IA, sinon jour de création. */
export function getMemoryDay(memory: Memory): string | null {
  if (isValidDayKey(memory.analysis?.eventDate)) return memory.analysis.eventDate;
  const seconds = getMemoryTimestampSeconds(memory.createdAt);
  return seconds ? toDayKey(new Date(seconds * 1000)) : null;
}

export function getMemoriesForDay(memories: Memory[], day: string): Memory[] {
  return memories
    .filter((memory) => getMemoryDay(memory) === day)
    .sort((a, b) => getMemoryTimestampSeconds(a.createdAt) - getMemoryTimestampSeconds(b.createdAt));
}

export function formatMemoryTime(memory: Memory): string {
  const seconds = getMemoryTimestampSeconds(memory.createdAt);
  if (!seconds) return "";
  return new Date(seconds * 1000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
