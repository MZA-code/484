/**
 * Clé Giphy du site, transmise au navigateur dans les plans de /api/gif-plans, /api/category-gifs et /api/finish-gif :
 * c'est le navigateur qui appelle Giphy (règle de GIPHY pour le web, voir src/lib/giphy.ts).
 */
import { rmSync } from 'node:fs';
import { getSecret } from 'astro:env/server';
import { isAutomatedAgent } from './automated-agent';

let oldCacheRemoved = false;

/**
 * Mode développement sans Giphy (`npm run dev:sans-giphy`) : la clé n'est jamais envoyée au
 * navigateur, donc aucun appel à l'API Giphy ; les cartes reçoivent un GIF de remplacement.
 * Jamais activé en production (la variable n'existe pas dans cPanel).
 */
export function giphyOffline(): boolean {
  const mode = getSecret('GIPHY_OFFLINE');
  return mode === 'true' || mode === 'sans-gif';
}

/**
 * Mode sans Giphy ni GIF de remplacement (`npm run dev:sans-giphy -- --sans-gif`) : les cartes
 * sans GIF choisi hors Giphy s'affichent comme quand le quota de la clé beta est épuisé.
 */
export function placeholdersOff(): boolean {
  return getSecret('GIPHY_OFFLINE') === 'sans-gif';
}

/**
 * undefined si la clé Giphy n'est pas configurée, en mode sans Giphy, ou si la demande vient
 * d'un robot (voir automated-agent.ts) : il aura les cartes sans GIF, sans toucher au quota.
 */
export function getGiphyKey(request: Request): string | undefined {
  if (giphyOffline()) return undefined;
  if (isAutomatedAgent(request.headers.get('user-agent'))) return undefined;
  // Les versions avant 1.5.0 gardaient les réponses de Giphy dans un fichier : GIPHY l'interdit.
  if (!oldCacheRemoved) {
    oldCacheRemoved = true;
    try {
      rmSync('data/gif-cache.json', { force: true });
    } catch {
      // Fichier absent ou protégé : rien d'autre à faire.
    }
  }
  return getSecret('GIPHY_API_KEY') || undefined;
}

/**
 * Les réponses qui portent la clé restent dans le navigateur (`private`) : un cache partagé
 * entre visiteurs ne doit ni servir à un robot la réponse d'une personne, ni l'inverse.
 */
export const gifJson = (body: unknown, status: number, cacheControl: string) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cacheControl },
  });
