/**
 * Lot V1F.4 — sélecteur de mode hors bandeau, bloc centré.
 * Exécution : node frontend/scripts/test-regie-mode-selector-v1f4.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

const page = readFileSync(
  join(root, "app/admin/event/[eventId]/page.jsx"),
  "utf8",
);
const selector = readFileSync(
  join(root, "components/admin/RegieModeSelector.jsx"),
  "utf8",
);
const topBar = readFileSync(
  join(root, "components/admin/RegieTopBar.jsx"),
  "utf8",
);

test("sélecteur hors bandeau, au-dessus, dans la zone centrale", () => {
  assert.match(page, /import \{ RegieModeSelector \}/);
  assert.equal((page.match(/<RegieModeSelector/g) || []).length, 1);
  assert.equal((page.match(/<RegieTopBar/g) || []).length, 1);
  const wrapIdx = page.indexOf('data-testid="regie-center-mode-and-bar"');
  const modeIdx = page.indexOf("<RegieModeSelector");
  const topIdx = page.indexOf("<RegieTopBar");
  assert.ok(wrapIdx > 0, "groupe central présent");
  assert.ok(modeIdx > wrapIdx, "sélecteur dans le groupe central");
  assert.ok(topIdx > modeIdx, "bandeau après le sélecteur");
  assert.doesNotMatch(topBar, /RegieModeSelector/);
  assert.doesNotMatch(page, /onSelectMode=/);
  assert.doesNotMatch(page, /modeDisabled=/);
});

test("sélecteur : présentation demandée, hors header principal", () => {
  assert.match(selector, /Mode de l’événement/);
  assert.match(selector, /Live animé/);
  assert.match(selector, /Libre-service/);
  assert.match(selector, /LiveMicroIcon/);
  assert.match(selector, /GridIcon/);
  assert.match(selector, /#7c3aed/);
  assert.match(selector, /regie-mode-check/);
  assert.match(
    selector,
    /Le régisseur pilote les questions et les votes en direct\./,
  );
  assert.match(
    selector,
    /Les participants choisissent et votent librement, sans régisseur connecté\./,
  );
  assert.match(selector, /justifyContent: "center"/);
  assert.match(selector, /maxWidth: "32rem"/);
  assert.match(selector, /minmax\(0, 1fr\) minmax\(0, 1fr\)/);
  assert.match(selector, /visibility: active \? "visible" : "hidden"/);
  assert.doesNotMatch(selector, /textOverflow/);
  assert.doesNotMatch(selector, /📡/);
});

test("mécanisme de changement de mode conservé", () => {
  assert.match(page, /disabled=\{busy \|\| eventLocked \|\| eventFinished\}/);
  assert.match(page, /void setConsultationModeUi\(mode\)/);
  assert.match(selector, /disabled=\{disabled \|\| !isSs\}/);
  assert.match(selector, /disabled=\{disabled \|\| isSs\}/);
  assert.match(selector, /onSelect\?\.\("live"\)/);
  assert.match(selector, /onSelect\?\.\("self_service"\)/);
  assert.match(selector, /aria-pressed=\{active\}/);
  assert.match(selector, /disabled=\{disabled && !active\}/);
});

test("bandeau : contenu conservé hors sélecteur", () => {
  assert.match(topBar, /aria-label="Régie"/);
  assert.match(topBar, /regie-top-bar-actions/);
  assert.match(topBar, /regie-top-bar-status/);
  assert.match(topBar, /modeStatus/);
  assert.match(page, /MODE TEST|modeBadge/);
  assert.match(page, /REGIE_START_REAL_FREE_CTA_LABEL/);
  assert.match(page, /participantsCounterLabel/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll regie-mode-selector V1F.4 FE tests passed.");
