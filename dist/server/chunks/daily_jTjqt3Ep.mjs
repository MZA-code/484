import { t as __exportAll } from "./rolldown-runtime_BJohB4LM.mjs";
import { r as dailySummary } from "./daily_BBpHO9d-.mjs";
import { i as jsonResponse, n as getVoteService } from "./runtime_Df9vlyLi.mjs";
// src/pages/api/daily.ts
var daily_exports = /* @__PURE__ */ __exportAll({
	GET: () => GET,
	prerender: () => false
});
var GET = () => {
	const service = getVoteService();
	if (!service) return jsonResponse({ error: "votes-disabled" }, 503);
	try {
		const daily = service.daily();
		if (!daily) return jsonResponse({ error: "no-daily" }, 404);
		const body = {
			...daily,
			...dailySummary(daily.rivalryId),
			yesterday: daily.yesterday && {
				...daily.yesterday,
				...dailySummary(daily.yesterday.rivalryId)
			}
		};
		return jsonResponse(body, 200, "public, max-age=30");
	} catch (error) {
		console.error("[api/daily]", error.message);
		return jsonResponse({ error: "storage-error" }, 500);
	}
};
// \0virtual:astro:page:src/pages/api/daily@_@ts
var page = () => daily_exports;
export { page };
