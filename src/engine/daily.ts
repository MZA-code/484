/**
 * Débat du jour : fonctions pures, sans interface ni réseau.
 *
 * - Le jour change à minuit, heure de Paris (pas à minuit UTC), pour tout le monde.
 * - Le débat de chaque jour vient d'un calendrier écrit à l'avance (content/daily.json) : un
 *   déploiement ne change jamais le débat du jour. Un jour absent du calendrier (calendrier
 *   épuisé, débat supprimé) prend un débat de secours, toujours le même pour ce jour-là.
 * - Le numéro (« Débat du jour n° 12 ») compte les jours depuis le premier jour du calendrier.
 */
import { hashString } from '../lib/color';

export const DAILY_TIME_ZONE = 'Europe/Paris';
const DAY_MS = 86_400_000;
/** Date « AAAA-MM-JJ ». */
export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Heure de Paris d'un instant : le jour, et le temps écoulé depuis minuit (heure affichée). */
function parisClock(nowMs: number): { day: string; sinceMidnightMs: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: DAILY_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(nowMs));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';
  const ms = ((nowMs % 1000) + 1000) % 1000;
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    sinceMidnightMs:
      (Number(get('hour')) * 3600 + Number(get('minute')) * 60 + Number(get('second'))) * 1000 + ms,
  };
}

/** Jour en cours à Paris, « AAAA-MM-JJ ». */
export function parisDay(nowMs: number): string {
  return parisClock(nowMs).day;
}

/** Jour `n` jours après `day` (avant si `n` est négatif). */
export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Nombre de jours de `from` à `to` (négatif si `to` est avant). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/**
 * Instant du prochain minuit à Paris. Les changements d'heure (à 2 h ou 3 h du matin) font
 * des journées de 23 ou 25 heures : on vérifie donc le résultat et on le corrige.
 */
export function nextDayStart(nowMs: number): number {
  const { day, sinceMidnightMs } = parisClock(nowMs);
  let guess = nowMs + DAY_MS - sinceMidnightMs;
  for (let i = 0; i < 3; i++) {
    const clock = parisClock(guess);
    if (clock.day === day) guess += DAY_MS - clock.sinceMidnightMs;
    else if (clock.sinceMidnightMs > 0) guess -= clock.sinceMidnightMs;
    else break;
  }
  return guess;
}

/** Calendrier des débats du jour : jour → rivalité. */
export type DailySchedule = Readonly<Record<string, string>>;

export interface DailyPick {
  day: string;
  /** Numéro du débat du jour (1 le premier jour du calendrier). */
  number: number;
  rivalryId: string;
}

/** Premier jour du calendrier, ou null s'il est vide. */
export function firstDay(schedule: DailySchedule): string | null {
  return Object.keys(schedule).sort()[0] ?? null;
}

/**
 * Débat d'un jour. Avant le premier jour du calendrier, c'est le premier débat (aperçu, n° 1).
 * Un jour sans débat valable prend un débat de secours parmi `fallback`, tiré d'après la date.
 */
export function dailyFor(
  schedule: DailySchedule,
  day: string,
  isKnown: (rivalryId: string) => boolean,
  fallback: readonly string[],
): DailyPick | null {
  const start = firstDay(schedule);
  const asked = start && day < start ? start : day;
  const number = start ? Math.max(1, daysBetween(start, day) + 1) : 1;
  const planned = schedule[asked];
  if (planned && isKnown(planned)) return { day, number, rivalryId: planned };
  if (fallback.length === 0) return null;
  const rivalryId = fallback[hashString(`daily|${day}`) % fallback.length] as string;
  return { day, number, rivalryId };
}

/** Série de jours d'affilée : le jour du dernier vote, la série en cours, la meilleure. */
export interface DailyStreak {
  /** Dernier vote au débat du jour, ou null. */
  last: { day: string; rivalryId: string; team: 'a' | 'b' | 'none' | 'both' } | null;
  streak: number;
  best: number;
}

export const EMPTY_STREAK: DailyStreak = { last: null, streak: 0, best: 0 };

/**
 * Compte le vote du jour dans la série : +1 si le dernier vote date d'hier, sinon on repart à 1.
 * Un deuxième vote le même jour ne change rien.
 */
export function countDailyVote(
  streak: DailyStreak,
  vote: NonNullable<DailyStreak['last']>,
): DailyStreak {
  if (streak.last?.day === vote.day) return streak;
  const next = streak.last && addDays(streak.last.day, 1) === vote.day ? streak.streak + 1 : 1;
  return { last: vote, streak: next, best: Math.max(streak.best, next) };
}

/** Série affichée aujourd'hui : elle tient tant que le dernier vote date d'aujourd'hui ou d'hier. */
export function currentStreak(streak: DailyStreak, today: string): number {
  const last = streak.last?.day;
  if (!last) return 0;
  return last === today || addDays(last, 1) === today ? streak.streak : 0;
}
