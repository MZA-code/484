/**
 * GET /api/daily
 * Débat du jour : lequel (avec sa question, pour l'accueil), ses votes en direct, le prochain
 * minuit (heure de Paris), et le verdict d'hier. Mis en cache 30 s.
 */
import type { APIRoute } from 'astro';
import { dailySummary } from '../../data/daily';
import { getVoteService, jsonResponse } from '../../server/votes/runtime';

export const prerender = false;

export const GET: APIRoute = () => {
  const service = getVoteService();
  if (!service) return jsonResponse({ error: 'votes-disabled' }, 503);
  try {
    const daily = service.daily();
    if (!daily) return jsonResponse({ error: 'no-daily' }, 404);
    const body = {
      ...daily,
      ...dailySummary(daily.rivalryId),
      yesterday: daily.yesterday && {
        ...daily.yesterday,
        ...dailySummary(daily.yesterday.rivalryId),
      },
    };
    return jsonResponse(body, 200, 'public, max-age=30');
  } catch (error) {
    console.error('[api/daily]', (error as Error).message);
    return jsonResponse({ error: 'storage-error' }, 500);
  }
};
