/**
 * Lot V1F.4.1 — les confirmations de changement de mode disparaissent après 3 s.
 * Exécution : node frontend/scripts/test-regie-mode-toast-v1f41.mjs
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

const modeSwitchIdx = page.indexOf("const setConsultationModeUi = useCallback");
assert.ok(modeSwitchIdx > 0, "setConsultationModeUi présent");
const modeSwitchEnd = page.indexOf("const regiePollsBloc", modeSwitchIdx);
const modeSwitch = page.slice(modeSwitchIdx, modeSwitchEnd);

test("confirmations de mode conservées via le toast existant", () => {
  assert.match(modeSwitch, /Mode Libre-service activé/);
  assert.match(modeSwitch, /Mode Live animé activé/);
  assert.match(modeSwitch, /setToastNotif\(modeToast\)/);
  assert.match(page, /\{toastNotif \? \(/);
  assert.match(page, /role="status"/);
  assert.match(page, /position: "fixed"/);
  assert.match(page, /top: "0\.75rem"/);
  assert.match(page, /zIndex: 10000/);
});

test("persistance corrigée : disparition automatique après 3 secondes", () => {
  assert.match(modeSwitch, /modeToastTimerRef/);
  assert.match(modeSwitch, /window\.setTimeout\(/);
  assert.match(modeSwitch, /, 3000\)/);
  assert.match(
    modeSwitch,
    /setToastNotif\(\(current\) => \(current === modeToast \? null : current\)\)/,
  );
});

test("changements successifs : remplacer la notification et réinitialiser la durée", () => {
  assert.match(modeSwitch, /window\.clearTimeout\(modeToastTimerRef\.current\)/);
  const clearIdx = modeSwitch.indexOf("window.clearTimeout(modeToastTimerRef.current)");
  const setIdx = modeSwitch.indexOf("setToastNotif(modeToast)");
  const timerIdx = modeSwitch.indexOf("window.setTimeout(");
  assert.ok(clearIdx > 0 && setIdx > clearIdx, "timer précédent annulé avant le nouvel affichage");
  assert.ok(timerIdx > setIdx, "nouveau délai 3 s armé après remplacement");
});

test("erreurs de changement de mode inchangées", () => {
  assert.match(modeSwitch, /setError\(e\?\.message \|\| "Changement de mode impossible\."\)/);
  assert.match(modeSwitch, /if \(!res\.ok\)/);
  assert.match(modeSwitch, /throw new Error\(body\.error \|\| `Erreur \$\{res\.status\}`\)/);
});

test("autres toasts de la régie inchangés", () => {
  assert.match(page, /setToastNotif\("Question ajoutée"\);\s*window\.setTimeout\(\(\) => setToastNotif\(null\), 3200\);/);
  assert.match(
    page,
    /setToastNotif\("Question modifiée"\);\s*window\.setTimeout\(\(\) => setToastNotif\(null\), 2800\);/,
  );
  assert.match(
    page,
    /setToastNotif\(successMessage\);\s*window\.setTimeout\(\(\) => setToastNotif\(null\), 2200\);/,
  );
  assert.equal((page.match(/window\.setTimeout\(\(\) => setToastNotif\(null\)/g) || []).length >= 16, true);
});

test("sélecteur de mode et mécanisme de bascule non modifiés", () => {
  assert.match(page, /void setConsultationModeUi\(mode\)/);
  assert.match(page, /method: "PATCH"/);
  assert.match(page, /consultation-mode/);
  assert.match(selector, /Mode de l’événement/);
  assert.match(selector, /Live animé/);
  assert.match(selector, /Libre-service/);
  assert.doesNotMatch(selector, /Mode Libre-service activé/);
  assert.doesNotMatch(selector, /Mode Live animé activé/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll regie-mode-toast V1F.4.1 FE tests passed.");
