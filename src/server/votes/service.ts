/**
 * Logique des routes `/api/vote` et `/api/hall-of-fame`, indépendante d'Astro :
 * reçoit des données brutes, renvoie un statut HTTP et un corps JSON.
 */
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { addDays, nextDayStart, parisDay, type DailyPick } from '../../engine/daily';
import { rankRivalries, type Rankings } from './ranking';
import { dayOf, hashIp } from './rate-limit';
import type { DailyCounts, VoteStore } from './store';

export const MIXED_CATEGORY = 'mix';
/** Durée de cache du Hall of Fame (côté serveur et navigateur). */
export const HALL_TTL_MS = 60_000;

export interface ServiceResponse {
  status: number;
  body: unknown;
}

export interface HallOfFame extends Rankings {
  category: string;
  totalVotes: number;
  generatedAt: string;
}

/** Après minuit, un vote pour le débat de la veille compte encore quelques minutes (page ouverte). */
export const DAILY_GRACE_MS = 10 * 60_000;

const VoteBody = z.object({
  rivalryId: z.string().min(1).max(160),
  team: z.enum(['a', 'b', 'none', 'both']),
  category: z.string().min(1).max(60),
  /** Vote au débat du jour. */
  daily: z.literal(true).optional(),
  /** false : débat déjà tranché par ce visiteur, à ne pas recompter au total du débat. */
  global: z.literal(false).optional(),
});

/** Débat du jour : celui d'aujourd'hui, avec ses votes, et le verdict d'hier. */
export interface DailyState {
  day: string;
  number: number;
  rivalryId: string;
  /** Instant du prochain débat (minuit, heure de Paris), en millisecondes. */
  nextAt: number;
  today: DailyCounts;
  yesterday: (DailyCounts & { day: string; number: number; rivalryId: string }) | null;
}

/** Comparaison en temps constant : la durée ne trahit pas le jeton attendu. */
export function sameToken(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface VoteServiceOptions {
  store: VoteStore;
  salt: string;
  rivalries: readonly { id: string; category: string }[];
  categoryIds: readonly string[];
  /** Univers : regroupements de catégories, jouables et filtrables comme une catégorie. */
  universes?: readonly { id: string; categories: readonly string[] }[];
  /** Calendrier du débat du jour : le débat d'une date, et le premier jour (null si vide). */
  daily?: { pick: (day: string) => DailyPick; start: string | null } | undefined;
  now?: () => number;
}

const NO_VOTES: DailyCounts = { aVotes: 0, bVotes: 0, noneVotes: 0, bothVotes: 0, totalVotes: 0 };
const countsOf = (row: DailyCounts | null): DailyCounts =>
  row
    ? {
        aVotes: row.aVotes,
        bVotes: row.bVotes,
        noneVotes: row.noneVotes,
        bothVotes: row.bothVotes,
        totalVotes: row.totalVotes,
      }
    : NO_VOTES;

export function createVoteService({
  store,
  salt,
  rivalries,
  categoryIds,
  universes = [],
  daily,
  now = Date.now,
}: VoteServiceOptions) {
  const categoryOf = new Map(rivalries.map((r) => [r.id, r.category]));
  /** Catégories couvertes par chaque filtre possible : une catégorie, un univers, ou tout. */
  const scopes = new Map<string, ReadonlySet<string>>([
    ...categoryIds.map((c) => [c, new Set([c])] as const),
    ...universes.map((u) => [u.id, new Set(u.categories)] as const),
    [MIXED_CATEGORY, new Set(categoryIds)],
  ]);
  const hallCache = new Map<string, { expires: number; value: HallOfFame }>();

  const isCategory = (c: string) => scopes.has(c);

  return {
    vote(raw: unknown, ip: string): ServiceResponse {
      const parsed = VoteBody.safeParse(raw);
      if (!parsed.success) return { status: 400, body: { error: 'invalid-body' } };
      const { rivalryId, team, category, global } = parsed.data;
      const rivalryCategory = categoryOf.get(rivalryId);
      if (!rivalryCategory) return { status: 400, body: { error: 'unknown-rivalry' } };
      if (!isCategory(category)) return { status: 400, body: { error: 'unknown-category' } };
      if (!scopes.get(category)?.has(rivalryCategory)) {
        return { status: 400, body: { error: 'category-mismatch' } };
      }

      const nowMs = now();
      const day = dayOf(nowMs);

      // Débat du jour : celui d'aujourd'hui (heure de Paris), ou celui d'hier juste après minuit.
      let dailyInput: { day: string; ipHash: string } | undefined;
      if (parsed.data.daily) {
        const today = parisDay(nowMs);
        const days =
          parisDay(nowMs - DAILY_GRACE_MS) === today ? [today] : [today, addDays(today, -1)];
        const dailyDay = days.find((d) => daily?.pick(d).rivalryId === rivalryId);
        if (!dailyDay) return { status: 409, body: { error: 'daily-over' } };
        dailyInput = { day: dailyDay, ipHash: hashIp(ip, salt, `daily|${dailyDay}`) };
      }

      const outcome = store.recordVote({
        rivalryId,
        team,
        ipHash: hashIp(ip, salt, day),
        day,
        nowMs,
        global: global ?? true,
        daily: dailyInput,
      });
      const extra = outcome.daily
        ? { daily: { counted: outcome.daily.counted, ...outcome.daily.counts } }
        : {};
      // Même limité ou en double, le visiteur reçoit les chiffres de la rivalité (lecture seule).
      if (outcome.status === 'counted') {
        return { status: 200, body: { counted: true, ...outcome.pair, ...extra } };
      }
      if (outcome.status === 'duplicate') {
        return {
          status: 200,
          body: { counted: false, reason: 'duplicate', ...outcome.pair, ...extra },
        };
      }
      return {
        status: 429,
        body: { counted: false, reason: outcome.reason, ...outcome.pair, ...extra },
      };
    },

    /** Débat du jour : lequel, ses votes en direct, et le verdict d'hier. null sans calendrier. */
    daily(): DailyState | null {
      if (!daily) return null;
      const nowMs = now();
      const today = daily.pick(parisDay(nowMs));
      const yesterdayDay = addDays(today.day, -1);
      const hasYesterday = daily.start !== null && yesterdayDay >= daily.start;
      const yesterdayRow = hasYesterday ? store.dailyCounts(yesterdayDay) : null;
      const todayRow = store.dailyCounts(today.day);
      return {
        ...today,
        nextAt: nextDayStart(nowMs),
        // Les votes ne valent que pour le débat prévu ce jour-là.
        today: countsOf(todayRow?.rivalryId === today.rivalryId ? todayRow : null),
        yesterday: hasYesterday
          ? {
              ...daily.pick(yesterdayDay),
              ...(yesterdayRow ? { rivalryId: yesterdayRow.rivalryId } : {}),
              ...countsOf(yesterdayRow),
            }
          : null,
      };
    },

    hallOfFame(categoryParam: string | null): ServiceResponse {
      const category = categoryParam || MIXED_CATEGORY;
      if (!isCategory(category)) return { status: 400, body: { error: 'unknown-category' } };

      const nowMs = now();
      const hit = hallCache.get(category);
      if (hit && hit.expires > nowMs) return { status: 200, body: hit.value };

      // Les rivalités retirées du JSON disparaissent du classement.
      const scope = scopes.get(category) as ReadonlySet<string>;
      const rows = store.rivalryCounts(null).filter((r) => {
        const rivalryCategory = categoryOf.get(r.id);
        return rivalryCategory !== undefined && scope.has(rivalryCategory);
      });
      const value: HallOfFame = {
        category,
        totalVotes: rows.reduce((sum, r) => sum + r.aVotes + r.bVotes, 0),
        ...rankRivalries(rows),
        generatedAt: new Date(nowMs).toISOString(),
      };
      hallCache.set(category, { expires: nowMs + HALL_TTL_MS, value });
      return { status: 200, body: value };
    },
  };
}

export type VoteService = ReturnType<typeof createVoteService>;
