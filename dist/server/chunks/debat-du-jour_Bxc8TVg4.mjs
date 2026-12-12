import { t as __exportAll } from "./rolldown-runtime_BJohB4LM.mjs";
import { t as createAstro } from "./compiler_BA8xTRUe.mjs";
import { _ as unescapeHTML, d as maybeRenderHead, f as renderHead, h as addAttribute, i as Fragment, r as renderComponent, s as renderSlot, u as renderTemplate } from "./server_BKb4ykuR.mjs";
import { d as nextDayStart, f as parisDay, m as teamColors, n as rivalries, r as ui } from "./content_B_wshW54.mjs";
import { t as formatText } from "./format_e3SEFHWk.mjs";
import { r as ogImagePath, t as OG_WIDTH } from "./og-path_DQj6tTA5.mjs";
import { a as questionOf, i as categoryById, t as dailyPick } from "./daily_BBpHO9d-.mjs";
import { t as AstroError, v as InvalidComponentArgs } from "./errors_KO625AOd.mjs";
// node_modules/@astrojs/runtime/dist/internal/server/astro-component.js
function validateArgs(args) {
	if (args.length !== 3) return false;
	if (!args[0] || typeof args[0] !== "object") return false;
	return true;
}
function baseCreateComponent(cb, moduleId, propagation) {
	const name = moduleId?.split("/").pop()?.replace(".astro", "") ?? "";
	const fn = (...args) => {
		if (!validateArgs(args)) throw new AstroError({
			...InvalidComponentArgs,
			message: InvalidComponentArgs.message(name)
		});
		return cb(...args);
	};
	Object.defineProperty(fn, "name", {
		value: name,
		writable: false
	});
	fn.isAstroComponentFactory = true;
	fn.moduleId = moduleId;
	fn.propagation = propagation;
	return fn;
}
function createComponentWithOptions(opts) {
	return baseCreateComponent(opts.factory, opts.moduleId, opts.propagation);
}
function createComponent(arg1, moduleId, propagation) {
	if (typeof arg1 === "function") return baseCreateComponent(arg1, moduleId, propagation);
	else return createComponentWithOptions(arg1);
}
// package.json
var version = "1.13.0";
// src/lib/seo.ts
/** Chemin canonique : sans barre finale (« /debat/x/ » → « /debat/x »), sauf l'accueil. */
function canonicalPath(path) {
	return path.replace(/\/+$/, "") || "/";
}
/**
* Sérialise des données structurées pour une balise <script type="application/ld+json">.
* `<` est échappé : un texte du contenu ne peut pas fermer la balise.
*/
function serializeJsonLd(data) {
	return JSON.stringify(data).replace(/</g, "\\u003c");
}
// src/layouts/BaseLayout.astro
createAstro("https://team484.fr");
var $$BaseLayout = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$BaseLayout;
	const { title, description = ui.site.description, image = ogImagePath(), jsonLd = [] } = Astro.props;
	const fullTitle = title ? `${title} · ${ui.site.title}` : ui.site.title;
	const links = [ui.links.github, ui.links.linkedin].filter((link) => link.url !== "");
	const canonical = new URL(canonicalPath(Astro.url.pathname), Astro.site ?? Astro.url).href;
	const imageUrl = new URL(image, Astro.site ?? Astro.url).href;
	const usesTenor = rivalries.some((r) => (r.a.gifUrls?.length ?? 0) + (r.b.gifUrls?.length ?? 0) > 0);
	return renderTemplate`<html lang="fr" data-astro-cid-z4jru4n3><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${fullTitle}</title><meta name="description"${addAttribute(description, "content")}><link rel="canonical"${addAttribute(canonical, "href")}><meta property="og:type" content="website"><meta property="og:locale" content="fr_FR"><meta property="og:site_name"${addAttribute(ui.site.title, "content")}><meta property="og:title"${addAttribute(title ?? ui.site.title, "content")}><meta property="og:description"${addAttribute(description, "content")}><meta property="og:url"${addAttribute(canonical, "content")}><meta property="og:image"${addAttribute(imageUrl, "content")}><meta property="og:image:width"${addAttribute(String(OG_WIDTH), "content")}><meta property="og:image:height"${addAttribute(String(630), "content")}><meta property="og:image:alt"${addAttribute(title ?? ui.site.title, "content")}><meta name="twitter:card" content="summary_large_image">${jsonLd.map((data) => renderTemplate`<script type="application/ld+json">${unescapeHTML(serializeJsonLd(data))}<\/script>`)}<meta name="theme-color" content="#121212"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><script>
      // Préférence d'animations (voir src/lib/motion.ts), posée avant l'affichage pour éviter
      // tout clignotement. Par défaut, animations et GIF activés, même si le système demande
      // de les réduire : les GIF sont le cœur du jeu. L'interrupteur les coupe (choix gardé).
      let motion = null;
      try {
        motion = localStorage.getItem('484:motion');
      } catch {
        // Stockage indisponible : on garde le choix par défaut.
      }
      document.documentElement.dataset.motion = motion === 'reduced' ? 'reduced' : 'full';
    <\/script>${renderSlot($$result, $$slots["head"])}${renderHead($$result)}</head><body data-astro-cid-z4jru4n3><a class="skip-link" href="#contenu" data-astro-cid-z4jru4n3>${ui.site.skipToContent}</a><header class="site-header container" data-astro-cid-z4jru4n3><a class="brand" href="/" data-astro-cid-z4jru4n3><span class="brand-logo" data-astro-cid-z4jru4n3>${ui.site.logo}</span><span class="brand-name" data-astro-cid-z4jru4n3>${ui.site.name}</span></a><div class="header-tools" data-astro-cid-z4jru4n3><button type="button" class="motion-toggle" data-motion-toggle${addAttribute(ui.site.motion.on, "data-on")}${addAttribute(ui.site.motion.off, "data-off")} aria-pressed="true" data-astro-cid-z4jru4n3>${ui.site.motion.label} <span data-motion-state data-astro-cid-z4jru4n3>${ui.site.motion.on}</span></button>${links.length > 0 && renderTemplate`<nav class="social"${addAttribute(ui.site.socialLabel, "aria-label")} data-astro-cid-z4jru4n3>${links.map((link) => renderTemplate`<a${addAttribute(link.url, "href")} rel="me noopener" target="_blank" data-astro-cid-z4jru4n3>${link.label} <span aria-hidden="true" data-astro-cid-z4jru4n3>↗</span></a>`)}</nav>`}</div></header><main id="contenu" data-astro-cid-z4jru4n3>${renderSlot($$result, $$slots["default"])}</main><footer class="site-footer container" data-astro-cid-z4jru4n3><p class="footer-disclaimer" data-astro-cid-z4jru4n3>${ui.footer.disclaimer}</p><div class="footer-row" data-astro-cid-z4jru4n3><nav class="footer-links"${addAttribute(ui.footer.links, "aria-label")} data-astro-cid-z4jru4n3><a class="footer-hall" href="/debat-du-jour" data-astro-cid-z4jru4n3>${ui.footer.daily}</a><a class="footer-hall" href="/hall-of-fame" data-astro-cid-z4jru4n3>${ui.footer.hallOfFame}</a><a class="footer-projects" href="/projets" data-astro-cid-z4jru4n3>${ui.footer.projects}</a></nav><div class="footer-credits" data-astro-cid-z4jru4n3><a class="footer-badge"${addAttribute(ui.footer.giphy.url, "href")} rel="noopener" target="_blank" data-astro-cid-z4jru4n3><img class="giphy-badge-animated" src="/images/giphy/powered-by-giphy.gif" width="200" height="42"${addAttribute(ui.footer.giphy.label, "alt")} loading="lazy" decoding="async" data-astro-cid-z4jru4n3><img class="giphy-badge-still" src="/images/giphy/powered-by-giphy.png" width="200" height="42"${addAttribute(ui.footer.giphy.label, "alt")} loading="lazy" decoding="async" data-astro-cid-z4jru4n3></a>${usesTenor && renderTemplate`<a class="footer-badge footer-badge-tenor"${addAttribute(ui.footer.tenor.url, "href")} rel="noopener" target="_blank" data-astro-cid-z4jru4n3><img src="/images/tenor/powered-by-tenor.svg" width="141" height="18"${addAttribute(ui.footer.tenor.label, "alt")} loading="lazy" decoding="async" data-astro-cid-z4jru4n3></a>`}</div></div><div class="footer-bottom" data-astro-cid-z4jru4n3><nav class="footer-legal"${addAttribute(ui.footer.legal.label, "aria-label")} data-astro-cid-z4jru4n3><ul data-astro-cid-z4jru4n3><li data-astro-cid-z4jru4n3><a href="/debats" data-astro-cid-z4jru4n3>${ui.footer.legal.debates}</a></li><li data-astro-cid-z4jru4n3><a href="/a-propos" data-astro-cid-z4jru4n3>${ui.footer.legal.about}</a></li><li data-astro-cid-z4jru4n3><a href="/mentions-legales" data-astro-cid-z4jru4n3>${ui.footer.legal.mentions}</a></li><li data-astro-cid-z4jru4n3><a href="/confidentialite" data-astro-cid-z4jru4n3>${ui.footer.legal.privacy}</a></li><li data-astro-cid-z4jru4n3><a href="/accessibilite" data-astro-cid-z4jru4n3>${ui.footer.legal.accessibility}</a></li></ul></nav><p class="footer-version" data-astro-cid-z4jru4n3>${formatText(ui.footer.version, { version })}</p></div>${renderSlot($$result, $$slots["footer"])}</footer><script>
      // Interrupteur « Animations » : bascule la préférence et prévient les îlots.
      {
        const root = document.documentElement;
        const button = document.querySelector('[data-motion-toggle]');
        const label = button?.querySelector('[data-motion-state]');
        const reduced = () => {
          if (root.dataset.motion === 'full') return false;
          if (root.dataset.motion === 'reduced') return true;
          return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        };
        const render = () => {
          const on = !reduced();
          button?.setAttribute('aria-pressed', String(on));
          if (label && button) label.textContent = on ? button.dataset.on : button.dataset.off;
        };
        button?.addEventListener('click', () => {
          const next = reduced() ? 'full' : 'reduced';
          root.dataset.motion = next;
          try {
            localStorage.setItem('484:motion', next);
          } catch {
            // Stockage indisponible : le choix vaut pour cette page seulement.
          }
          render();
          window.dispatchEvent(new Event('484:motionchange'));
        });
        render();
      }
    <\/script></body></html>`;
}, "/home/runner/work/484/484/src/layouts/BaseLayout.astro", void 0);
// src/data/debate-data.ts
/** Adresse du fichier de données, versionnée pour que le cache se renouvelle à chaque build. */
var DEBATE_DATA_URL = `/data/debate.json?v=${rivalries.length}-${Date.now().toString(36)}`;
// src/components/StaticDebate.astro
createAstro("https://team484.fr");
var $$StaticDebate = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$StaticDebate;
	const { staticDebate } = Astro.props;
	return renderTemplate`${staticDebate ? renderTemplate`${maybeRenderHead($$result)}<div class="static-debate" aria-busy="true" data-astro-cid-v5qg4gbp><p class="static-category" data-astro-cid-v5qg4gbp>${staticDebate.category}</p><h1 class="static-question" data-astro-cid-v5qg4gbp>${staticDebate.question}</h1><div class="static-arena" data-astro-cid-v5qg4gbp>${[staticDebate.a, staticDebate.b].map((team, i) => renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate`${i === 1 && renderTemplate`<p class="static-vs" aria-hidden="true" data-astro-cid-v5qg4gbp>${ui.debate.vs}</p>`}<div class="static-card"${addAttribute(`--card: ${team.color}`, "style")} data-astro-cid-v5qg4gbp><p class="static-tag" data-astro-cid-v5qg4gbp>${ui.debate.team}</p><h2 class="static-name" data-astro-cid-v5qg4gbp>${team.name}</h2><p class="static-origin" data-astro-cid-v5qg4gbp>${team.origin}</p><p class="static-line" data-astro-cid-v5qg4gbp>${team.line}</p></div>` })}`)}</div></div>` : renderTemplate`<div class="skeleton" aria-busy="true" data-astro-cid-v5qg4gbp><p class="skeleton-text" data-astro-cid-v5qg4gbp>${ui.debate.loading}</p><div class="skeleton-arena" data-astro-cid-v5qg4gbp><div class="skeleton-card" data-astro-cid-v5qg4gbp></div><div class="skeleton-card" data-astro-cid-v5qg4gbp></div></div></div>`}`;
}, "/home/runner/work/484/484/src/components/StaticDebate.astro", void 0);
// src/components/DebatePage.astro
createAstro("https://team484.fr");
var $$DebatePage = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$DebatePage;
	const { title, description, initialRivalry, image, jsonLd, staticDebate, daily } = Astro.props;
	return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, {
		"title": title,
		"description": description,
		"image": image,
		"jsonLd": jsonLd,
		"data-astro-cid-icghngey": true
	}, { "default": ($$result) => renderTemplate`${maybeRenderHead($$result)}<div class="container" data-astro-cid-icghngey>${daily ? renderTemplate`${renderComponent($$result, "DailyApp", null, {
		"client:only": "preact",
		"dataUrl": DEBATE_DATA_URL,
		"daily": daily,
		"texts": ui.daily,
		"data-astro-cid-icghngey": true,
		"client:component-hydration": "only",
		"client:component-path": "/home/runner/work/484/484/src/islands/daily/DailyApp.tsx",
		"client:component-export": "default"
	}, { "fallback": ($$result) => renderTemplate`${renderComponent($$result, "StaticDebate", $$StaticDebate, {
		"slot": "fallback",
		"staticDebate": staticDebate,
		"data-astro-cid-icghngey": true
	})}` })}` : renderTemplate`${renderComponent($$result, "DebateApp", null, {
		"client:only": "preact",
		"dataUrl": DEBATE_DATA_URL,
		"initialRivalry": initialRivalry,
		"loadingText": ui.debate.loading,
		"errorText": ui.debate.loadError,
		"data-astro-cid-icghngey": true,
		"client:component-hydration": "only",
		"client:component-path": "/home/runner/work/484/484/src/islands/debate/DebateApp.tsx",
		"client:component-export": "default"
	}, { "fallback": ($$result) => renderTemplate`${renderComponent($$result, "StaticDebate", $$StaticDebate, {
		"slot": "fallback",
		"staticDebate": staticDebate,
		"data-astro-cid-icghngey": true
	})}` })}`}<noscript><p class="noscript" data-astro-cid-icghngey>${ui.debate.noscript}</p></noscript>${renderSlot($$result, $$slots["after"])}</div>` })}`;
}, "/home/runner/work/484/484/src/components/DebatePage.astro", void 0);
// src/pages/debat-du-jour.astro
var debat_du_jour_exports = /* @__PURE__ */ __exportAll({
	default: () => $$DebatDuJour,
	file: () => $$file,
	prerender: () => false,
	url: () => $$url
});
createAstro("https://team484.fr");
var $$DebatDuJour = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$DebatDuJour;
	const now = Date.now();
	const pick = dailyPick(parisDay(now));
	const rivalry = rivalries.find((r) => r.id === pick.rivalryId);
	if (!rivalry) throw new Error(`Débat du jour introuvable : ${pick.rivalryId}`);
	const question = questionOf(rivalry);
	const nextAt = nextDayStart(now);
	const [colorA, colorB] = teamColors(rivalry.id);
	const team = (t, color) => ({
		name: t.name,
		origin: t.origin,
		line: t.line,
		color
	});
	const maxAge = Math.max(0, Math.min(60, Math.floor((nextAt - now) / 1e3)));
	Astro.response.headers.set("Cache-Control", `public, max-age=${maxAge}`);
	return renderTemplate`${renderComponent($$result, "DebatePage", $$DebatePage, {
		"title": `${formatText(ui.daily.title, { n: pick.number })} : ${question}`,
		"description": formatText(ui.daily.description, { question }),
		"image": ogImagePath(rivalry.id),
		"daily": {
			...pick,
			nextAt
		},
		"staticDebate": {
			question,
			category: categoryById.get(rivalry.category)?.label ?? rivalry.category,
			a: team(rivalry.a, colorA),
			b: team(rivalry.b, colorB)
		}
	})}`;
}, "/home/runner/work/484/484/src/pages/debat-du-jour.astro", void 0);
var $$file = "/home/runner/work/484/484/src/pages/debat-du-jour.astro";
var $$url = "/debat-du-jour";
// \0virtual:astro:page:src/pages/debat-du-jour@_@astro
var page = () => debat_du_jour_exports;
export { page };
