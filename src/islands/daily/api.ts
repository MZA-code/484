/**
 * Échanges du débat du jour avec le site : le vote (qui compte aussi au total du débat) et
 * l'état du jour (votes en direct, verdict d'hier).
 */
import type { Choice, PairResult } from '../../engine';
import { readPairResult } from '../debate/votes';

/** Votes du débat du jour. */
export interface DailyCounts {
  aVotes: number;
  bVotes: number;
  noneVotes: number;
  bothVotes: number;
  totalVotes: number;
}

export interface DailyInfo extends DailyCounts {
  day: string;
  number: number;
  rivalryId: string;
}

/** Réponse de GET /api/daily. */
export interface DailyState {
  day: string;
  number: number;
  rivalryId: string;
  nextAt: number;
  today: DailyCounts;
  yesterday: (DailyInfo & { question?: string; a?: string; b?: string }) | null;
}

/** Au-delà, on n'attend plus la réponse du vote pour afficher la suite (elle continue sa route). */
export const DAILY_TIMEOUT_MS = 4000;

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** Votes du jour lus dans une réponse, s'ils sont cohérents. */
export function readDailyCounts(raw: unknown): DailyCounts | null {
  if (!raw || typeof raw !== 'object') return null;
  const { aVotes, bVotes, noneVotes, bothVotes, totalVotes } = raw as Record<string, unknown>;
  if (![aVotes, bVotes, noneVotes, bothVotes, totalVotes].every(isCount)) return null;
  const counts = { aVotes, bVotes, noneVotes, bothVotes, totalVotes } as DailyCounts;
  const sum = counts.aVotes + counts.bVotes + counts.noneVotes + counts.bothVotes;
  return sum === counts.totalVotes ? counts : null;
}

export type DailyVoteResult =
  | { kind: 'counted'; pair: PairResult | null; daily: DailyCounts | null }
  /** Minuit est passé : ce débat n'est plus celui du jour. */
  | { kind: 'over' }
  /** Pas de réponse à temps, ou site injoignable. */
  | { kind: 'unavailable' };

export function sendDailyVote(
  payload: { rivalryId: string; team: Choice; alreadyDecided: boolean },
  doFetch: typeof fetch = fetch,
  timeoutMs = DAILY_TIMEOUT_MS,
): Promise<DailyVoteResult> {
  const body = {
    rivalryId: payload.rivalryId,
    team: payload.team,
    category: 'mix',
    daily: true,
    ...(payload.alreadyDecided ? { global: false } : {}),
  };
  const request = doFetch('/api/vote', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: true,
  })
    .then(async (response): Promise<DailyVoteResult> => {
      if (response.status === 409) return { kind: 'over' };
      const json = (await response.clone().json()) as { daily?: unknown };
      return {
        kind: 'counted',
        pair: await readPairResult(response),
        daily: readDailyCounts(json.daily),
      };
    })
    .catch((): DailyVoteResult => ({ kind: 'unavailable' }));
  const timeout = new Promise<DailyVoteResult>((resolve) =>
    setTimeout(() => resolve({ kind: 'unavailable' }), timeoutMs),
  );
  return Promise.race([request, timeout]);
}

export async function fetchDaily(doFetch: typeof fetch = fetch): Promise<DailyState | null> {
  try {
    // Toujours les votes du moment : la réponse gardée 30 s par le navigateur (pour l'accueil)
    // ne compterait pas le vote qu'on vient de faire.
    const response = await doFetch('/api/daily', { cache: 'no-cache' });
    if (!response.ok) return null;
    const body = (await response.json()) as DailyState;
    const today = readDailyCounts(body.today);
    if (!today || typeof body.rivalryId !== 'string') return null;
    const counts = body.yesterday && readDailyCounts(body.yesterday);
    const yesterday = body.yesterday && counts ? { ...body.yesterday, ...counts } : null;
    return { ...body, today, yesterday };
  } catch {
    return null;
  }
}

/** « 5 h 12 min », « 12 min » ; null sous une minute. */
export function formatDuration(ms: number): string | null {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}

/** Parts du débat : team A et B entre elles (100 % à elles deux), « les deux » et « aucun » sur le total. */
export function dailyParts(c: DailyCounts) {
  const sided = c.aVotes + c.bVotes;
  const a = sided > 0 ? Math.round((c.aVotes / sided) * 100) : 50;
  const pct = (n: number) => (c.totalVotes > 0 ? Math.round((n / c.totalVotes) * 100) : 0);
  return { a, b: 100 - a, sided, both: pct(c.bothVotes), none: pct(c.noneVotes) };
}

/** Votes du choix du visiteur. */
export function chosenVotes(c: DailyCounts, choice: Choice): number {
  return { a: c.aVotes, b: c.bVotes, none: c.noneVotes, both: c.bothVotes }[choice];
}

/** Barre de 10 carrés pour le texte à partager (« 🟨🟨🟨⬜… »). */
export function emojiBar(percent: number): string {
  const full = Math.max(0, Math.min(10, Math.round(percent / 10)));
  return '🟨'.repeat(full) + '⬜'.repeat(10 - full);
}
