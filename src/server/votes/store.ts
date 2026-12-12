/**
 * Stockage des votes dans SQLite (module `node:sqlite` intégré à Node, rien à installer).
 *
 * Tables :
 * - rivalry_votes(rivalry_id, a_votes, b_votes, none_votes, both_votes) : les votes de chaque
 *   rivalité (« aucun des deux » et « les deux » compris)
 * - rate_limits(ip_hash, day, tokens, updated_ms, count) : empreintes d'IP, jamais d'IP en clair
 * - vote_seen : qui (empreinte du jour) a déjà voté pour une rivalité aujourd'hui ; un visiteur
 *   ne compte qu'une fois par jour. Effacée chaque jour.
 * - daily_votes(day, rivalry_id, …) : les votes du débat du jour, une ligne par jour (heure de Paris)
 * - daily_seen : qui (empreinte du jour) a déjà voté au débat du jour ; effacée au bout de 2 jours.
 * Les tables des signalements « Mauvais GIF ? » (migrations 3 et 4) ont été supprimées (migration 7).
 *
 * L'interface `VoteStore` isole le reste du code de SQLite (passage à MySQL possible).
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { addDays } from '../../engine/daily';
import type { RivalryCounts } from './ranking';
import { takeToken, type Bucket } from './rate-limit';

export type Team = 'a' | 'b';
/** Choix d'un vote : une des deux teams, « aucun des deux » ou « les deux ». */
export type Choice = Team | 'none' | 'both';

export interface VoteInput {
  rivalryId: string;
  team: Choice;
  ipHash: string;
  day: string;
  nowMs: number;
  /** false : ne pas compter le vote au total du débat (déjà tranché par ce visiteur). */
  global?: boolean | undefined;
  /** Vote au débat du jour : le jour (heure de Paris) et l'empreinte du visiteur pour ce jour. */
  daily?: { day: string; ipHash: string } | undefined;
}

/** Votes du débat du jour. */
export interface DailyCounts {
  aVotes: number;
  bVotes: number;
  noneVotes: number;
  bothVotes: number;
  totalVotes: number;
}

export interface DailyRow extends DailyCounts {
  day: string;
  rivalryId: string;
}

/** Votes de la rivalité, vus depuis le choix du visiteur, et le détail des quatre choix. */
export interface PairResult {
  chosenVotes: number;
  totalVotes: number;
  aVotes: number;
  bVotes: number;
  noneVotes: number;
  bothVotes: number;
}

/** Résultat d'un vote au débat du jour : compté, ou déjà voté aujourd'hui. */
export interface DailyOutcome {
  counted: boolean;
  counts: DailyCounts;
}

export type VoteOutcome = (
  | { status: 'counted'; pair: PairResult }
  /** Ce visiteur a déjà voté pour cette rivalité aujourd'hui : rien n'est ajouté. */
  | { status: 'duplicate'; pair: PairResult }
  | { status: 'rate-limited'; reason: 'burst' | 'daily'; pair: PairResult }
) & { daily?: DailyOutcome };

export interface VoteStore {
  recordVote(input: VoteInput): VoteOutcome;
  /** Votes par rivalité, filtrés sur un préfixe d'identifiant (« bouffe- ») ou tous. */
  rivalryCounts(idPrefix: string | null): RivalryCounts[];
  /** Votes du débat du jour d'une date, ou null si personne n'a voté. */
  dailyCounts(day: string): DailyRow | null;
  close(): void;
}

/** Migrations successives, appliquées une fois (suivies par `PRAGMA user_version`). */
const MIGRATIONS = [
  // 1. Mode « duels » (avant le pivot).
  `CREATE TABLE contenders (
     id TEXT PRIMARY KEY,
     wins INTEGER NOT NULL DEFAULT 0,
     losses INTEGER NOT NULL DEFAULT 0
   ) STRICT;
   CREATE TABLE pairs (
     a_id TEXT NOT NULL,
     b_id TEXT NOT NULL,
     a_wins INTEGER NOT NULL DEFAULT 0,
     b_wins INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (a_id, b_id),
     CHECK (a_id < b_id)
   ) STRICT;
   CREATE TABLE rate_limits (
     ip_hash TEXT PRIMARY KEY,
     day TEXT NOT NULL,
     tokens REAL NOT NULL,
     updated_ms INTEGER NOT NULL,
     count INTEGER NOT NULL
   ) STRICT;
   CREATE INDEX rate_limits_day ON rate_limits(day);`,
  // 2. Pivot « Team X ou Team Y » : un compteur par rivalité, les tables des duels disparaissent.
  `DROP TABLE contenders;
   DROP TABLE pairs;
   CREATE TABLE rivalry_votes (
     rivalry_id TEXT PRIMARY KEY,
     a_votes INTEGER NOT NULL DEFAULT 0,
     b_votes INTEGER NOT NULL DEFAULT 0
   ) STRICT;`,
  // 3. Signalements « Mauvais GIF ? » : des compteurs, jamais qui a signalé.
  `CREATE TABLE gif_reports (
     rivalry_id TEXT NOT NULL,
     team TEXT NOT NULL CHECK (team IN ('a', 'b')),
     gif_id TEXT NOT NULL,
     reports INTEGER NOT NULL DEFAULT 0,
     last_ms INTEGER NOT NULL,
     PRIMARY KEY (rivalry_id, team, gif_id)
   ) STRICT;
   CREATE TABLE report_limits (
     ip_hash TEXT PRIMARY KEY,
     day TEXT NOT NULL,
     tokens REAL NOT NULL,
     updated_ms INTEGER NOT NULL,
     count INTEGER NOT NULL
   ) STRICT;
   CREATE INDEX report_limits_day ON report_limits(day);`,
  // 4. Anti-spam : un vote par rivalité et un signalement par GIF, par visiteur et par jour.
  `CREATE TABLE vote_seen (
     rivalry_id TEXT NOT NULL,
     ip_hash TEXT NOT NULL,
     day TEXT NOT NULL,
     PRIMARY KEY (rivalry_id, ip_hash)
   ) STRICT;
   CREATE INDEX vote_seen_day ON vote_seen(day);
   CREATE TABLE gif_report_seen (
     rivalry_id TEXT NOT NULL,
     team TEXT NOT NULL,
     gif_id TEXT NOT NULL,
     ip_hash TEXT NOT NULL,
     day TEXT NOT NULL,
     PRIMARY KEY (rivalry_id, team, gif_id, ip_hash)
   ) STRICT;
   CREATE INDEX gif_report_seen_day ON gif_report_seen(day);`,
  // 5. « Aucun des deux » : un troisième compteur par rivalité.
  `ALTER TABLE rivalry_votes ADD COLUMN none_votes INTEGER NOT NULL DEFAULT 0;`,
  // 6. « Les deux » : un quatrième compteur par rivalité.
  `ALTER TABLE rivalry_votes ADD COLUMN both_votes INTEGER NOT NULL DEFAULT 0;`,
  // 7. Fin des signalements « Mauvais GIF ? » : les GIF se choisissent en local (npm run gif-admin).
  `DROP TABLE IF EXISTS gif_reports;
   DROP TABLE IF EXISTS report_limits;
   DROP TABLE IF EXISTS gif_report_seen;`,
  // 8. Débat du jour : ses votes à part, une ligne par jour, et un vote par visiteur et par jour.
  `CREATE TABLE daily_votes (
     day TEXT PRIMARY KEY,
     rivalry_id TEXT NOT NULL,
     a_votes INTEGER NOT NULL DEFAULT 0,
     b_votes INTEGER NOT NULL DEFAULT 0,
     none_votes INTEGER NOT NULL DEFAULT 0,
     both_votes INTEGER NOT NULL DEFAULT 0
   ) STRICT;
   CREATE TABLE daily_seen (
     day TEXT NOT NULL,
     ip_hash TEXT NOT NULL,
     PRIMARY KEY (day, ip_hash)
   ) STRICT;`,
];

/** Échappe `%` et `_` pour un LIKE sur préfixe. */
const likePrefix = (prefix: string) => `${prefix.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export function openSqliteStore(file: string): VoteStore {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 3000;');

  const version = Number(
    (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version,
  );
  MIGRATIONS.slice(version).forEach((sql, i) => {
    db.exec('BEGIN');
    db.exec(sql);
    db.exec(`PRAGMA user_version = ${version + i + 1}`);
    db.exec('COMMIT');
  });

  const q = {
    getBucket: db.prepare(
      'SELECT tokens, updated_ms AS updatedMs, count FROM rate_limits WHERE ip_hash = ?',
    ),
    putBucket: db.prepare(
      `INSERT INTO rate_limits (ip_hash, day, tokens, updated_ms, count) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(ip_hash) DO UPDATE SET tokens = excluded.tokens, updated_ms = excluded.updated_ms, count = excluded.count`,
    ),
    purge: db.prepare('DELETE FROM rate_limits WHERE day < ?'),
    purgeVoteSeen: db.prepare('DELETE FROM vote_seen WHERE day < ?'),
    seeVote: db.prepare(
      'INSERT OR IGNORE INTO vote_seen (rivalry_id, ip_hash, day) VALUES (?, ?, ?)',
    ),
    voteA: db.prepare(
      `INSERT INTO rivalry_votes (rivalry_id, a_votes) VALUES (?, 1)
       ON CONFLICT(rivalry_id) DO UPDATE SET a_votes = a_votes + 1`,
    ),
    voteB: db.prepare(
      `INSERT INTO rivalry_votes (rivalry_id, b_votes) VALUES (?, 1)
       ON CONFLICT(rivalry_id) DO UPDATE SET b_votes = b_votes + 1`,
    ),
    voteNone: db.prepare(
      `INSERT INTO rivalry_votes (rivalry_id, none_votes) VALUES (?, 1)
       ON CONFLICT(rivalry_id) DO UPDATE SET none_votes = none_votes + 1`,
    ),
    voteBoth: db.prepare(
      `INSERT INTO rivalry_votes (rivalry_id, both_votes) VALUES (?, 1)
       ON CONFLICT(rivalry_id) DO UPDATE SET both_votes = both_votes + 1`,
    ),
    one: db.prepare(
      `SELECT a_votes AS aVotes, b_votes AS bVotes, none_votes AS noneVotes,
              both_votes AS bothVotes
       FROM rivalry_votes WHERE rivalry_id = ?`,
    ),
    all: db.prepare(
      `SELECT rivalry_id AS id, a_votes AS aVotes, b_votes AS bVotes, none_votes AS noneVotes,
              both_votes AS bothVotes
       FROM rivalry_votes`,
    ),
    seeDaily: db.prepare('INSERT OR IGNORE INTO daily_seen (day, ip_hash) VALUES (?, ?)'),
    purgeDailySeen: db.prepare('DELETE FROM daily_seen WHERE day < ?'),
    dailyRow: db.prepare(
      `INSERT INTO daily_votes (day, rivalry_id) VALUES (?, ?) ON CONFLICT(day) DO NOTHING`,
    ),
    dailyA: db.prepare('UPDATE daily_votes SET a_votes = a_votes + 1 WHERE day = ?'),
    dailyB: db.prepare('UPDATE daily_votes SET b_votes = b_votes + 1 WHERE day = ?'),
    dailyNone: db.prepare('UPDATE daily_votes SET none_votes = none_votes + 1 WHERE day = ?'),
    dailyBoth: db.prepare('UPDATE daily_votes SET both_votes = both_votes + 1 WHERE day = ?'),
    dailyOne: db.prepare(
      `SELECT day, rivalry_id AS rivalryId, a_votes AS aVotes, b_votes AS bVotes,
              none_votes AS noneVotes, both_votes AS bothVotes
       FROM daily_votes WHERE day = ?`,
    ),
    prefix: db.prepare(
      `SELECT rivalry_id AS id, a_votes AS aVotes, b_votes AS bVotes, none_votes AS noneVotes,
              both_votes AS bothVotes
       FROM rivalry_votes WHERE rivalry_id LIKE ? ESCAPE '\\'`,
    ),
  };

  let lastPurgeDay = '';
  let lastDailyPurgeDay = '';

  function dailyRow(day: string): DailyRow | null {
    const row = q.dailyOne.get(day) as Omit<DailyRow, 'totalVotes'> | undefined;
    if (!row) return null;
    return { ...row, totalVotes: row.aVotes + row.bVotes + row.noneVotes + row.bothVotes };
  }

  const emptyDaily: DailyCounts = {
    aVotes: 0,
    bVotes: 0,
    noneVotes: 0,
    bothVotes: 0,
    totalVotes: 0,
  };
  const counts = ({ aVotes, bVotes, noneVotes, bothVotes, totalVotes }: DailyCounts) => ({
    aVotes,
    bVotes,
    noneVotes,
    bothVotes,
    totalVotes,
  });

  function pairResult(rivalryId: string, choice: Choice): PairResult {
    const row = q.one.get(rivalryId) as
      { aVotes: number; bVotes: number; noneVotes: number; bothVotes: number } | undefined;
    const counts = row ?? { aVotes: 0, bVotes: 0, noneVotes: 0, bothVotes: 0 };
    const chosen = {
      a: counts.aVotes,
      b: counts.bVotes,
      none: counts.noneVotes,
      both: counts.bothVotes,
    }[choice];
    return {
      chosenVotes: chosen,
      totalVotes: counts.aVotes + counts.bVotes + counts.noneVotes + counts.bothVotes,
      ...counts,
    };
  }

  const voteFor = { a: q.voteA, b: q.voteB, none: q.voteNone, both: q.voteBoth };
  const dailyFor = { a: q.dailyA, b: q.dailyB, none: q.dailyNone, both: q.dailyBoth };

  return {
    recordVote({ rivalryId, team, ipHash, day, nowMs, global = true, daily }) {
      db.exec('BEGIN IMMEDIATE');
      try {
        // Ménage des empreintes des jours précédents (une fois par jour suffit).
        if (lastPurgeDay !== day) {
          q.purge.run(day);
          q.purgeVoteSeen.run(day);
          lastPurgeDay = day;
        }
        const taken = takeToken(q.getBucket.get(ipHash) as Bucket | undefined, nowMs);
        q.putBucket.run(ipHash, day, taken.next.tokens, taken.next.updatedMs, taken.next.count);
        // Premier vote du jour de ce visiteur pour cette rivalité ? Sinon, on ne compte rien.
        // Un vote du débat du jour sur un débat déjà tranché ne compte pas une 2e fois au total.
        const first =
          taken.allowed && global && Number(q.seeVote.run(rivalryId, ipHash, day).changes) > 0;
        if (first) voteFor[team].run(rivalryId);
        const pair = pairResult(rivalryId, team);
        let dailyOutcome: DailyOutcome | undefined;
        if (daily) {
          if (lastDailyPurgeDay !== daily.day) {
            q.purgeDailySeen.run(addDays(daily.day, -1));
            lastDailyPurgeDay = daily.day;
          }
          const firstDaily =
            taken.allowed && Number(q.seeDaily.run(daily.day, daily.ipHash).changes) > 0;
          if (firstDaily) {
            q.dailyRow.run(daily.day, rivalryId);
            dailyFor[team].run(daily.day);
          }
          const row = dailyRow(daily.day);
          dailyOutcome = { counted: firstDaily, counts: row ? counts(row) : emptyDaily };
        }
        db.exec('COMMIT');
        const extra = dailyOutcome ? { daily: dailyOutcome } : {};
        if (!taken.allowed) return { status: 'rate-limited', reason: taken.reason, pair, ...extra };
        return first || (!global && dailyOutcome?.counted)
          ? { status: 'counted', pair, ...extra }
          : { status: 'duplicate', pair, ...extra };
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },

    rivalryCounts(idPrefix) {
      const rows = idPrefix ? q.prefix.all(likePrefix(idPrefix)) : q.all.all();
      return rows as unknown as RivalryCounts[];
    },

    dailyCounts(day) {
      return dailyRow(day);
    },

    close() {
      db.close();
    },
  };
}
