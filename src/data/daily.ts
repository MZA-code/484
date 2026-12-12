/**
 * Débat du jour côté site : le calendrier (`content/daily.json`, vérifié au build) et ce qu'il
 * faut pour l'afficher. Le choix du jour lui-même est dans src/engine/daily.ts.
 */
import rawDaily from '../../content/daily.json';
import { dailyFor, type DailyPick } from '../engine/daily';
import { categories, rivalries } from './content';
import { dailyPool } from './daily-pool';
import { questionOf } from './pages';
import { parseDaily } from './parse';

const byId = new Map(rivalries.map((r) => [r.id, r]));
const categoryLabels = new Map(categories.map((c) => [c.id, c.label]));

export const dailySchedule = parseDaily(rawDaily, new Set(byId.keys())).days;
const fallback = dailyPool(rivalries);

/** Débat du jour d'une date (« AAAA-MM-JJ »). */
export function dailyPick(day: string): DailyPick {
  // Le repli n'est jamais vide : le contenu compte toujours des rivalités.
  return dailyFor(dailySchedule, day, (id) => byId.has(id), fallback) as DailyPick;
}

/** Ce qu'on affiche d'un débat hors du jeu (accueil, page du débat du jour). */
export function dailySummary(rivalryId: string) {
  const r = byId.get(rivalryId);
  if (!r) return null;
  return {
    question: questionOf(r),
    category: categoryLabels.get(r.category) ?? r.category,
    a: r.a.name,
    b: r.b.name,
  };
}
