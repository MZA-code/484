import { t as __exportAll } from "./rolldown-runtime_BJohB4LM.mjs";
import { t as categories } from "./content_B_wshW54.mjs";
import { i as giphySearchEnabled, n as gifJson, o as moodPlan, t as getGiphyKey } from "./giphy-runtime_CaJtGiz2.mjs";
// src/pages/api/category-gifs.ts
var category_gifs_exports = /* @__PURE__ */ __exportAll({
	GET: () => GET,
	prerender: () => false
});
var GET = ({ request }) => {
	const key = getGiphyKey(request, "home");
	if (!key) return gifJson({ error: "giphy-not-configured" }, 503, "no-store");
	const search = giphySearchEnabled();
	const body = {
		kind: "giphy",
		key,
		plans: Object.fromEntries(categories.map((c) => [c.id, moodPlan({
			giphyIds: c.giphyIds,
			giphyQuery: c.giphyQuery
		}, { search })]))
	};
	return gifJson(body, 200, "private, max-age=86400");
};
// \0virtual:astro:page:src/pages/api/category-gifs@_@ts
var page = () => category_gifs_exports;
export { page };
