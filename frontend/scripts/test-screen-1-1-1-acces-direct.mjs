/**
 * SCREEN.1.1.1 — Accès direct à l’écran principal et à la salle publique.
 * Exécution : node frontend/scripts/test-screen-1-1-1-acces-direct.mjs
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

/** @param {string} src @param {string} needle */
function count(src, needle) {
  return src.split(needle).length - 1;
}

const page = read("app/admin/event/[eventId]/page.jsx");
const main = between(page, "function BlocEcranPrincipal(", "function BlocProjectionEcran(");
const advanced = between(page, "function BlocProjectionEcran(", "function PanneauQrParticipant(");
const sidebar = between(page, "function SidebarPartageDroit(", "const REGIE_SIDEBAR_DEFAULT_DESC");
const direct = between(page, "const regieDirectAccessBlock =", "const regieDiffusionBlock =");

test("Écran principal : contenu conservé et bouton renommé", () => {
  assert.doesNotMatch(main, /<details/);
  for (const text of [
    ">Écran principal<",
    "{statutEcranPrincipal}",
    "Piloté automatiquement par la régie.",
    "{affichageStandardLabel}",
    "ouvrirEcran(pathScreenA)",
    "ouvrirEcran(pathScreenAPublic)",
    '{hasRehearsal ? "Ouvrir (TEST)" : "Ouvrir l’écran principal"}',
    "Ouvrir (public)",
    "withRehearsalQuery(pathScreenABase, hasRehearsal ? rehearsalToken : null)",
    "`/screen/${enc}?pm=${encodeURIComponent(projectionMode)}`",
  ]) {
    assert.ok(main.includes(text), `missing ${text}`);
  }
});

test("Projection avancée : écran B, secours et options conservés sans écran principal", () => {
  assert.doesNotMatch(advanced, /pathScreenA|proj-open-screen-a|>Écran principal</);
  for (const text of [
    ">Écran B<",
    "ouvrirEcran(pathScreenB)",
    "ouvrirEcran(pathScreenBPublic)",
    "Affichage indépendant",
    "Commandes de secours — écran principal",
    "Retour au direct",
    "Modes projection",
    "<RegieAutoRotatePanel",
    "onProjectionModeChange?.(m.id)",
  ]) {
    assert.ok(advanced.includes(text), `missing ${text}`);
  }
  assert.match(page, /data-testid="regie-projection-screens-count"/);
});

test("mode de projection partagé entre les deux écrans", () => {
  assert.equal(count(page, "useProjectionMode(eventData?.slug ?? null)"), 1);
  assert.match(direct, /projectionMode=\{projectionMode\}/);
  const block = between(page, "const regieDiffusionBlock =", "const shellFont =");
  assert.match(block, /projectionMode=\{projectionMode\}/);
  assert.match(block, /onProjectionModeChange=\{changeProjectionMode\}/);
  assert.doesNotMatch(advanced, /useState\("standard"\)/);
});

test("desktop : accès direct sous les outils QR, avant Liens et diffusion", () => {
  const real = between(sidebar, 'testId="regie-qr-participant"', "{selfServiceAdvanced}");
  assert.match(real, /\/>\s*\{directAccessBlock\}\s*<PartageLiensDiffusionDetails\s*summaryLabel="Liens et diffusion"/);
  assert.match(sidebar, /\{selfServiceAdvanced\}\s*\{advancedOptions\}\s*\{diffusionBlock\}/);
  const rail = between(page, 'id="regie-overlay-panel"', "</div>");
  assert.match(rail, /directAccessBlock=\{regieDirectAccessBlock\}/);
});

test("MODE TEST : accès direct entre les blocs répétition et public", () => {
  assert.match(
    sidebar,
    /<\/PartageAccessBlockShell>\s*\{directAccessBlock\}\s*<PartageAccessBlockShell\s*tone="public"/,
  );
  assert.equal(count(sidebar, "{directAccessBlock}"), 2);
});

test("mobile : accès direct hors du panneau Partage & accès", () => {
  assert.match(page, /\{!desktop \? regieDirectAccessBlock : null\}\s*\{!desktop && eventData\.slug \? \(\s*<details/);
  const mobile = between(page, "{!desktop && eventData.slug ? (", 'id="regie-overlay-panel"');
  assert.doesNotMatch(mobile, /directAccessBlock=/);
});

test("aucun doublon", () => {
  assert.equal(count(page, "<BlocEcranPrincipal"), 1);
  assert.equal(count(page, "<SelfServiceRoomPreview"), 1);
  assert.equal(count(page, "<BlocProjectionEcran"), 1);
  assert.equal(count(page, "ouvrirEcran(pathScreenA)"), 1);
  assert.equal(count(page, "<ProjEcranConsoleStyles"), 1);
  assert.match(direct, /isSelfServiceRegie \? \(\s*<SelfServiceRoomPreview[\s\S]*<BlocEcranPrincipal/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed.`);
  process.exit(1);
}
console.log("\nAll test-screen-1-1-1-acces-direct tests passed.");
