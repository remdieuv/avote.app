/**
 * SCREEN.1.1 — Outils de diffusion regroupés dans la colonne droite de la régie.
 * Exécution : node frontend/scripts/test-screen-1-1-regie-diffusion.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
let failed = 0;

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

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

/** @param {string} src @param {string} from @param {string} to */
function between(src, from, to) {
  const start = src.indexOf(from);
  assert.ok(start >= 0, `missing ${from}`);
  const end = src.indexOf(to, start + from.length);
  assert.ok(end > start, `missing ${to}`);
  return src.slice(start, end);
}

const page = read("app/admin/event/[eventId]/page.jsx");
const selfService = read("components/admin/SelfServiceRegieWorkspace.jsx");
const sidebar = between(page, "function SidebarPartageDroit(", "const REGIE_SIDEBAR_DEFAULT_DESC");
const block = between(page, "const regieDiffusionBlock =", "const shellFont =");
const center = between(page, 'data-testid="regie-center-mode-and-bar"', "{!desktop && eventData.slug ? (");

test("colonne droite : bloc de diffusion sous Options avancées de la régie", () => {
  assert.match(sidebar, /\{advancedOptions\}\s*\{diffusionBlock\}/);
  const desktopRail = between(page, 'id="regie-overlay-panel"', "</div>");
  assert.match(desktopRail, /diffusionBlock=\{regieDiffusionBlock\}/);
});

test("mobile : même bloc, directement accessible sous Partage & accès", () => {
  const mobile = between(page, "{!desktop && eventData.slug ? (", 'id="regie-overlay-panel"');
  assert.match(mobile, /<SidebarPartageDroit/);
  assert.doesNotMatch(mobile, /diffusionBlock=/);
  assert.match(mobile, /<\/details>\s*\) : null\}\s*\{!desktop \? regieDiffusionBlock : null\}/);
  assert.equal((page.match(/regieDiffusionBlock/g) || []).length, 5);
});

test("aucune duplication dans la colonne centrale", () => {
  assert.doesNotMatch(center, /REGIE_ZONE_PROJECTION_AVANCEE|<BlocProjectionEcran|<SelfServiceRoomPreview/);
  assert.equal((page.match(/<BlocProjectionEcran/g) || []).length, 1);
  assert.equal((page.match(/<SelfServiceRoomPreview/g) || []).length, 1);
});

test("Live animé : Projection avancée dépliable, compteur et commandes conservés", () => {
  assert.match(block, /isSelfServiceRegie \? \(\s*<SelfServiceRoomPreview/);
  assert.match(block, /<details[\s\S]*data-testid="regie-projection-avancee"/);
  assert.match(block, /REGIE_ZONE_PROJECTION_AVANCEE/);
  assert.match(block, /data-testid="regie-projection-screens-count"/);
  assert.match(block, /\{projectionAdvancedScreensLabel\}/);
  for (const prop of [
    "postAction={postAction}",
    "sendScreenAction={sendScreenAction}",
    "screenMainConnected={screenMainConnected}",
    "screenBConnected={screenBConnected}",
    "screenBDisplayState={screenBDisplayState}",
    "screenBIndependent={screenBIndependent}",
    "onScreenBIndependentChange={handleScreenBIndependentChange}",
    "displayState={projectionDisplayStateUi}",
    "desktop={desktop}",
  ]) {
    assert.ok(block.includes(prop), `missing ${prop}`);
  }
  assert.match(page, /proj-ecran-console--rail/);
  assert.match(page, /\.proj-ecran-console:not\(\.proj-ecran-console--rail\) \.proj-ecran-console-grid/);
});

test("Libre-service : aperçu de la salle sorti de l’espace central", () => {
  const workspace = between(
    selfService,
    "export function SelfServiceRegieWorkspace(",
    "export function SelfServiceRoomPreview(",
  );
  const preview = between(
    selfService,
    "export function SelfServiceRoomPreview(",
    "function SelfServiceQuizRegieCard(",
  );
  assert.doesNotMatch(workspace, /Aperçu de la salle publique|self-service-open-/);
  assert.match(preview, /Aperçu de la salle publique/);
  assert.match(preview, /Voyez exactement ce que voient les participants\./);
  assert.match(preview, /Ouvrir la salle ↗/);
  assert.match(preview, /`\/join\/\$\{encodeURIComponent\(slug\)\}`/);
  assert.match(preview, /withRehearsalQuery\(joinPublicHref, rehearsalToken\)/);
  assert.equal((preview.match(/target="_blank"/g) || []).length, 2);
  assert.equal((preview.match(/rel="noopener noreferrer"/g) || []).length, 2);
  assert.match(block, /compact=\{desktop\}/);
  assert.match(block, /!eventData \? null : isSelfServiceRegie \?/);
  assert.match(block, /!eventData\.slug \? null : \(\s*<details/);
  assert.match(page, /desktop && !eventData\.slug && regieDiffusionBlock/);
});

test("largeur des colonnes inchangée", () => {
  assert.match(page, /minmax\(220px, 270px\) minmax\(360px, 1fr\) minmax\(220px, 264px\)/);
  assert.match(page, /2\.75rem minmax\(360px, 1fr\) minmax\(220px, 264px\)/);
  assert.match(sidebar, /maxWidth: noSticky \? "none" : "264px"/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed.`);
  process.exit(1);
}
console.log("\nAll test-screen-1-1-regie-diffusion tests passed.");
