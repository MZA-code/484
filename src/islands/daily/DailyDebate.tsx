/**
 * Débat du jour : le même débat pour tout le monde, qui change à minuit (heure de Paris).
 *
 * Avant le vote : la question et les deux cartes, comme dans le jeu. Après : le verdict du jour
 * en direct, la remarque, la série de jours d'affilée et le partage. En dessous, le verdict
 * d'hier. Le vote compte aussi dans la partie du visiteur (profil, achievements), qui est gardée
 * dans le même stockage local que le jeu.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  createDebate,
  currentStreak,
  DEBATE_STORAGE_KEY,
  debateQuip,
  defaultRng,
  MIN_VOTES_FOR_SHARE,
  MIXED_CATEGORY,
  readJson,
  recordOutcome,
  resolveStorage,
  restoreDebate,
  shareOutcome,
  unlockedIds,
  voteDaily,
  writeJson,
  type Choice,
  type DebateContext,
  type DebateState,
  type Team,
} from '../../engine';
import type { UiTexts } from '../../data/schema';
import { teamColors } from '../../lib/color';
import { formatText, plural } from '../../lib/format';
import { useReducedMotion } from '../../lib/motion';
import { AchievementIcon } from '../debate/AchievementIcon';
import { prefetchDuels } from '../debate/gifs';
import { catalogFrom } from '../debate/init';
import { TeamCard } from '../debate/TeamCard';
import type { DebateData } from '../debate/types';
import { customQuip, type Achievement } from '../debate/useDebate';
import { Vs } from '../debate/Vs';
import {
  chosenVotes,
  dailyParts,
  emojiBar,
  fetchDaily,
  formatDuration,
  sendDailyVote,
  type DailyCounts,
  type DailyState,
} from './api';
import '../debate/debate.css';
import './daily.css';

export interface DailyProps {
  data: DebateData;
  /** Le débat du jour, tel que la page l'a calculé. */
  daily: { day: string; number: number; rivalryId: string; nextAt: number };
  texts: UiTexts['daily'];
}

/** Ne pas détourner les flèches quand on tape du texte ou avec un raccourci système. */
function shouldIgnoreKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return true;
  const target = event.target as HTMLElement | null;
  return !!target?.closest('input, textarea, select, [contenteditable="true"]');
}

/** L'heure qui passe, pour le compte à rebours (une mise à jour toutes les `everyMs`). */
function useNow(everyMs: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return now;
}

interface SplitProps {
  counts: DailyCounts;
  names: { a: string; b: string };
  colors: readonly [string, string];
  choice?: Choice | null;
  votes: string;
  bothText: string;
  noneText: string;
}

/** Les deux camps face à face (A à gauche, B à droite), la barre, puis le nombre de votes. */
function Split({ counts, names, colors, choice, votes, bothText, noneText }: SplitProps) {
  const p = dailyParts(counts);
  const team = (side: Team) => {
    const percent = side === 'a' ? p.a : p.b;
    const other = side === 'a' ? p.b : p.a;
    const cls = [
      'daily-team',
      `daily-team--${side}`,
      percent > other ? 'is-lead' : '',
      choice === side ? 'is-picked' : '',
    ].join(' ');
    return (
      <span class={cls}>
        {p.sided > 0 && <span class="daily-team-percent">{percent} %</span>}
        <span class="daily-team-name">
          <span
            class="daily-swatch"
            style={{ background: colors[side === 'a' ? 0 : 1] }}
            aria-hidden="true"
          />
          {names[side]}
        </span>
      </span>
    );
  };
  return (
    <div class="daily-split">
      <div class="daily-teams">
        {team('a')}
        {team('b')}
      </div>
      {p.sided > 0 && (
        <span class="daily-bar" aria-hidden="true">
          <span style={{ width: `${p.a}%`, background: colors[0] }} />
          <span style={{ flex: 1, background: colors[1] }} />
        </span>
      )}
      <p class="daily-votes">
        {votes}
        {p.both > 0 && (
          <span class={choice === 'both' ? 'is-picked' : undefined}>
            {' · '}
            {formatText(bothText, { percent: p.both })}
          </span>
        )}
        {p.none > 0 && (
          <span class={choice === 'none' ? 'is-picked' : undefined}>
            {' · '}
            {formatText(noneText, { percent: p.none })}
          </span>
        )}
      </p>
    </div>
  );
}

export default function DailyDebate({ data, daily, texts }: DailyProps) {
  const t = data.texts.debate;
  const reducedMotion = useReducedMotion();
  const ctx = useMemo<DebateContext>(
    () => ({ catalog: catalogFrom(data), rng: defaultRng }),
    [data],
  );
  const rules = data.texts.achievements.list;
  const storage = useMemo(() => resolveStorage(() => window.localStorage), []);
  const [state, setState] = useState<DebateState>(
    () =>
      restoreDebate(readJson(storage, DEBATE_STORAGE_KEY), ctx) ??
      createDebate(ctx, MIXED_CATEGORY),
  );
  /** Votes du jour : ceux de la réponse au vote, sinon ceux de /api/daily. */
  const [counts, setCounts] = useState<DailyCounts | null>(null);
  const [live, setLive] = useState<DailyState | null>(null);
  const [justVoted, setJustVoted] = useState(false);
  const [quip, setQuip] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [achievement, setAchievement] = useState<Achievement | null>(null);
  const [copied, setCopied] = useState(false);
  const now = useNow(20_000);
  const stateRef = useRef(state);
  stateRef.current = state;

  const rivalry = data.rivalries.find((r) => r.id === daily.rivalryId);
  const last = state.daily.last;
  const decided: Choice | null =
    last && last.day === daily.day && last.rivalryId === daily.rivalryId ? last.team : null;
  const streak = currentStreak(state.daily, daily.day);
  const colors = teamColors(daily.rivalryId);

  useEffect(() => {
    writeJson(storage, DEBATE_STORAGE_KEY, state);
  }, [storage, state]);

  // Les GIF des deux cartes, en un seul appel.
  useEffect(() => prefetchDuels([daily.rivalryId]), [daily.rivalryId]);

  // Votes du jour en direct et verdict d'hier.
  useEffect(() => {
    let cancelled = false;
    void fetchDaily().then((s) => {
      if (cancelled || !s) return;
      setLive(s);
      if (s.rivalryId !== daily.rivalryId) setOver(true);
      else setCounts((c) => c ?? s.today);
    });
    return () => {
      cancelled = true;
    };
  }, [daily.rivalryId]);

  const choose = useCallback(
    (team: Choice) => {
      if (decided !== null || over || !rivalry) return;
      const vote = { day: daily.day, rivalryId: daily.rivalryId, team };
      const { state: next, alreadyDecided } = voteDaily(state, vote, ctx.catalog);
      const before = unlockedIds(state, rules, ctx.catalog);
      const after = unlockedIds(next, rules, ctx.catalog);
      setAchievement(rules.filter((r) => after.has(r.id) && !before.has(r.id)).at(-1) ?? null);
      setState(next);
      setJustVoted(true);
      const custom = customQuip(rivalry, team);
      setQuip(custom ?? null);

      void sendDailyVote({ rivalryId: daily.rivalryId, team, alreadyDecided }).then((res) => {
        if (res.kind === 'over') {
          setOver(true);
          return;
        }
        const today = res.kind === 'counted' ? res.daily : null;
        if (today) setCounts(today);
        // Le profil compte le pourcentage mondial du débat, comme dans le jeu.
        if (res.kind === 'counted') {
          setState((s) => recordOutcome(s, daily.rivalryId, shareOutcome(res.pair)));
        }
        if (custom) return;
        // Sinon, une remarque selon la part du jour qui a fait le même choix.
        const outcome = shareOutcome(
          today ? { chosenVotes: chosenVotes(today, team), totalVotes: today.totalVotes } : null,
        );
        const picked = debateQuip(stateRef.current, data.texts.quips, outcome, ctx.rng);
        setQuip(picked.text);
        setState((s) => ({ ...s, lastQuipKey: picked.state.lastQuipKey }));
      });
    },
    [decided, over, rivalry, daily, state, ctx, rules, data],
  );

  // Clavier, comme dans le jeu : ← team de gauche, → team de droite, ↑ les deux, ↓ aucun.
  useEffect(() => {
    const keys: Record<string, Choice> = {
      ArrowLeft: 'a',
      ArrowRight: 'b',
      ArrowUp: 'both',
      ArrowDown: 'none',
    };
    const onKey = (event: KeyboardEvent) => {
      if (shouldIgnoreKey(event)) return;
      const picked = keys[event.key];
      if (!picked || decided !== null) return;
      event.preventDefault();
      if (!event.repeat) choose(picked);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choose, decided]);

  if (!rivalry) return <p class="debate-status">{texts.error}</p>;

  const names = { a: rivalry.a.name, b: rivalry.b.name };
  const question = rivalry.question ?? formatText(t.question, names);
  const category = data.categories.find((c) => c.id === rivalry.category)?.label;
  const remaining = daily.nextAt - now;
  const countdown = formatDuration(remaining);
  const newDay = remaining <= 0 || over;

  const share = () => {
    const title = formatText(texts.shareTitle, { n: daily.number });
    const lines = [title, question];
    const streakText = `🔥 ${plural(texts.streak, Math.max(streak, 1))}`;
    if (decided && counts && counts.totalVotes > 0) {
      const chosen = chosenVotes(counts, decided);
      const percent = Math.round((chosen / counts.totalVotes) * 100);
      const label =
        decided === 'a' || decided === 'b' ? `${t.team} ${names[decided]}` : t[decided].label;
      const best = Math.max(counts.aVotes, counts.bVotes, counts.noneVotes, counts.bothVotes);
      lines.push(`${label} ${emojiBar(percent)} ${percent} %`);
      lines.push(`${chosen >= best ? texts.shareMajority : texts.shareMinority} · ${streakText}`);
    } else {
      lines.push(streakText);
    }
    const url = new URL('/debat-du-jour', window.location.origin).href;
    const text = lines.join('\n');
    const copy = () =>
      navigator.clipboard.writeText(`${text}\n${url}`).then(
        () => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2500);
        },
        () => undefined,
      );
    if (typeof navigator.share === 'function') {
      navigator.share({ title, text, url }).catch(copy);
    } else {
      void copy();
    }
  };

  const card = (side: Team) => (
    <div class="team-slot" key={side}>
      <TeamCard
        team={rivalry[side]}
        side={side}
        gifKey={`${rivalry.id}/${side}`}
        stillOnly={reducedMotion}
        color={colors[side === 'a' ? 0 : 1]}
        decided={decided}
        exit={null}
        label={t.team}
        onChoose={choose}
      />
    </div>
  );

  const yesterday = live?.yesterday;

  return (
    <div class="debate daily">
      <div class="debate-head">
        <p class="debate-number">
          <span class="debate-number-value">{formatText(texts.title, { n: daily.number })}</span>
        </p>
        <p class="debate-subtitle">{texts.intro}</p>
      </div>

      {newDay && (
        <p class="daily-new-day">
          {over ? texts.over : texts.newDay} <a href="/debat-du-jour">{texts.reload}</a>
        </p>
      )}

      <div class="debate-stage">
        <div class="debate-question">
          {category && <p class="debate-category">{category}</p>}
          <h1 class="debate-title">{question}</h1>
        </div>

        <div class="arena">
          {card('a')}
          <Vs colors={colors} />
          {card('b')}
        </div>

        <div class="debate-actions">
          <div class="debate-actions-row">
            {(['both', 'none'] as const).map((answer) => (
              <button
                key={answer}
                type="button"
                class={`skip-button ${answer}-button${decided === answer ? ' is-picked' : ''}`}
                disabled={decided !== null || over}
                onClick={() => choose(answer)}
              >
                <AchievementIcon svg={data.icons[answer]} class="action-icon" />
                {t[answer].button}
              </button>
            ))}
          </div>
        </div>

        {decided === null ? (
          <p class="result-hint">
            <span class="hint-keys">{texts.keysHint}</span>
            <span class="hint-touch">{t.pickHint}</span>
          </p>
        ) : (
          <section class="daily-verdict" aria-labelledby="daily-verdict-title">
            {achievement && (
              <div class="daily-achievement">
                <AchievementIcon svg={achievement.svg} class="daily-achievement-icon" />
                <p>
                  {data.texts.achievements.unlocked} · <strong>{achievement.name}</strong>
                  <br />
                  {achievement.text}
                </p>
              </div>
            )}
            <div aria-live="polite">
              {justVoted ? (
                quip ? (
                  <p class="daily-quip pop">{quip}</p>
                ) : (
                  <p class="result-quip result-pending" aria-hidden="true">
                    <span>.</span>
                    <span>.</span>
                    <span>.</span>
                  </p>
                )
              ) : (
                <p class="daily-quip">{texts.already}</p>
              )}
            </div>

            <h2 class="daily-verdict-title" id="daily-verdict-title">
              {texts.todayTitle}
            </h2>
            {counts === null ? (
              <p class="result-quip result-pending" aria-hidden="true">
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </p>
            ) : (
              counts.totalVotes > 0 && (
                <Split
                  counts={counts}
                  names={names}
                  colors={colors}
                  choice={decided}
                  votes={plural(texts.votes, counts.totalVotes)}
                  bothText={t.both.split}
                  noneText={t.none.split}
                />
              )
            )}
            {counts && counts.totalVotes > 0 && counts.totalVotes < MIN_VOTES_FOR_SHARE && (
              <p class="daily-first">{texts.first}</p>
            )}

            <p class="daily-streak">
              <AchievementIcon svg={data.icons.streak} class="daily-streak-icon" />
              <strong>{plural(texts.streak, Math.max(streak, 1))}</strong>
              <span>{texts.streakHint}</span>
            </p>

            <div class="daily-buttons">
              <button type="button" class="skip-button share-button" onClick={share}>
                <AchievementIcon svg={data.icons.share} class="action-icon" />
                {texts.share}
              </button>
              <a class="skip-button daily-play" href="/jouer">
                {texts.play}
              </a>
            </div>
            <p class="share-feedback" aria-live="polite">
              {copied && <span class="pop">{texts.shareCopied}</span>}
            </p>
          </section>
        )}

        {!newDay && (
          <p class="daily-next">
            {countdown ? formatText(texts.next, { time: countdown }) : texts.nextSoon}
          </p>
        )}
      </div>

      {yesterday && (
        <section class="daily-yesterday" aria-labelledby="daily-yesterday-title">
          <h2 class="daily-yesterday-title" id="daily-yesterday-title">
            {texts.yesterdayTitle}
          </h2>
          {yesterday.question && <p class="daily-yesterday-question">{yesterday.question}</p>}
          {yesterday.totalVotes > 0 && yesterday.a && yesterday.b ? (
            <Split
              counts={yesterday}
              names={{ a: yesterday.a, b: yesterday.b }}
              colors={teamColors(yesterday.rivalryId)}
              votes={plural(texts.yesterdayVotes, yesterday.totalVotes)}
              bothText={t.both.split}
              noneText={t.none.split}
            />
          ) : (
            <p class="daily-votes">{texts.yesterdayEmpty}</p>
          )}
        </section>
      )}
    </div>
  );
}
