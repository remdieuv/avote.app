/**
 * Lot 3 bis — corrections post-prod (Journal nav, Confidentialité public, QR export).
 * Exécution : node frontend/scripts/test-landing-admin-lot3-bis-corrections.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  normalizeQrSvgMarkup,
  QR_PRINT_PNG_SIZE,
} from "../lib/qrDownload.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const page = readFileSync(
  join(root, "app/admin/events/[eventId]/customization/page.jsx"),
  "utf8",
);
const journal = readFileSync(
  join(root, "components/admin/LandingJournalWorkspace.jsx"),
  "utf8",
);
const invites = readFileSync(
  join(root, "components/admin/EventInvitesPanel.jsx"),
  "utf8",
);
const share = readFileSync(
  join(root, "components/admin/LandingShareQrPanel.jsx"),
  "utf8",
);
const qrLib = readFileSync(join(root, "lib/qrDownload.js"), "utf8");
const sections = readFileSync(
  join(root, "lib/landingAdminSections.js"),
  "utf8",
);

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

test("Journal : ordre compteurs = Articles → Actualités → Moments", () => {
  const block = journal.slice(
    journal.indexOf("const counters = useMemo"),
    journal.indexOf("],", journal.indexOf("const counters = useMemo")) + 2,
  );
  const articlesIdx = block.indexOf('id: "articles"');
  const actualitesIdx = block.indexOf('id: "actualites"');
  const momentsIdx = block.indexOf('id: "moments"');
  assert.ok(articlesIdx > 0 && actualitesIdx > articlesIdx && momentsIdx > actualitesIdx);
  assert.match(sections, /id: "articles".*id: "actualites".*id: "moments"/s);
  assert.match(journal, /ljw-counter--active/);
  assert.match(journal, /aria-pressed=\{active\}/);
  assert.match(journal, /onClick=\{\(\) => selectTab\(c\.id\)\}/);
});

test("Confidentialité public : bouton Configuration générale + barre masquée", () => {
  assert.match(invites, /landing-confidentialite-open-general/);
  assert.match(invites, /Configuration générale/);
  assert.match(invites, /onOpenGeneral/);
  assert.match(page, /onOpenGeneral=\{\(\) => setLandingSection\("general"\)\}/);
  assert.match(
    page,
    /landingSection === "confidentialite"[\s\S]*visibility[\s\S]*=== "public"/,
  );
});

test("Partage : barre d’enregistrement masquée", () => {
  assert.match(page, /landingSection === "partage"/);
  const saveCond = page.slice(
    page.indexOf("!loading &&"),
    page.indexOf("landing-admin-save-bar"),
  );
  assert.match(saveCond, /partage/);
  assert.match(saveCond, /participer/);
});

test("QR download : xmlns + erreurs + qualité impression", () => {
  assert.match(qrLib, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(qrLib, /normalizeQrSvgMarkup/);
  assert.match(qrLib, /QR_PRINT_PNG_SIZE/);
  assert.equal(QR_PRINT_PNG_SIZE, 2048);
  assert.match(share, /exportError/);
  assert.match(share, /QR_PRINT_PNG_SIZE/);
  assert.match(share, /role="alert"/);

  const raw = '<svg width="29" height="29" viewBox="0 0 29 29"><path d="M0 0h1v1H0z"/></svg>';
  const normalized = normalizeQrSvgMarkup(raw);
  assert.match(normalized, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(normalized, /fill="#ffffff"/);

  const already = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"></svg>';
  const again = normalizeQrSvgMarkup(already);
  assert.equal(
    (again.match(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g) || []).length,
    1,
  );
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests landing-admin-lot3-bis-corrections OK");
