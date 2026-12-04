/**
 * Lot 2b — contraste thème sombre salle /join (catalogue SS + palette).
 * Exécution : node frontend/scripts/test-live-dark-theme-contrast.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createJoinRoomPalette,
  resolveJoinRoomIsDark,
} from "../lib/joinRoomVisual.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const catalog = readFileSync(
  join(root, "components/SelfServiceJoinCatalog.jsx"),
  "utf8",
);
const joinHub = readFileSync(
  join(root, "components/JoinLiveHub.jsx"),
  "utf8",
);
const poll = readFileSync(join(root, "components/PollExperience.jsx"), "utf8");
const visual = readFileSync(join(root, "lib/joinRoomVisual.js"), "utf8");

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

test("resolveJoinRoomIsDark : dark / light / auto", () => {
  assert.equal(resolveJoinRoomIsDark("dark", false), true);
  assert.equal(resolveJoinRoomIsDark("dark", true), true);
  assert.equal(resolveJoinRoomIsDark("light", true), false);
  assert.equal(resolveJoinRoomIsDark("auto", true), true);
  assert.equal(resolveJoinRoomIsDark("auto", false), false);
});

test("palette sombre : titres clairs + cartes opaques", () => {
  const dark = createJoinRoomPalette(true, "#2563eb");
  const light = createJoinRoomPalette(false, "#2563eb");
  assert.equal(dark.fg, "#f8fafc");
  assert.notEqual(dark.fg, "#0f172a");
  assert.match(dark.cardBg, /0\.7/);
  assert.equal(light.fg, "#0f172a");
  assert.match(light.cardBg, /255/);
});

test("palette sombre : liens dérivés de la couleur principale (pas de bleu figé)", () => {
  const accent = "#168B78";
  const dark = createJoinRoomPalette(true, accent);
  const light = createJoinRoomPalette(false, accent);
  assert.match(String(dark.link), /168B78|#168B78|color-mix/i);
  assert.doesNotMatch(String(dark.link), /#93c5fd/i);
  assert.equal(light.link, accent);
  assert.equal(dark.accent, accent);
});

test("SelfServiceJoinCatalog accepte isDark/palette (plus de #0f172a figé seul)", () => {
  assert.match(catalog, /isDark/);
  assert.match(catalog, /palette/);
  assert.match(catalog, /data-theme=\{isDark \? "dark" : "light"\}/);
  assert.match(catalog, /data-testid="self-service-event-title"/);
  assert.match(catalog, /data-testid="self-service-consultation-paused"/);
  // Le fallback clair peut encore mentionner #0f172a, mais le rendu sombre utilise fg.
  assert.match(catalog, /color: fg/);
  assert.match(catalog, /background: cardBg/);
  assert.doesNotMatch(
    catalog,
    /color: "#0f172a"[\s\S]*Consultation en pause/,
  );
});

test("JoinLiveHub transmet isDark + palette au catalogue", () => {
  assert.match(joinHub, /<SelfServiceJoinCatalog/);
  assert.match(joinHub, /isDark=\{isDark\}/);
  assert.match(joinHub, /palette=\{palette\}/);
});

test("PollExperience pause utilise palette.cardBg / fg", () => {
  assert.match(poll, /data-testid="poll-consultation-paused"/);
  assert.match(poll, /background: palette\.cardBg/);
  assert.match(poll, /Consultation en pause/);
});

test("LiveAdminShell / save isolation non touchés", () => {
  const shell = readFileSync(
    join(root, "components/admin/LiveAdminShell.jsx"),
    "utf8",
  );
  assert.match(shell, /live-admin-shell/);
  const save = readFileSync(
    join(root, "lib/customizationSavePayload.js"),
    "utf8",
  );
  assert.match(save, /buildCustomizationSavePayload/);
  assert.doesNotMatch(visual, /LiveAdminShell/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests contraste thème sombre OK");
