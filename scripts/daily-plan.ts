/**
 * Remplit le calendrier du débat du jour (`content/daily.json`) jusqu'à un an d'avance.
 *
 *   npm run daily:plan                       complète jusqu'à 365 jours après aujourd'hui
 *   npm run daily:plan -- --jours 500        jusqu'à 500 jours
 *   npm run daily:plan -- --debut 2026-12-14 premier jour, si le calendrier est vide
 *
 * Les dates déjà écrites ne changent jamais (le débat du jour ne doit pas changer en cours de
 * route) : on ajoute seulement des jours à la fin. Chaque débat n'apparaît qu'une fois, parmi
 * ceux dont les deux teams ont un GIF choisi, et jamais deux jours de suite la même catégorie.
 * Pour imposer un débat à une date (Noël, un soir de match), modifier la ligne à la main.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { addDays, DAY_PATTERN, parisDay } from '../src/engine/daily';
import { shuffle } from '../src/engine/random';
import { dailyPool } from '../src/data/daily-pool';
import { parseDaily, parseRivalries } from '../src/data/parse';

const DAILY_FILE = new URL('../content/daily.json', import.meta.url);
const readJson = (url: URL): unknown => JSON.parse(readFileSync(url, 'utf8'));

function option(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

const ahead = Number(option('jours') ?? 365);
const firstDay = option('debut') ?? addDays(parisDay(Date.now()), 1);
if (!Number.isInteger(ahead) || ahead < 1 || !DAY_PATTERN.test(firstDay)) {
  console.error('Usage : npm run daily:plan -- [--jours 365] [--debut AAAA-MM-JJ]');
  process.exit(1);
}

const { rivalries } = parseRivalries(
  readJson(new URL('../content/rivalries.json', import.meta.url)),
);
const byId = new Map(rivalries.map((r) => [r.id, r]));
const daily = existsSync(DAILY_FILE)
  ? parseDaily(readJson(DAILY_FILE), new Set(byId.keys()))
  : { version: 1 as const, days: {} as Record<string, string> };

const days = { ...daily.days };
const planned = Object.keys(days).sort();
const used = new Set(Object.values(days));
const last = planned.at(-1);
let day = last ? addDays(last, 1) : firstDay;
const until = addDays(parisDay(Date.now()), ahead);

let pool = shuffle(
  dailyPool(rivalries).filter((id) => !used.has(id)),
  Math.random,
);
let previous = last ? byId.get(days[last] as string)?.category : undefined;
let added = 0;
while (day <= until) {
  // Pas deux jours de suite la même catégorie, si on peut faire autrement.
  const index = Math.max(
    0,
    pool.findIndex((id) => byId.get(id)?.category !== previous),
  );
  const id = pool[index];
  if (!id) {
    console.warn(`Plus de débat disponible (tous déjà au calendrier) : arrêt au ${day}.`);
    break;
  }
  pool = pool.filter((_, i) => i !== index);
  days[day] = id;
  previous = byId.get(id)?.category;
  day = addDays(day, 1);
  added++;
}

const sorted = Object.fromEntries(Object.entries(days).sort(([x], [y]) => x.localeCompare(y)));
writeFileSync(
  DAILY_FILE,
  await format(JSON.stringify({ version: 1, days: sorted }, null, 2), { parser: 'json' }),
);

const dates = Object.keys(sorted);
console.log(
  `${added} jour(s) ajouté(s). Calendrier : ${dates.length} jours, du ${dates[0]} au ${dates.at(-1)}.`,
);
console.log(`Débats encore jamais programmés (avec leurs GIF) : ${pool.length}.`);
