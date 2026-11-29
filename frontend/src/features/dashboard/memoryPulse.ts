import type { Memory } from "../../shared/types";
import { getMemoryTimestampSeconds } from "../../shared/utils/format";

export interface PulseDay {
  key: string;
  date: Date;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}

export interface PulseSummary {
  days: PulseDay[];
  weeks: number;
  total: number;
  thisWeek: number;
  streak: number;
  bestDay: number;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** Activité de capture sur les N dernières semaines (semaines du lundi au dimanche). */
export function computePulse(memories: Memory[], weeks = 20): PulseSummary {
  const today = startOfDay(new Date());
  const mondayOffset = (today.getDay() + 6) % 7;
  const start = new Date(today);
  start.setDate(today.getDate() - mondayOffset - (weeks - 1) * 7);

  const counts = new Map<string, number>();
  for (const memory of memories) {
    const seconds = getMemoryTimestampSeconds(memory.createdAt);
    if (!seconds) continue;
    const key = dayKey(new Date(seconds * 1000));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const raw: { key: string; date: Date; count: number; future: boolean }[] = [];
  for (let i = 0; i < weeks * 7; i += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const key = dayKey(date);
    raw.push({ key, date, count: counts.get(key) ?? 0, future: date > today });
  }

  const bestDay = Math.max(1, ...raw.map((day) => day.count));
  const days: PulseDay[] = raw.map((day) => ({
    ...day,
    level:
      day.count === 0
        ? 0
        : (Math.min(4, Math.max(1, Math.ceil((day.count / bestDay) * 4))) as 1 | 2 | 3 | 4),
  }));

  const total = days.reduce((sum, day) => sum + day.count, 0);
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - mondayOffset);
  const thisWeek = days
    .filter((day) => day.date >= weekStart && !day.future)
    .reduce((sum, day) => sum + day.count, 0);

  // Série : jours consécutifs avec au moins un souvenir (aujourd'hui ou hier compris).
  let streak = 0;
  const cursor = new Date(today);
  if ((counts.get(dayKey(cursor)) ?? 0) === 0) cursor.setDate(cursor.getDate() - 1);
  while ((counts.get(dayKey(cursor)) ?? 0) > 0) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { days, weeks, total, thisWeek, streak, bestDay: total === 0 ? 0 : bestDay };
}
