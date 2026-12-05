/**
 * Ce que le navigateur doit afficher ou demander à Giphy pour une team (voir src/lib/giphy.ts).
 * Le serveur n'appelle jamais Giphy : il tire au sort parmi les GIF choisis à la main, et
 * transmet le GIF d'ambiance de la catégorie, plus la recherche et ses mots-clés quand la
 * recherche est permise (coupée en ligne par défaut : un appel par visiteur, D47).
 */
import type { Team } from '../data/schema';
import { keywordsFor, queryWords } from '../lib/gif-match';
import type { MoodPlan, TeamGifPlan } from '../lib/giphy';
import { teamImage, tenorGif } from './gif-links';

/** GIF d'ambiance d'une catégorie : choisis à la main, sinon une recherche générique. */
export interface CategoryMood {
  giphyIds?: readonly string[] | undefined;
  giphyQuery: string;
}

export interface PlannedGif {
  /** null : pas de GIF possible (rien de choisi à la main, ni recherche, ou pas de clé Giphy). */
  plan: TeamGifPlan | null;
  /**
   * Durée de cache du plan dans le navigateur : un jour s'il n'y a qu'un GIF choisi, sinon une
   * heure ; 0 sans clé Giphy (réglage du serveur, qui peut changer à tout moment).
   */
  maxAge: number;
}

const pick = <T>(list: readonly T[], random: () => number): T | undefined =>
  list[Math.floor(random() * list.length)];

/**
 * Le GIF d'ambiance à demander : un choisi à la main tiré au sort, et la recherche si elle est
 * permise (`search`, vrai par défaut).
 */
export function moodPlan(
  mood: CategoryMood,
  { search = true, random = Math.random }: { search?: boolean; random?: () => number } = {},
): MoodPlan {
  const id = pick(mood.giphyIds ?? [], random);
  return search ? { id, query: mood.giphyQuery } : { id };
}

/**
 * Plan pour une team : GIF choisis à la main (liens Tenor, images du site, GIF Giphy) tirés au
 * sort ensemble ; sinon la recherche validée (si `search`), puis le GIF d'ambiance de la catégorie.
 */
export function teamGifPlan(
  team: Team,
  options: {
    apiKey: string | undefined;
    mood?: CategoryMood | undefined;
    /** Recherche Giphy permise (faux par défaut, comme en ligne : D47). */
    search?: boolean;
    random?: () => number;
  },
): PlannedGif {
  const search = options.search ?? false;
  const random = options.random ?? Math.random;
  // Liens Tenor et images du site : prêts à afficher, rien à demander à Giphy.
  const direct = [...(team.gifUrls ?? []).map(tenorGif), ...(team.images ?? []).map(teamImage)];
  const handPicked = direct.length + team.giphyIds.length;
  const maxAge = handPicked === 1 ? 86400 : 3600;
  const index = Math.floor(random() * handPicked);
  const ready = index < direct.length ? direct[index] : null;
  if (ready) return { plan: { kind: 'gif', gif: ready }, maxAge };

  if (!options.apiKey) return { plan: null, maxAge: 0 };
  const id = team.giphyIds[index - direct.length];
  const mood = options.mood ? moodPlan(options.mood, { search, random }) : undefined;
  // Rien de choisi à la main, pas de recherche, pas de GIF d'ambiance choisi : la carte en carton.
  if (!id && !search && !mood?.id) return { plan: null, maxAge: 3600 };
  return {
    plan: {
      kind: 'giphy',
      key: options.apiKey,
      name: team.name,
      id,
      ...(search
        ? {
            query: team.giphyQuery,
            keywords: keywordsFor(team),
            // Avec des mots-clés écrits à la main, eux seuls valident : pas de validation mot à mot.
            words: team.giphyKeywords?.length ? [] : queryWords(team.giphyQuery),
          }
        : {}),
      mood,
    },
    maxAge: handPicked > 0 ? maxAge : 3600,
  };
}
