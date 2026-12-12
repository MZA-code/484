import { describe, expect, it } from 'vitest';
import { unlockedIds } from './achievements';
import {
  addDays,
  countDailyVote,
  currentStreak,
  dailyFor,
  daysBetween,
  EMPTY_STREAK,
  nextDayStart,
  parisDay,
} from './daily';
import {
  createDebate,
  createDebateCatalog,
  recordOutcome,
  restoreDebate,
  voteDaily,
  type DebateState,
} from './debate';
import { seededRng } from './random';

const at = (iso: string) => Date.parse(iso);

describe('parisDay', () => {
  it('changes at midnight in Paris, not at midnight UTC', () => {
    // Hiver : Paris = UTC + 1.
    expect(parisDay(at('2026-12-13T22:59:59Z'))).toBe('2026-12-13');
    expect(parisDay(at('2026-12-13T23:00:00Z'))).toBe('2026-12-14');
    // Été : Paris = UTC + 2.
    expect(parisDay(at('2026-07-01T21:59:59Z'))).toBe('2026-07-01');
    expect(parisDay(at('2026-07-01T22:00:00Z'))).toBe('2026-07-02');
  });
});

describe('nextDayStart', () => {
  it('gives the next midnight in Paris', () => {
    expect(nextDayStart(at('2026-12-13T10:15:30.250Z'))).toBe(at('2026-12-13T23:00:00Z'));
    expect(nextDayStart(at('2026-12-13T23:00:00Z'))).toBe(at('2026-12-14T23:00:00Z'));
  });

  it('handles the days when the clocks change', () => {
    // 29 mars 2026 : 2 h → 3 h, journée de 23 heures.
    expect(nextDayStart(at('2026-03-28T23:30:00Z'))).toBe(at('2026-03-29T22:00:00Z'));
    // 25 octobre 2026 : 3 h → 2 h, journée de 25 heures.
    expect(nextDayStart(at('2026-10-24T22:30:00Z'))).toBe(at('2026-10-25T23:00:00Z'));
  });
});

describe('days', () => {
  it('adds and counts days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-12-14', '2027-01-01')).toBe(18);
    expect(daysBetween('2026-12-14', '2026-12-13')).toBe(-1);
  });
});

describe('dailyFor', () => {
  const schedule = { '2026-12-14': 'r1', '2026-12-15': 'r2', '2026-12-16': 'gone' };
  const known = new Set(['r1', 'r2', 'f1', 'f2', 'f3']);
  const isKnown = (id: string) => known.has(id);
  const fallback = ['f1', 'f2', 'f3'];

  it('follows the calendar and numbers the days from its first day', () => {
    expect(dailyFor(schedule, '2026-12-14', isKnown, fallback)).toEqual({
      day: '2026-12-14',
      number: 1,
      rivalryId: 'r1',
    });
    expect(dailyFor(schedule, '2026-12-15', isKnown, fallback)?.rivalryId).toBe('r2');
  });

  it('shows the first debate before the calendar starts', () => {
    expect(dailyFor(schedule, '2026-12-12', isKnown, fallback)).toEqual({
      day: '2026-12-12',
      number: 1,
      rivalryId: 'r1',
    });
  });

  it('falls back to a stable pick for a missing day or a deleted debate', () => {
    const removed = dailyFor(schedule, '2026-12-16', isKnown, fallback);
    expect(fallback).toContain(removed?.rivalryId);
    expect(removed?.number).toBe(3);
    const later = dailyFor(schedule, '2027-06-01', isKnown, fallback);
    expect(dailyFor(schedule, '2027-06-01', isKnown, fallback)).toEqual(later);
    expect(dailyFor({}, '2027-06-01', isKnown, [])).toBeNull();
  });
});

describe('daily streak', () => {
  const vote = (day: string) => ({ day, rivalryId: `r-${day}`, team: 'a' as const });

  it('grows day after day and restarts after a missed day', () => {
    let s = countDailyVote(EMPTY_STREAK, vote('2026-12-14'));
    s = countDailyVote(s, vote('2026-12-15'));
    s = countDailyVote(s, vote('2026-12-15'));
    expect(s).toMatchObject({ streak: 2, best: 2 });
    s = countDailyVote(s, vote('2026-12-17'));
    expect(s).toMatchObject({ streak: 1, best: 2 });
  });

  it('is shown while the last vote is from today or yesterday', () => {
    const s = countDailyVote(countDailyVote(EMPTY_STREAK, vote('2026-12-14')), vote('2026-12-15'));
    expect(currentStreak(s, '2026-12-15')).toBe(2);
    expect(currentStreak(s, '2026-12-16')).toBe(2);
    expect(currentStreak(s, '2026-12-17')).toBe(0);
    expect(currentStreak(EMPTY_STREAK, '2026-12-17')).toBe(0);
  });
});

describe('voteDaily', () => {
  const catalog = createDebateCatalog(
    ['heros', 'bouffe'],
    [
      ...['h1', 'h2', 'h3'].map((id) => ({ id, category: 'heros' })),
      ...['b1', 'b2', 'b3'].map((id) => ({ id, category: 'bouffe' })),
    ],
  );
  const ctx = { catalog, rng: seededRng(4) };

  it('counts a new debate as decided in the game, once', () => {
    const start = createDebate(ctx, 'heros');
    const { state, alreadyDecided } = voteDaily(
      start,
      { day: '2026-12-14', rivalryId: 'b2', team: 'b' },
      catalog,
    );
    expect(alreadyDecided).toBe(false);
    expect(state).toMatchObject({ count: 1, done: ['b2'], categories: ['bouffe'] });
    expect(state.history[0]).toEqual({ rivalryId: 'b2', team: 'b', percent: null });
    expect(state.daily).toMatchObject({ streak: 1, best: 1 });
    // Le pourcentage mondial arrive ensuite, comme dans le jeu.
    expect(recordOutcome(state, 'b2', { kind: 'share', percent: 70 }).agreed).toBe(1);

    const again = voteDaily(state, { day: '2026-12-14', rivalryId: 'b2', team: 'a' }, catalog);
    expect(again.alreadyDecided).toBe(true);
    expect(again.state.count).toBe(1);
    expect(again.state.daily).toEqual(state.daily);
  });

  it('does not count again a debate already decided in the game', () => {
    const start = { ...createDebate(ctx, 'heros') };
    const decided = {
      ...start,
      done: ['h1'],
      count: 1,
      history: [{ rivalryId: 'h1', team: 'a' as const, percent: 60 }],
    };
    const { state, alreadyDecided } = voteDaily(
      decided,
      { day: '2026-12-14', rivalryId: 'h1', team: 'b' },
      catalog,
    );
    expect(alreadyDecided).toBe(true);
    expect(state.count).toBe(1);
    expect(state.daily.streak).toBe(1);
  });

  it('unlocks the daily achievements and survives a reload', () => {
    let state = createDebate(ctx, 'heros');
    for (const [i, day] of ['2026-12-14', '2026-12-15', '2026-12-16'].entries()) {
      state = voteDaily(state, { day, rivalryId: `b${i + 1}`, team: 'a' }, catalog).state;
    }
    const rules = [{ id: 'regulier', kind: 'daily' as const, goal: 3 }];
    expect(unlockedIds(state, rules, catalog).has('regulier')).toBe(true);
    const restored = restoreDebate(JSON.parse(JSON.stringify(state)), ctx);
    expect(restored?.daily).toEqual(state.daily);
  });

  it('restores older saves without a daily streak', () => {
    const old: Partial<DebateState> = { ...createDebate(ctx, 'heros') };
    delete old.daily;
    expect(restoreDebate(JSON.parse(JSON.stringify(old)), ctx)?.daily).toEqual(EMPTY_STREAK);
  });
});
