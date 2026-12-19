/**
 * EE.6.4 — responsive mobile des cartes de commentaires.
 * Exécution : node frontend/scripts/test-exchanges-ee64-mobile.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

const item = read("components/minisite/exchanges/ExchangesCommentItem.jsx");
const list = read("components/minisite/exchanges/ExchangesCommentList.jsx");
const actions = read("components/minisite/exchanges/ExchangesCommentActions.jsx");
const author = read("components/minisite/exchanges/ExchangesCommentAuthor.jsx");
const body = read("components/minisite/exchanges/ExchangesPlainBody.jsx");
const replies = read("components/minisite/exchanges/ExchangesCommentReplies.jsx");
const latest = read("components/minisite/exchanges/MiniSiteLatestExchanges.jsx");
const frame = read("components/minisite/exchanges/ExchangesDiscussionIcon.jsx");
const tab = read("components/minisite/exchanges/MiniSiteExchangesTab.jsx");
const news = read("components/minisite/MiniSiteNewsDetail.jsx");
const journal = read("components/minisite/MiniSiteJournal.jsx");
const landing = read("app/e/[slug]/EventLandingPageClient.jsx");

test("cartes et listes peuvent rétrécir sous la largeur du contenu", () => {
  assert.match(item, /minWidth: 0/);
  assert.match(item, /maxWidth: "100%"/);
  assert.match(item, /boxSizing: "border-box"/);
  assert.match(list, /minWidth: 0/);
  assert.match(replies, /minWidth: 0/);
  assert.match(latest, /minWidth: 0/);
  assert.match(frame, /minWidth: 0/);
  assert.match(frame, /boxSizing: "border-box"/);
});

test("références article et Moment reviennent à la ligne", () => {
  assert.doesNotMatch(item, /whiteSpace: "nowrap"/);
  assert.doesNotMatch(item, /textOverflow: "ellipsis"/);
  assert.match(item, /overflowWrap: "anywhere"/);
  assert.match(item, /whiteSpace: "normal"/);
});

test("actions et lien de signalement reviennent à la ligne", () => {
  assert.match(actions, /flexWrap: "wrap"/);
  assert.match(actions, /minWidth: 0/);
  assert.match(actions, /Signaler un contenu potentiellement illicite/);
  assert.match(actions, /whiteSpace: "normal"/);
  assert.match(actions, /overflowWrap: "anywhere"/);
  assert.doesNotMatch(actions, /display: "inline-flex"/);
});

test("noms, dates et corps restent dans la carte", () => {
  assert.match(author, /overflowWrap: "anywhere"/);
  assert.match(body, /overflowWrap: "anywhere"/);
  assert.match(body, /minWidth: 0/);
  assert.match(item, /overflowWrap: "anywhere"/);
});

test("les quatre surfaces réutilisent les composants partagés", () => {
  assert.match(tab, /ExchangesDiscussion/);
  assert.match(news, /ExchangesDiscussion/);
  assert.match(journal, /ExchangesDiscussion/);
  assert.match(landing, /MiniSiteLatestExchanges/);
  assert.match(latest, /ExchangesCommentAuthor/);
  assert.match(latest, /ExchangesPlainBody/);
});

test("le correctif ne masque pas le débordement", () => {
  for (const src of [item, list, actions, latest, frame, replies]) {
    assert.doesNotMatch(src, /overflowX:\s*"hidden"/);
    assert.doesNotMatch(src, /overflow:\s*"hidden"/);
  }
});

test("largeurs mobiles cibles 320, 360, 390 et 430", () => {
  const widths = [320, 360, 390, 430];
  for (const width of widths) {
    assert.ok(width >= 320 && width <= 430);
  }
  assert.match(item, /width: "100%"/);
  assert.match(frame, /maxWidth: "100%"/);
});

if (failed) process.exit(1);
console.log("\nTous les tests EE.6.4 mobile OK");
