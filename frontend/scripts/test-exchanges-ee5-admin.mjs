/**
 * EE.5 — contrôles structurels frontend (admin-internal + signalement illicite).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

let failed = 0;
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

test("shell : nav Modération (disponibilité admin EE.6)", () => {
  const src = read("components/internal-admin/InternalAdminShell.jsx");
  assert.match(src, /fetchModerationAvailability/);
  assert.match(src, /showModerationNav/);
  assert.match(src, /dossierContinuity/);
  assert.match(src, /admin-internal\/moderation/);
  assert.match(src, /label: "Modération"/);
});

test("pages moderation + parcours recours compte présentes", () => {
  for (const p of [
    "app/admin-internal/moderation/page.jsx",
    "app/admin-internal/moderation/comments/page.jsx",
    "app/admin-internal/moderation/reports/page.jsx",
    "app/admin-internal/moderation/illicit/page.jsx",
    "app/admin-internal/moderation/appeals/page.jsx",
    "app/admin-internal/moderation/suspended/page.jsx",
    "app/admin-internal/moderation/events/page.jsx",
    "app/admin/account/recours/page.jsx",
    "app/signaler-contenu-illicite/page.jsx",
    "lib/internalModerationApi.js",
  ]) {
    assert.ok(fs.existsSync(path.join(root, p)), p);
  }
});

test("UI restrictions : modes CLOSED|OFF + recours applyRemediation", () => {
  const events = read("app/admin-internal/moderation/events/page.jsx");
  assert.match(events, /value=\"CLOSED\"/);
  assert.match(events, /value=\"OFF\"/);
  assert.match(events, /\bmode\b/);
  const appeals = read("app/admin-internal/moderation/appeals/page.jsx");
  assert.match(appeals, /applyRemediation/);
  const recours = read("app/admin/account/recours/page.jsx");
  assert.match(recours, /me\/moderation-appeals/);
  assert.match(recours, /me\/moderation-decisions/);
  assert.match(recours, /déclarants externes/);
});

test("formulaire illicite : honeypot + bonne foi + sans compte", () => {
  const src = read("app/signaler-contenu-illicite/page.jsx");
  assert.match(src, /declareGoodFaith|goodFaith/);
  assert.match(src, /honeypot|website/);
  assert.match(src, /submitIllicitContentReport/);
  assert.match(src, /potentiellement illicite/);
  assert.match(src, /politique-de-confidentialite/);
  assert.match(src, /responsable du traitement/);
});

test("lien illicite depuis actions commentaires", () => {
  const src = read(
    "components/minisite/exchanges/ExchangesCommentActions.jsx",
  );
  assert.match(src, /signaler-contenu-illicite/);
  assert.match(src, /exchanges-illicit-report-link/);
});

test("API client ne lit pas AVOTE_EE1_EXCHANGES_ENABLED", () => {
  const src = read("lib/internalModerationApi.js");
  assert.doesNotMatch(src, /AVOTE_EE1_EXCHANGES_ENABLED/);
  assert.match(src, /\/internal\/moderation\/availability/);
});

test("EE.6.2 — statuts de modération en français", () => {
  const comments = read("app/admin-internal/moderation/comments/page.jsx");
  const reports = read("app/admin-internal/moderation/reports/page.jsx");
  assert.match(comments, /commentStatusLabel/);
  assert.match(comments, /moderationAuthorLabel/);
  assert.match(reports, /reportStatusLabel/);
  assert.doesNotMatch(comments, />\{c\.status\}</);
});

test("dashboard distingue compteurs", () => {
  const src = read("app/admin-internal/moderation/page.jsx");
  assert.match(src, /reportedCommentsNeedingReview/);
  assert.match(src, /openOrdinaryReports/);
  assert.match(src, /automaticPurgeEnabled/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nEE.5 frontend — tous les tests OK");
