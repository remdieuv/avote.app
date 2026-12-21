/**
 * Discover Lot A — helpers UI Découvrir.
 * Exécution : node scripts/test-discover-ui.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DISCOVER_CATEGORY_TABS,
  DISCOVER_PARTICIPATION_TABS,
  discoverCategoryLabel,
  formatDiscoverStartsAt,
  normalizeDiscoverCategory,
  normalizeDiscoverParticipation,
  normalizeDiscoverTab,
  resolveDiscoverPrimaryCta,
  resolveDiscoverSecondaryCta,
  resolveDiscoverThemeFallback,
  sortDiscoverEventsForAll,
  truncateDiscoverDescription,
} from "../lib/discoverUi.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;

/** @param {string} name @param {() => void} fn */
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

test("quatre onglets dont Tous", () => {
  assert.equal(DISCOVER_CATEGORY_TABS.length, 4);
  assert.deepEqual(
    DISCOVER_CATEGORY_TABS.map((t) => t.id),
    ["all", "upcoming", "live", "finished"],
  );
});

test("V1F.3 — types de participation pris en charge, Consultations omis", () => {
  assert.deepEqual(
    DISCOVER_PARTICIPATION_TABS.map((t) => t.id),
    ["all", "polls", "quiz", "contest"],
  );
  assert.deepEqual(
    DISCOVER_PARTICIPATION_TABS.map((t) => t.label),
    ["Tous", "Sondages", "Quiz", "Concours"],
  );
  assert.equal(normalizeDiscoverParticipation(""), "all");
  assert.equal(normalizeDiscoverParticipation("QUIZ"), "quiz");
  assert.equal(normalizeDiscoverParticipation("sondages"), "polls");
  assert.equal(normalizeDiscoverParticipation("concours"), "contest");
  assert.equal(normalizeDiscoverParticipation("consultations"), "all");
});

test("normalizeDiscoverCategory / Tab", () => {
  assert.equal(normalizeDiscoverCategory("LIVE"), "live");
  assert.equal(normalizeDiscoverCategory("foo"), null);
  assert.equal(normalizeDiscoverTab(""), "all");
  assert.equal(normalizeDiscoverTab("tous"), "all");
  assert.equal(normalizeDiscoverTab("upcoming"), "upcoming");
});

test("labels FR", () => {
  assert.equal(discoverCategoryLabel("upcoming"), "À venir");
  assert.equal(discoverCategoryLabel("live"), "En direct");
  assert.equal(discoverCategoryLabel("finished"), "Terminé");
});

test("formatDiscoverStartsAt", () => {
  assert.equal(formatDiscoverStartsAt(null), null);
  assert.ok(formatDiscoverStartsAt("2026-12-15T18:00:00.000Z"));
});

test("CTA live → Participer + Voir le mini-site", () => {
  const event = {
    discoverCategory: "live",
    joinPath: "/join/e-abc",
    landingPath: "/e/e-abc",
    isLiveConsumed: true,
  };
  const cta = resolveDiscoverPrimaryCta(event);
  assert.deepEqual(cta, { href: "/join/e-abc", label: "Participer" });
  assert.deepEqual(resolveDiscoverSecondaryCta(event, cta), {
    href: "/e/e-abc",
    label: "Voir le mini-site",
  });
});

test("CTA finished sans landing → null", () => {
  assert.equal(
    resolveDiscoverPrimaryCta({
      discoverCategory: "finished",
      joinPath: "/join/e-abc",
      landingPath: null,
      landingEnabled: false,
    }),
    null,
  );
});

test("CTA finished avec landing → Revoir", () => {
  assert.deepEqual(
    resolveDiscoverPrimaryCta({
      discoverCategory: "finished",
      landingPath: "/e/e-abc",
    }),
    { href: "/e/e-abc", label: "Revoir" },
  );
});

test("CTA upcoming → Découvrir (pas de secondaire join)", () => {
  const event = {
    discoverCategory: "upcoming",
    landingPath: "/e/e-abc",
    joinPath: "/join/e-abc",
    isLiveConsumed: false,
  };
  const primary = resolveDiscoverPrimaryCta(event);
  assert.deepEqual(primary, { href: "/e/e-abc", label: "Découvrir" });
  assert.equal(resolveDiscoverSecondaryCta(event, primary), null);
});

test("ordre Tous : live → upcoming ↑ → finished ↓", () => {
  const sorted = sortDiscoverEventsForAll([
    { id: "f2", discoverCategory: "finished", startsAt: "2024-01-01T00:00:00.000Z" },
    { id: "u2", discoverCategory: "upcoming", startsAt: "2027-06-01T00:00:00.000Z" },
    { id: "l1", discoverCategory: "live", startsAt: "2026-01-01T00:00:00.000Z" },
    { id: "f1", discoverCategory: "finished", startsAt: "2025-01-01T00:00:00.000Z" },
    { id: "u1", discoverCategory: "upcoming", startsAt: "2026-06-01T00:00:00.000Z" },
  ]);
  assert.deepEqual(
    sorted.map((e) => e.id),
    ["l1", "u1", "u2", "f1", "f2"],
  );
});

test("fallback thème + truncate description", () => {
  assert.match(
    resolveDiscoverThemeFallback({ slug: "sport" }).gradient,
    /linear-gradient/,
  );
  assert.equal(truncateDiscoverDescription("  hello   world  "), "hello world");
  assert.equal(truncateDiscoverDescription("x".repeat(200)).endsWith("…"), true);
});

test("page discover + bandeau Lot A", () => {
  const page = readFileSync(join(root, "app/discover/page.jsx"), "utf8");
  assert.match(page, /generateMetadata/);
  assert.match(page, /index:\s*true,\s*follow:\s*true/);
  assert.match(page, /DiscoverPageClient/);
  const client = readFileSync(
    join(root, "components/discover/DiscoverPageClient.jsx"),
    "utf8",
  );
  assert.match(client, /Découvrez les événements participatifs/);
  assert.match(client, /En direct maintenant/);
  assert.match(client, /Tous les thèmes/);
  assert.match(client, /Créer mon événement/);
  assert.match(client, /DISCOVER_ACCENT/);
  assert.match(
    readFileSync(join(root, "lib/discoverUi.js"), "utf8"),
    /DISCOVER_ACCENT\s*=\s*"#7c3aed"/,
  );
  const header = readFileSync(
    join(root, "components/landing/LandingHeader.jsx"),
    "utf8",
  );
  assert.match(header, /SiteHeader/);
  assert.match(header, /MARKETING_CONTENT_MAX/);
});

test("V1F.3.1 — participation mobile : 4 libellés, wrap, pas de scroll H", () => {
  const client = readFileSync(
    join(root, "components/discover/DiscoverPageClient.jsx"),
    "utf8",
  );
  assert.deepEqual(
    DISCOVER_PARTICIPATION_TABS.map((t) => t.label),
    ["Tous", "Sondages", "Quiz", "Concours"],
  );
  assert.match(client, /DiscoverParticipationIcon/);
  assert.match(
    client,
    /\.av-discover-participation\s*\{[\s\S]*?flex-wrap:\s*wrap/,
  );
  assert.match(
    client,
    /\.av-discover-participation\s*\{[\s\S]*?overflow:\s*visible/,
  );
  assert.doesNotMatch(
    client,
    /\.av-discover-participation\s*\{[\s\S]*?overflow-x:\s*auto/,
  );
  assert.match(
    client,
    /@media \(max-width: 799px\)\s*\{[\s\S]*?\.av-discover-participation\s*\{[\s\S]*?gap:\s*0\.28rem/,
  );
  assert.match(
    client,
    /@media \(max-width: 799px\)\s*\{[\s\S]*?\.av-discover-participation-btn\s*\{[\s\S]*?padding:\s*0\.36rem 0\.5rem/,
  );
  assert.match(
    client,
    /\.av-discover-participation-btn\s*\{[\s\S]*?white-space:\s*nowrap/,
  );
  assert.doesNotMatch(
    client,
    /\.av-discover-participation-btn\s*\{[\s\S]*?text-overflow:\s*ellipsis/,
  );
  // Rendu ordinateur inchangé : paddings bureau + wrap desktop.
  assert.match(
    client,
    /\.av-discover-participation-btn\s*\{[\s\S]*?padding:\s*0\.38rem 0\.72rem/,
  );
  assert.match(
    client,
    /@media \(min-width: 800px\)\s*\{[\s\S]*?\.av-discover-participation\s*\{[\s\S]*?flex-wrap:\s*wrap/,
  );
  // Thèmes : scroll H mobile conservé.
  assert.match(
    client,
    /\.av-discover-themes\s*\{[\s\S]*?flex-wrap:\s*nowrap[\s\S]*?overflow-x:\s*auto/,
  );
});

test("Lot A bis — barre 50/25/25, thèmes wrap desktop, scrollbar mobile masquée", () => {
  const client = readFileSync(
    join(root, "components/discover/DiscoverPageClient.jsx"),
    "utf8",
  );
  assert.match(
    client,
    /grid-template-columns:\s*minmax\(0,\s*2fr\)\s+minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)/,
  );
  assert.match(
    client,
    /Rechercher un événement, un lieu, un mot-clé…/,
  );
  assert.match(client, /Rechercher un événement…/);
  assert.match(client, /SEARCH_PLACEHOLDER_MOBILE/);
  assert.match(client, /placeholder=\{searchPlaceholder\}/);
  assert.match(client, /text-overflow:\s*clip/);
  assert.match(client, /\.av-discover-themes\s*\{[\s\S]*?scrollbar-width:\s*none/);
  assert.match(client, /\.av-discover-themes::-webkit-scrollbar/);
  assert.match(
    client,
    /@media \(min-width: 800px\)\s*\{[\s\S]*?\.av-discover-themes\s*\{[\s\S]*?flex-wrap:\s*wrap/,
  );
  assert.match(
    client,
    /@media \(min-width: 800px\)\s*\{[\s\S]*?\.av-discover-themes\s*\{[\s\S]*?overflow-x:\s*visible/,
  );
  // Mobile conserve le scroll H (nowrap + overflow-x auto hors media desktop)
  assert.match(
    client,
    /\.av-discover-themes\s*\{[\s\S]*?flex-wrap:\s*nowrap[\s\S]*?overflow-x:\s*auto/,
  );
});

test("carte Discover anatomie Lot A", () => {
  const card = readFileSync(
    join(root, "components/discover/DiscoverEventCard.jsx"),
    "utf8",
  );
  assert.match(card, /resolveDiscoverLandingHref/);
  assert.match(card, /truncateDiscoverDescription/);
  assert.match(card, /resolveDiscoverThemeFallback/);
  assert.match(card, /Mini-site indisponible/);
  assert.doesNotMatch(card, /compte-rendu|rapport/i);
});

test("Lot 5 — persistence URL Discover (helpers + client)", async () => {
  const {
    buildDiscoverSearchParams,
    discoverHrefFromParams,
    parseDiscoverSearchParams,
  } = await import("../lib/discoverUrlState.js");
  const parsed = parseDiscoverSearchParams(
    new URLSearchParams("category=live&city=Paris"),
  );
  assert.equal(parsed.category, "live");
  assert.equal(parsed.city, "Paris");
  assert.equal(parsed.favorites, false);
  assert.equal(
    discoverHrefFromParams(buildDiscoverSearchParams(parsed)),
    "/discover?category=live&city=Paris",
  );
  assert.equal(parseDiscoverSearchParams(new URLSearchParams("")).category, "all");
  assert.equal(
    discoverHrefFromParams(buildDiscoverSearchParams({ category: "all" })),
    "/discover",
  );
  const client = readFileSync(
    join(root, "components/discover/DiscoverPageClient.jsx"),
    "utf8",
  );
  assert.match(client, /discoverUrlState/);
  assert.match(client, /router\.replace/);
});

test("Lot B — favoris URL, reset, chevrons thèmes, retour mini-site", async () => {
  const {
    buildDiscoverSearchParams,
    discoverHrefFromParams,
    hasActiveDiscoverFilters,
    parseDiscoverFavoritesFlag,
    parseDiscoverSearchParams,
  } = await import("../lib/discoverUrlState.js");
  const {
    clearDiscoverReturnHref,
    rememberDiscoverReturnHref,
    readDiscoverReturnHref,
    sanitizeDiscoverReturnHref,
  } = await import("../lib/discoverReturn.js");

  assert.equal(parseDiscoverFavoritesFlag("1"), true);
  assert.equal(parseDiscoverFavoritesFlag("0"), false);
  assert.equal(
    hasActiveDiscoverFilters({ category: "all", q: "", city: "", theme: "" }),
    false,
  );
  assert.equal(
    hasActiveDiscoverFilters({ category: "live" }),
    true,
  );
  assert.equal(
    hasActiveDiscoverFilters({ favorites: true }),
    true,
  );
  assert.equal(
    hasActiveDiscoverFilters({ participation: "quiz" }),
    true,
  );
  assert.equal(
    discoverHrefFromParams(
      buildDiscoverSearchParams({
        category: "all",
        q: "quiz",
        city: "Lyon",
        theme: "sport",
        favorites: true,
      }),
    ),
    "/discover?q=quiz&city=Lyon&theme=sport&favorites=1",
  );
  assert.equal(
    discoverHrefFromParams(
      buildDiscoverSearchParams({
        participation: "quiz",
        theme: "sport",
      }),
    ),
    "/discover?theme=sport&participation=quiz",
  );
  assert.equal(
    parseDiscoverSearchParams(
      new URLSearchParams("participation=consultations"),
    ).participation,
    "all",
  );
  assert.equal(
    parseDiscoverSearchParams(
      new URLSearchParams("favorites=true&theme=sport"),
    ).favorites,
    true,
  );

  assert.equal(sanitizeDiscoverReturnHref("/discover?city=Paris"), "/discover?city=Paris");
  assert.equal(sanitizeDiscoverReturnHref("https://evil.example/phish"), null);
  assert.equal(sanitizeDiscoverReturnHref("/admin"), null);
  const mem = new Map();
  globalThis.window = {
    sessionStorage: {
      setItem: (k, v) => mem.set(k, String(v)),
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      removeItem: (k) => {
        mem.delete(k);
      },
    },
  };
  rememberDiscoverReturnHref("/discover?theme=sport&favorites=1");
  assert.equal(readDiscoverReturnHref(), "/discover?theme=sport&favorites=1");
  // Lot B ter — recherches successives écrasent l’ancienne mémorisation.
  rememberDiscoverReturnHref("/discover?q=beta&city=Lyon");
  assert.equal(readDiscoverReturnHref(), "/discover?q=beta&city=Lyon");
  rememberDiscoverReturnHref("/discover?q=gamma");
  assert.equal(readDiscoverReturnHref(), "/discover?q=gamma");
  clearDiscoverReturnHref();
  assert.equal(readDiscoverReturnHref(), "/discover");
  rememberDiscoverReturnHref("/discover");
  assert.equal(readDiscoverReturnHref(), "/discover");
  delete globalThis.window;

  const client = readFileSync(
    join(root, "components/discover/DiscoverPageClient.jsx"),
    "utf8",
  );
  assert.match(client, /Uniquement favoris/);
  assert.match(client, /Réinitialiser les filtres/);
  assert.match(client, /av-discover-themes-chevron/);
  assert.match(client, /rememberDiscoverReturnHref/);
  assert.match(client, /clearDiscoverReturnHref/);
  assert.match(client, /persistReturnHrefNow/);
  assert.match(client, /useLayoutEffect/);
  assert.match(client, /onNavigateToMiniSite/);
  assert.match(client, /favoritesOnly/);
  assert.match(client, /THEMES_MOBILE_MQ/);
  assert.match(client, /Type de participation/);
  assert.match(client, /DISCOVER_PARTICIPATION_TABS/);
  assert.match(client, /av-discover-participation/);
  assert.match(client, /skipSsrFetchRef/);
  assert.match(client, /mergeDiscoverFavoriteFlags/);
  assert.doesNotMatch(client, /Consultations/);
  // Desktop thèmes inchangés (wrap + pas de chevrons)
  assert.match(
    client,
    /@media \(min-width: 800px\)\s*\{[\s\S]*?\.av-discover-themes\s*\{[\s\S]*?flex-wrap:\s*wrap/,
  );
  assert.match(
    client,
    /@media \(min-width: 800px\)\s*\{[\s\S]*?\.av-discover-themes-chevron\s*\{[\s\S]*?display:\s*none\s*!important/,
  );

  const card = readFileSync(
    join(root, "components/discover/DiscoverEventCard.jsx"),
    "utf8",
  );
  assert.match(card, /onNavigateToMiniSite/);
  assert.match(card, /persistReturnBeforeMiniSite/);

  const shell = readFileSync(
    join(root, "components/minisite/MiniSiteShell.jsx"),
    "utf8",
  );
  assert.match(shell, /Tous les événements/);
  assert.match(shell, /readDiscoverReturnHref/);
  assert.match(shell, /ms-footer-discover/);
  assert.match(shell, /← Retour aux événements/);
  assert.match(shell, /data-testid=["']ms-discover-back["']/);
  assert.match(shell, /data-testid=["']ms-footer-discover["']/);
  assert.match(shell, /useLayoutEffect/);
  // Lien retour au-dessus du bandeau (compact ou hero enfants), hors header global.
  const backIdx = shell.indexOf('data-testid="ms-discover-back"');
  const compactIdx = shell.indexOf("<MiniSiteCompactBanner");
  const childrenIdx = shell.indexOf("{children}");
  const footerLinkIdx = shell.indexOf("Tous les événements");
  const headerIdx = shell.indexOf("<EventLandingNav");
  assert.ok(backIdx > -1 && headerIdx > -1, "marqueurs shell présents");
  assert.ok(backIdx > headerIdx, "retour après header global");
  assert.ok(backIdx < compactIdx, "retour avant bandeau compact");
  assert.ok(backIdx < childrenIdx, "retour avant contenu / hero Accueil");
  assert.ok(
    footerLinkIdx > childrenIdx,
    "pied « Tous les événements » conservé",
  );
  // Haut et pied partagent la même variable d’état discoverReturnHref.
  const footerTestIdIdx = shell.indexOf('data-testid="ms-footer-discover"');
  assert.ok(footerTestIdIdx > childrenIdx, "footer testid après contenu");
  const hrefMatches = shell.match(/href=\{discoverReturnHref\}/g) || [];
  assert.equal(hrefMatches.length, 2, "même href haut + pied");
  assert.doesNotMatch(
    readFileSync(join(root, "components/event/EventLandingNav.jsx"), "utf8"),
    /Retour aux événements/,
  );
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests discover-ui OK");
