import { t as getSecret } from "./server_BTK3Nrfw.mjs";
import { o as teamImage, s as tenorGif } from "./content_B_wshW54.mjs";
import { t as isAutomatedAgent } from "./automated-agent_6WsPvBxx.mjs";
import { rmSync } from "node:fs";
// src/lib/gif-match.ts
/** Minuscules, sans accents ; tout ce qui n'est ni lettre ni chiffre devient une espace. */
function normalizeText(value) {
	return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
/** Mots trop vagues pour valider un GIF à eux seuls. */
var VAGUE_WORDS = /* @__PURE__ */ new Set([
	"the",
	"and",
	"with",
	"from",
	"that",
	"this",
	"your",
	"dans",
	"pour",
	"avec",
	"film",
	"movie",
	"show",
	"series",
	"cartoon",
	"anime",
	"funny",
	"meme",
	"reaction",
	"scene",
	"cute",
	"animated"
]);
/**
* Mots significatifs d'une requête (4 lettres ou plus, hors mots vagues) : la validation
* « mot à mot », pour les teams qui sont des idées (« contrôler la météo » → « weather control »)
* plutôt que des noms propres, dont Giphy ne reprend jamais la phrase exacte.
*/
function queryWords(query) {
	const words = normalizeText(query).split(" ").filter((w) => w.length >= 4 && !VAGUE_WORDS.has(w));
	return [...new Set(words)];
}
/** Articles retirés en tête du nom : « Les Jedi » doit accepter un GIF titré « Jedi ». */
var LEADING_ARTICLE = /^(le|la|les|l|un|une|des|du|the)\s+/;
/**
* Mots-clés d'une team : ceux écrits dans `giphyKeywords`, sinon son nom (sans article)
* et sa requête de recherche (souvent le nom anglais : « Darth Vader » pour Dark Vador).
*/
function keywordsFor(team) {
	if (team.giphyKeywords && team.giphyKeywords.length > 0) return [...team.giphyKeywords];
	const name = normalizeText(team.name).replace(LEADING_ARTICLE, "");
	return [...new Set([name, normalizeText(team.giphyQuery)].filter(Boolean))];
}
// src/server/gif-plan.ts
var pick = (list, random) => list[Math.floor(random() * list.length)];
/**
* Le GIF d'ambiance à demander : un choisi à la main tiré au sort, et la recherche si elle est
* permise (`search`, vrai par défaut).
*/
function moodPlan(mood, { search = true, random = Math.random } = {}) {
	const id = pick(mood.giphyIds ?? [], random);
	return search ? {
		id,
		query: mood.giphyQuery
	} : { id };
}
/**
* Plan pour une team : GIF choisis à la main (liens Tenor, images du site, GIF Giphy) tirés au
* sort ensemble ; sinon la recherche validée (si `search`), puis le GIF d'ambiance de la catégorie.
*/
function teamGifPlan(team, options) {
	const search = options.search ?? false;
	const random = options.random ?? Math.random;
	const direct = [...(team.gifUrls ?? []).map(tenorGif), ...(team.images ?? []).map(teamImage)];
	const handPicked = direct.length + team.giphyIds.length;
	const maxAge = handPicked === 1 ? 86400 : 3600;
	const index = Math.floor(random() * handPicked);
	const ready = index < direct.length ? direct[index] : null;
	if (ready) return {
		plan: {
			kind: "gif",
			gif: ready
		},
		maxAge
	};
	if (!options.apiKey) return {
		plan: null,
		maxAge: 0
	};
	const id = team.giphyIds[index - direct.length];
	const mood = options.mood ? moodPlan(options.mood, {
		search,
		random
	}) : void 0;
	if (!id && !search && !mood?.id) return {
		plan: null,
		maxAge: 3600
	};
	return {
		plan: {
			kind: "giphy",
			key: options.apiKey,
			name: team.name,
			id,
			...search ? {
				query: team.giphyQuery,
				keywords: keywordsFor(team),
				words: team.giphyKeywords?.length ? [] : queryWords(team.giphyQuery)
			} : {},
			mood
		},
		maxAge: handPicked > 0 ? maxAge : 3600
	};
}
// src/server/giphy-runtime.ts
/**
* Clés Giphy du site, transmises au navigateur dans les plans de /api/gif-plans, /api/category-gifs et /api/finish-gif :
* c'est le navigateur qui appelle Giphy (règle de GIPHY pour le web, voir src/lib/giphy.ts).
*
* Une clé par partie du site, comme GIPHY le demande (« a different key for each section per
* platform ») : chacune a son propre quota de clé beta (100 appels par heure, D47).
*/
var oldCacheRemoved = false;
/**
* Mode développement sans Giphy (`npm run dev:sans-giphy`) : la clé n'est jamais envoyée au
* navigateur, donc aucun appel à l'API Giphy ; les cartes reçoivent un GIF de remplacement.
* Jamais activé en production (la variable n'existe pas dans cPanel).
*/
function giphyOffline() {
	const mode = getSecret("GIPHY_OFFLINE");
	return mode === "true" || mode === "sans-gif";
}
/**
* Mode sans Giphy ni GIF de remplacement (`npm run dev:sans-giphy -- --sans-gif`) : les cartes
* sans GIF choisi hors Giphy s'affichent comme quand le quota de la clé beta est épuisé.
*/
function placeholdersOff() {
	return getSecret("GIPHY_OFFLINE") === "sans-gif";
}
/** Variable de la clé de chaque partie ; sans elle, la partie prend la clé du jeu (`GIPHY_API_KEY`). */
var SECTION_KEYS = {
	game: "GIPHY_API_KEY",
	home: "GIPHY_HOME_API_KEY",
	finish: "GIPHY_FINISH_API_KEY"
};
/**
* Recherche Giphy pour les teams et les vignettes de l'accueil : coupée par défaut, car chaque
* recherche coûte un appel par visiteur (D47). `GIPHY_SEARCH=true` la remet (clé Enterprise).
*/
function giphySearchEnabled() {
	return getSecret("GIPHY_SEARCH") === "true";
}
/**
* Clé Giphy d'une partie du site. undefined si aucune clé n'est configurée, en mode sans Giphy,
* ou si la demande vient d'un robot (voir automated-agent.ts) : il aura les cartes sans GIF,
* sans toucher au quota.
*/
function getGiphyKey(request, section) {
	if (giphyOffline()) return void 0;
	if (isAutomatedAgent(request.headers.get("user-agent"))) return void 0;
	if (!oldCacheRemoved) {
		oldCacheRemoved = true;
		try {
			rmSync("data/gif-cache.json", { force: true });
		} catch {}
	}
	return getSecret(SECTION_KEYS[section]) || getSecret(SECTION_KEYS.game) || void 0;
}
/**
* Les réponses qui portent la clé restent dans le navigateur (`private`) : un cache partagé
* entre visiteurs ne doit ni servir à un robot la réponse d'une personne, ni l'inverse.
*/
var gifJson = (body, status, cacheControl) => new Response(JSON.stringify(body), {
	status,
	headers: {
		"content-type": "application/json; charset=utf-8",
		"cache-control": cacheControl
	}
});
export { placeholdersOff as a, giphySearchEnabled as i, gifJson as n, moodPlan as o, giphyOffline as r, teamGifPlan as s, getGiphyKey as t };
