/**
 * SCREEN.1.2.B + UI.1 — Lisibilité des projections et distinction TEST / RÉEL.
 * Exécution : node frontend/scripts/test-screen-1-2-b-ui-1.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getEventModeBannerLabel,
  resolveIsTestMode,
} from "../lib/eventParticipationMode.js";
import {
  getScreenOptionsLayout,
  getScreenRatingColumns,
  getScreenResultsLayout,
  getScreenTitleEm,
  limitScreenContributions,
  longestLabelLength,
} from "../lib/screenLayout.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
let failed = 0;

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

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

test("mode : libellés des bandeaux et lecture poll / meta", () => {
  assert.equal(getEventModeBannerLabel("test"), "MODE TEST — RÉPÉTITION");
  assert.equal(getEventModeBannerLabel("real"), "MODE RÉEL");
  assert.equal(resolveIsTestMode(false, null), true);
  assert.equal(resolveIsTestMode(undefined, false), true);
  assert.equal(resolveIsTestMode(false, true), false);
  assert.equal(resolveIsTestMode(true, false), false);
  assert.equal(resolveIsTestMode(undefined, null), false);
});

test("tailles : le titre réduit quand la question s’allonge", () => {
  const sizes = [20, 80, 150, 400].map((n) => getScreenTitleEm("x".repeat(n)));
  assert.deepEqual(sizes, [...sizes].sort((a, b) => b - a));
});

test("propositions : colonnes selon le nombre et la longueur", () => {
  assert.equal(getScreenOptionsLayout({ count: 2, longest: 10 }).columns, 2);
  assert.equal(getScreenOptionsLayout({ count: 2, longest: 90 }).columns, 1);
  assert.equal(getScreenOptionsLayout({ count: 3, longest: 10 }).columns, 3);
  assert.equal(getScreenOptionsLayout({ count: 4, longest: 10 }).columns, 2);
  assert.equal(getScreenOptionsLayout({ count: 12, longest: 60 }).columns, 2);
  assert.equal(getScreenOptionsLayout({ count: 32, longest: 12 }).columns, 4);
  assert.equal(longestLabelLength([{ label: "ab" }, { label: " abcd " }]), 4);
});

test("résultats : deux colonnes à partir de 7 lignes courtes", () => {
  assert.deepEqual(
    [6, 9].map((count) => getScreenResultsLayout({ count, longest: 20 }).columns),
    [1, 2],
  );
  assert.equal(getScreenResultsLayout({ count: 9, longest: 20 }).rows, 5);
  assert.equal(getScreenResultsLayout({ count: 9, longest: 120 }).columns, 1);
  assert.equal(getScreenRatingColumns(10), 10);
  assert.equal(getScreenRatingColumns(21), 11);
});

test("texte libre : surplus compté, jamais perdu", () => {
  const items = Array.from({ length: 30 }, (_, i) => ({ id: i, text: "court" }));
  const byCount = limitScreenContributions(items);
  assert.equal(byCount.shown.length, 12);
  assert.equal(byCount.shown.length + byCount.hidden, 30);
  const long = limitScreenContributions([{ text: "a".repeat(3000) }, { text: "b" }]);
  assert.equal(long.shown.length, 1);
  assert.equal(long.hidden, 1);
});

test("projection et OBS : bandeau central, plus de pastilles flottantes", () => {
  const screen = read("components/ScreenProjection.jsx");
  assert.match(screen, /resolveIsTestMode\(\s*poll\?\.eventIsLiveConsumed,\s*eventLiveConsumed,?\s*\)/);
  assert.match(screen, /<ModeBanner mode="test" variant="screen" \/>/);
  assert.doesNotMatch(screen, /mode="real"/);
  assert.match(read("components/OverlayProjection.jsx"), /variant="overlay"/);
  for (const file of [
    "components/ScreenQuestion.jsx",
    "components/ScreenResults.jsx",
    "components/OverlayProjection.jsx",
    "components/JoinLiveHub.jsx",
    "components/PollExperience.jsx",
  ]) {
    assert.doesNotMatch(read(file), />\s*MODE TEST\s*</, file);
  }
});

test("salle et régie : bandeau dans le flux", () => {
  assert.match(read("components/JoinLiveHub.jsx"), /<ModeBanner mode="test" variant="participant" \/>/);
  assert.match(read("components/PollExperience.jsx"), /<ModeBanner mode="test" variant="participant" \/>/);
  const regie = read("app/admin/event/[eventId]/page.jsx");
  assert.match(regie, /<ModeBanner mode=\{participationMode\} variant="regie" \/>/);
  assert.match(regie, /getEventParticipationMode\(eventData\)/);
  assert.doesNotMatch(read("components/ModeBanner.jsx"), /2147483647/);
});

test("classement : une seule consigne en salle, au tutoiement", () => {
  const poll = read("components/PollExperience.jsx");
  assert.match(poll, /instruction=\{isArticleVariant \? RANKING_INSTRUCTION : null\}/);
  assert.doesNotMatch(poll, /Réorganise les propositions/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed.`);
  process.exit(1);
}
console.log("\nAll test-screen-1-2-b-ui-1 tests passed.");
