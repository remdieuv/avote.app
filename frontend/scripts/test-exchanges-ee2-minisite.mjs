/**
 * EE.2 — intégration échanges mini-site (FE structure + capacités + exclusions EE.3).
 * Exécution : node frontend/scripts/test-exchanges-ee2-minisite.mjs
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  resolveVisibleMiniSiteTabs,
  MINI_SITE_TAB_LABELS,
  MINI_SITE_AVAILABLE_OPTIONAL_TAB_IDS,
} from "../lib/miniSiteUi.js";
import {
  resolveExchangesCapabilities,
  isExchangesTabVisible,
  isJournalCommentsVisible,
  isHomeLatestExchangesVisible,
} from "../lib/exchangesCapabilities.js";
import { exchangesCountLabel } from "../lib/exchangesCountLabel.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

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

test("nav : label Échanges + ordre après Journal", () => {
  assert.equal(MINI_SITE_TAB_LABELS.echanges, "Échanges");
  assert.deepEqual(
    [...MINI_SITE_AVAILABLE_OPTIONAL_TAB_IDS],
    ["resultats", "journal", "echanges", "galerie", "a-propos"],
  );
  const tabs = resolveVisibleMiniSiteTabs([
    { id: "accueil", enabled: true },
    { id: "participer", enabled: true },
    { id: "resultats", enabled: true },
    { id: "journal", enabled: true },
    { id: "echanges", enabled: true },
    { id: "galerie", enabled: true },
    { id: "a-propos", enabled: true },
  ]);
  assert.deepEqual(
    tabs.map((t) => t.id),
    [
      "accueil",
      "participer",
      "resultats",
      "journal",
      "echanges",
      "galerie",
      "a-propos",
    ],
  );
});

test("capacités OFF / absentes → zéro UI", () => {
  assert.deepEqual(resolveExchangesCapabilities(null), {
    available: false,
    general: null,
    journal: null,
    homeLatest: false,
  });
  assert.equal(isExchangesTabVisible({}), false);
  assert.equal(isJournalCommentsVisible({ tabs: [] }), false);
  assert.equal(isHomeLatestExchangesVisible({}), false);
});

test("capacités ON : general / journal / homeLatest", () => {
  const payload = {
    exchanges: {
      available: true,
      general: { status: "open" },
      journal: { status: "closed" },
      homeLatest: true,
    },
  };
  assert.equal(isExchangesTabVisible(payload), true);
  assert.equal(isJournalCommentsVisible(payload), true);
  assert.equal(isHomeLatestExchangesVisible(payload), true);

  const noHome = {
    exchanges: {
      available: true,
      general: { status: "open" },
      journal: null,
      homeLatest: false,
    },
  };
  assert.equal(isHomeLatestExchangesVisible(noHome), false);
  assert.equal(isJournalCommentsVisible(noHome), false);

  const journalOnly = {
    exchanges: {
      available: true,
      general: null,
      journal: { status: "open" },
      homeLatest: false,
    },
  };
  assert.equal(isExchangesTabVisible(journalOnly), true);
});

test("EE.6.3 — filtres, compteurs et navigation", () => {
  const tab = read("components/minisite/exchanges/MiniSiteExchangesTab.jsx");
  const journal = read("components/minisite/MiniSiteJournal.jsx");
  const home = read("components/minisite/MiniSiteHome.jsx");
  const article = read("components/minisite/MiniSiteNewsDetail.jsx");
  assert.match(tab, /Tous les échanges/);
  assert.match(tab, /Discussion générale/);
  assert.match(tab, /context=\{discussionContext\}/);
  assert.match(tab, /discussionContext = active === "ALL" \? "ALL" : active/);
  assert.doesNotMatch(tab, /articleId=/);
  assert.doesNotMatch(tab, /photoId=/);
  const api = read("lib/exchangesApi.js");
  assert.match(api, /params\.set\("context", opts\.context\)/);
  assert.match(api, /if \(opts\.articleId\) params\.set\("articleId"/);
  assert.match(api, /if \(opts\.photoId\) params\.set\("photoId"/);
  const hook = read("lib/useExchangesComments.js");
  assert.match(hook, /context === "ARTICLE" && !articleId/);
  assert.match(hook, /context === "PHOTO" && !photoId/);
  assert.match(article, /context="ARTICLE"/);
  assert.match(journal, /context="PHOTO"/);
  assert.match(journal, /photoId=\{photoId\}/);
  assert.match(tab, /Publier dans la discussion générale/);
  assert.match(journal, /fetchExchangesCommentCounts/);
  assert.match(journal, /journal-article-comments-link/);
  assert.match(journal, /#commentaires/);
  assert.match(journal, /get\("moment"\)/);
  assert.match(article, /id="commentaires"/);
  assert.match(home, /MiniSiteExchangesBannerButton/);
  assert.doesNotMatch(journal, /setInterval\([^)]*comments\/counts/);
  assert.equal(exchangesCountLabel(0, { open: true, emptyLabel: "Commenter" }), "Commenter");
  assert.equal(exchangesCountLabel(1, { open: true, emptyLabel: "Commenter" }), "1 commentaire");
  assert.equal(exchangesCountLabel(4, { open: false, emptyLabel: "Commenter" }), "4 commentaires");
  assert.equal(exchangesCountLabel(0, { open: false, emptyLabel: "Commenter" }), null);
});

test("EE.6.2 — cadre et icône de discussion sur les surfaces", () => {
  const discussion = read("components/minisite/exchanges/ExchangesDiscussion.jsx");
  const latest = read("components/minisite/exchanges/MiniSiteLatestExchanges.jsx");
  const tab = read("components/minisite/exchanges/MiniSiteExchangesTab.jsx");
  const article = read("components/minisite/MiniSiteNewsDetail.jsx");
  const journal = read("components/minisite/MiniSiteJournal.jsx");
  const item = read("components/minisite/exchanges/ExchangesCommentItem.jsx");
  assert.match(discussion, /exchangesDiscussionFrameStyle/);
  assert.match(latest, /ExchangesDiscussionIcon/);
  assert.match(tab, /ExchangesDiscussionIcon/);
  assert.match(article, /ExchangesDiscussionIcon/);
  assert.match(journal, /ExchangesDiscussionIcon/);
  assert.match(item, /authorKind === "ORGANIZER"/);
});

test("fichiers EE.2 présents (composants mutualisés + page)", () => {
  const paths = [
    "lib/exchangesCapabilities.js",
    "lib/exchangesApi.js",
    "lib/useExchangesComments.js",
    "components/minisite/exchanges/ExchangesDiscussion.jsx",
    "components/minisite/exchanges/ExchangesCommentList.jsx",
    "components/minisite/exchanges/ExchangesCommentItem.jsx",
    "components/minisite/exchanges/ExchangesCommentAuthor.jsx",
    "components/minisite/exchanges/ExchangesCommentReplies.jsx",
    "components/minisite/exchanges/ExchangesPlainBody.jsx",
    "components/minisite/exchanges/MiniSiteExchangesTab.jsx",
    "components/minisite/exchanges/MiniSiteLatestExchanges.jsx",
    "app/e/[slug]/echanges/page.jsx",
  ];
  for (const p of paths) {
    assert.ok(existsSync(join(root, p)), `manquant: ${p}`);
  }
});

const tabPage = read("app/e/[slug]/echanges/page.jsx");
const tabComp = read("components/minisite/exchanges/MiniSiteExchangesTab.jsx");
const latest = read("components/minisite/exchanges/MiniSiteLatestExchanges.jsx");
const discussion = read("components/minisite/exchanges/ExchangesDiscussion.jsx");
const list = read("components/minisite/exchanges/ExchangesCommentList.jsx");
const item = read("components/minisite/exchanges/ExchangesCommentItem.jsx");
const body = read("components/minisite/exchanges/ExchangesPlainBody.jsx");
const hook = read("lib/useExchangesComments.js");
const api = read("lib/exchangesApi.js");
const journal = read("components/minisite/MiniSiteJournal.jsx");
const newsDetail = read("components/minisite/MiniSiteNewsDetail.jsx");
const homePage = read("app/e/[slug]/EventLandingPageClient.jsx");
const capsLib = read("lib/exchangesCapabilities.js");

test("onglet : intro + fallback URL + discussion EVENT", () => {
  assert.match(
    tabComp,
    /discussion générale/,
  );
  assert.match(tabComp, /Tous les échanges/);
  assert.match(tabPage, /isExchangesTabVisible/);
  assert.match(tabPage, /router\.replace/);
  // Contribution EE.3 via ExchangesDiscussion (pas de submit direct dans l’onglet).
  assert.doesNotMatch(tabComp, /type=["']submit["']/);
});

test("plain body : pas HTML / dangerouslySetInnerHTML / auto-liens", () => {
  assert.doesNotMatch(body, /dangerouslySetInnerHTML\s*=/);
  assert.doesNotMatch(body, /<a\s|href=\{|linkify|autolink/i);
  assert.match(body, /whiteSpace:\s*["']pre-wrap["']/);
  assert.match(body, /\{content\}/);
});

test("hook : race guard + pas de polling + retry + targetClosed", () => {
  assert.match(hook, /AbortController|reqId/);
  assert.match(hook, /targetCommentsClosed|targetClosed/);
  assert.match(hook, /retry/);
  assert.doesNotMatch(hook, /setInterval|socket|Socket/);
  assert.doesNotMatch(api, /setInterval|socket\.io/i);
  assert.doesNotMatch(discussion, /setInterval/);
  assert.match(list, /exchanges-retry|onRetry/);
  assert.match(list, /exchanges-target-closed-banner/);
});

test("Accueil : bloc Derniers échanges conditionnel max 3 sans pin", () => {
  assert.match(homePage, /MiniSiteLatestExchanges/);
  assert.match(latest, /Derniers échanges/);
  assert.match(latest, /limit:\s*3/);
  assert.match(latest, /variant:\s*["']latest["']/);
  assert.match(latest, /=== ["']PUBLISHED["']/);
  assert.match(latest, /isHomeLatestExchangesVisible/);
  assert.match(latest, /Voir tous les échanges/);
  assert.doesNotMatch(latest, /setInterval/);
  assert.match(api, /variant.*latest|variant === ["']latest["']/);
});

test("Journal : commentaires articles ; Moments ouverture explicite ; pas actualités", () => {
  assert.match(newsDetail, /article-exchanges-section/);
  assert.match(newsDetail, /context=["']ARTICLE["']/);
  assert.match(newsDetail, /isJournalCommentsVisible/);
  const newsStart = newsDetail.indexOf("function NewsDetailView");
  const articleStart = newsDetail.indexOf("function ArticleDetailView");
  assert.ok(newsStart >= 0 && articleStart > newsStart);
  const newsOnly = newsDetail.slice(newsStart, articleStart);
  assert.doesNotMatch(newsOnly, /ExchangesDiscussion|article-exchanges-section/);
  assert.match(journal, /journal-moment-open-discussion/);
  assert.match(journal, /context=["']PHOTO["']/);
  assert.match(journal, /Voir la discussion/);
});

test("pas de env frontend AVOTE_EE1 ; pas likes↔comments", () => {
  assert.doesNotMatch(capsLib, /AVOTE_EE1_EXCHANGES_ENABLED|process\.env/);
  assert.doesNotMatch(api, /AVOTE_EE1_EXCHANGES_ENABLED|process\.env/);
  assert.doesNotMatch(item, /likeCount|toggleLike|voterSessionId/);
  assert.doesNotMatch(discussion, /likeCount|EventLandingPhotoLike/);
  assert.doesNotMatch(journal, /likeCount.*comment|comment.*likeCount/i);
});

test("teaser Accueil reste lecture seule (pas de write EE.3)", () => {
  assert.doesNotMatch(latest, /method:\s*["']POST["']/i);
  assert.doesNotMatch(latest, /honeypot|contribution-rules\/accept/i);
  assert.doesNotMatch(latest, /canEdit|canDelete|Signaler|Publier/);
  assert.doesNotMatch(latest, /ExchangesContributionPanel|ExchangesComposeForm/);
});

test("non-régression : soft-refresh landing inchangé (30s, pas commentaires)", () => {
  assert.match(homePage, /setInterval\(softRefresh,\s*30_000\)/);
  assert.doesNotMatch(homePage, /fetchExchangesComments|\/comments\?/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) EE.2 frontend en échec`);
  process.exit(1);
}
console.log("\nTous les tests EE.2 mini-site frontend OK");
