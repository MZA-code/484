// src/lib/og-path.ts
/** Image de partage : dimensions et adresse (celle d'un débat, ou l'image générale du site). */
var OG_WIDTH = 1200;
var SITE_IMAGE_ID = "site";
function ogImagePath(rivalryId = SITE_IMAGE_ID) {
	return `/og/${rivalryId}.png`;
}
export { SITE_IMAGE_ID as n, ogImagePath as r, OG_WIDTH as t };
