/**
 * GET /api/category-gifs → quoi demander à Giphy pour les vignettes de toutes les catégories
 * (accueil) : pour chacune, son GIF d'ambiance choisi à la main (tiré au sort), sinon sa
 * recherche `giphyQuery` si la recherche est permise (coupée en ligne par défaut, D47 : la
 * vignette garde alors son icône). Le navigateur demande d'un coup tous les GIF choisis à la main,
 * en un seul appel à Giphy (D45), avec la clé propre à l'accueil.
 *
 * - 200 { kind: 'giphy', key, plans: { [categorie]: { id?, query } } }
 * - 503 clé Giphy absente (ou mode sans Giphy, ou robot) : l'accueil garde les icônes des catégories
 */
import type { APIRoute } from 'astro';
import { categories } from '../../data/content';
import type { CategoryGiphyPlans } from '../../lib/giphy';
import { moodPlan } from '../../server/gif-plan';
import { getGiphyKey, giphySearchEnabled, gifJson as json } from '../../server/giphy-runtime';

export const prerender = false;

export const GET: APIRoute = ({ request }) => {
  const key = getGiphyKey(request, 'home');
  if (!key) return json({ error: 'giphy-not-configured' }, 503, 'no-store');
  const search = giphySearchEnabled();
  const plans = Object.fromEntries(
    categories.map((c) => [
      c.id,
      moodPlan({ giphyIds: c.giphyIds, giphyQuery: c.giphyQuery }, { search }),
    ]),
  );
  const body: CategoryGiphyPlans = { kind: 'giphy', key, plans };
  // Les vignettes de l'accueil changent rarement : un jour de cache dans le navigateur.
  return json(body, 200, 'private, max-age=86400');
};
