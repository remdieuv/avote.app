/**
 * AV-216 — carte Moment (type photo) dans le Journal public et l’aperçu Accueil.
 * Exécution : node frontend/scripts/test-mini-site-journal-moments.mjs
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

const journal = read("components/minisite/MiniSiteJournal.jsx");
const home = read("app/e/[slug]/EventLandingPageClient.jsx");

const photoDispatchStart = journal.indexOf('if (type === "photo" && item.photo)');
const photoDispatchEnd = journal.indexOf('if (type === "article" && item.article)');
const photoDispatch =
  photoDispatchStart >= 0 && photoDispatchEnd > photoDispatchStart
    ? journal.slice(photoDispatchStart, photoDispatchEnd)
    : "";
const momentStart = journal.indexOf("function JournalMomentCard");
const momentEnd = journal.indexOf("function formatJournalDate");
const photoBranch =
  momentStart >= 0 && momentEnd > momentStart
    ? journal.slice(momentStart, momentEnd)
    : "";

test("JournalItemCard gère le type photo", () => {
  assert.ok(photoDispatch, "branche photo absente");
  assert.match(photoDispatch, /JournalMomentCard/);
  assert.ok(photoBranch, "JournalMomentCard absent");
  assert.match(photoBranch, /data-testid="journal-moment-card"/);
});

test("image résolue via resolveApiAssetUrlNullable, carte ignorée sans image", () => {
  assert.match(photoBranch, /resolveApiAssetUrlNullable\(photo\.url/);
  assert.match(photoBranch, /if \(!image\) return null;/);
});

test("libellé « Moment » + date", () => {
  assert.match(photoBranch, /JournalCardTypeHeader type="photo"/);
  assert.match(photoBranch, /formatJournalDate\(photo\.createdAt\)/);
  assert.match(journal, /JournalCardTypeHeader/);
});

test("légende facultative, extrait en compact", () => {
  assert.match(photoBranch, /captionText \?/);
  assert.match(photoBranch, /excerptFrenchText\(caption, 160\)/);
  assert.match(photoBranch, /formatFrenchDisplayText\(captionText\)/);
});

test("version complète responsive + version compacte 72px", () => {
  assert.match(photoBranch, /width: "100%"/);
  assert.match(photoBranch, /maxHeight: "min\(75vw, 440px\)"/);
  assert.match(photoBranch, /gridTemplateColumns: compact \? "72px minmax\(0, 1fr\)"/);
  assert.match(photoBranch, /width: 72,\s*height: 72/);
});

test("cohérence graphique avec les cartes existantes", () => {
  assert.match(photoBranch, /borderRadius: "16px"/);
  assert.match(photoBranch, /boxShadow: "0 8px 24px rgba\(15,23,42,0\.05\)"/);
  assert.match(photoBranch, /JournalCardTypeHeader/);
  assert.match(photoBranch, /alt=\{caption \|\| "Moment de l’événement"\}/);
});

test("aperçu Accueil : MiniSiteJournalPreview réutilise JournalItemCard compact", () => {
  assert.match(journal, /export function MiniSiteJournalPreview/);
  assert.match(journal, /<JournalItemCard[\s\S]{0,160}compact/);
  assert.match(home, /MiniSiteJournalPreview/);
  assert.match(home, /items=\{journalPreviewItems\}/);
});

test("non-régression : autres types toujours rendus", () => {
  for (const t of ["news", "article", "auto_question", "auto_result"]) {
    assert.match(journal, new RegExp(`type === "${t}"`));
  }
  assert.match(journal, /data-testid="journal-article-card"/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests AV-216 Moments Journal frontend OK");
