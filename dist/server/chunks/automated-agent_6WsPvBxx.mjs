// src/server/automated-agent.ts
/**
* Reconnaît les visiteurs qui ne sont pas des personnes : outils en ligne de commande,
* bibliothèques HTTP, navigateurs pilotés, robots déclarés (moteurs de recherche, IA, aperçus
* de liens, outils SEO). Sert à refuser les votes (votes/guard.ts) et à ne pas leur donner la
* clé Giphy (giphy-runtime.ts) : chaque appel d'un robot mangerait le quota de 100 appels par
* heure de la clé beta, partagé par tout le site.
*
* Un robot qui se fait passer pour Chrome passe à travers : côté navigateur,
* `navigator.webdriver` arrête en plus les navigateurs pilotés (voir src/lib/giphy.ts).
*/
var AUTOMATED_AGENT = /curl|wget|python|httpie|go-http|java\/|okhttp|axios|node-fetch|undici|libwww|scrapy|aiohttp|headless|phantomjs|puppeteer|playwright|selenium|\bbot\b|bot\/|bot;|crawler|crawl\/|spider|facebookexternalhit|meta-external|google-|googleother|lighthouse|pagespeed|slurp|ia_archiver|chatgpt|perplexity|claude-|\bgptbot|preview/i;
/** Vrai si le User-Agent est absent ou celui d'un outil ou robot connu. */
function isAutomatedAgent(userAgent) {
	return !userAgent || AUTOMATED_AGENT.test(userAgent);
}
export { isAutomatedAgent as t };
