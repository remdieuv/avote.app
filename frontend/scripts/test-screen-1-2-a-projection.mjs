/**
 * SCREEN.1.2.A — Corrections fonctionnelles de la projection.
 * Exécution : node frontend/scripts/test-screen-1-2-a-projection.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getPublicOpenTextView,
  getPublicRatingView,
  getPublicWordCloudTerms,
  getScreenClosedAwaitingResultsLabelForPoll,
  getScreenParticipationCountLabel,
  groupOverlayResultsOptions,
} from "../lib/diffusionUx.js";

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

test("collecte privée : aucun chiffre, message dédié, aucun texte public", () => {
  const poll = {
    type: "OPEN_TEXT",
    openTextPublic: false,
    votersCount: 7,
    openTextResults: {
      publicEnabled: false,
      contributionCount: null,
      featuredText: null,
      items: [{ id: "x", text: "secret" }],
    },
  };
  assert.equal(getScreenParticipationCountLabel(poll), "Contributions privées");
  assert.match(
    getScreenClosedAwaitingResultsLabelForPoll({
      pollType: "OPEN_TEXT",
      openTextPublic: false,
    }),
    /privées/,
  );
  const view = getPublicOpenTextView(poll);
  assert.equal(view.isPrivate, true);
  assert.deepEqual(view.items, []);
  assert.equal(view.featuredText, null);
});

test("collecte publique et nuage : seules les contributions publiées sont comptées", () => {
  assert.equal(
    getScreenParticipationCountLabel({ type: "OPEN_TEXT", openTextPublic: true, votersCount: 0 }),
    "Contributions en cours",
  );
  assert.equal(
    getScreenParticipationCountLabel({ type: "OPEN_TEXT", openTextPublic: true, votersCount: 3 }),
    "3 contributions publiées",
  );
  assert.equal(
    getScreenParticipationCountLabel({ type: "WORD_CLOUD", votersCount: 1 }),
    "1 proposition publiée",
  );
  assert.equal(
    getScreenParticipationCountLabel({
      type: "SINGLE_CHOICE",
      votersCount: 2,
      options: [],
    }),
    "2 votes reçus",
  );
  const view = getPublicOpenTextView({
    type: "OPEN_TEXT",
    openTextPublic: true,
    openTextResults: {
      publicEnabled: true,
      contributionCount: 2,
      featuredText: "Bravo",
      items: [
        { id: "a", text: "Bravo" },
        { id: "b", text: "Merci" },
      ],
    },
  });
  assert.equal(view.isPrivate, false);
  assert.equal(view.count, 2);
  assert.equal(view.items.length, 2);
});

test("nuage : termes publiés triés, termes non approuvés exclus", () => {
  const terms = getPublicWordCloudTerms({
    wordCloudResults: {
      terms: [
        { term: "b", displayText: "B", count: 1, status: "APPROVED" },
        { term: "a", displayText: "A", count: 4, status: "APPROVED" },
        { term: "c", displayText: "C", count: 9, status: "PENDING" },
      ],
    },
  });
  assert.deepEqual(
    terms.map((t) => t.displayText),
    ["A", "B"],
  );
});

test("notation : distribution complète, moyenne et libellés", () => {
  const view = getPublicRatingView({
    type: "RATING",
    ratingMinLabel: "Faible",
    ratingMaxLabel: "Fort",
    options: [
      { id: "1", label: "1", order: 0 },
      { id: "2", label: "2", order: 1 },
      { id: "3", label: "3", order: 2 },
    ],
    ratingResults: {
      responseCount: 4,
      mean: 2.25,
      median: 2,
      distribution: [
        { value: "1", count: 1 },
        { value: "3", count: 3 },
      ],
    },
  });
  assert.equal(view.responseCount, 4);
  assert.equal(view.mean, 2.25);
  assert.equal(view.minLabel, "Faible");
  assert.deepEqual(
    view.rows.map((r) => r.count),
    [1, 0, 3],
  );
  assert.equal(view.rows[2].percent, 75);
});

test("OBS : tri par votes et regroupement sans perte au-delà de 8 réponses", () => {
  const options = Array.from({ length: 11 }, (_, i) => ({
    id: `o${i}`,
    label: `R${i}`,
    order: i,
    voteCount: i,
  }));
  const grouped = groupOverlayResultsOptions(options, 8);
  assert.equal(grouped.visible.length, 7);
  assert.equal(grouped.visible[0].id, "o10");
  assert.equal(grouped.others.count, 4);
  const visibleVotes = grouped.visible.reduce((s, o) => s + o.voteCount, 0);
  assert.equal(visibleVotes + grouped.others.votes, grouped.totalVotes);
  assert.equal(grouped.totalVotes, 55);
  const small = groupOverlayResultsOptions(options.slice(0, 8), 8);
  assert.equal(small.visible.length, 8);
  assert.equal(small.others, null);
  assert.equal(small.visible[0].id, "o7");
});

test("écrans : résultats spéciaux sur le fond de projection, concours avec répétition", () => {
  const results = read("components/ScreenResults.jsx");
  assert.doesNotMatch(results, /padding: "2rem", color: "#f8fafc"/);
  assert.doesNotMatch(results, /LotAResults|LotBResults/);
  for (const marker of [
    "<ScreenResultsContributions",
    "<ScreenResultsLotA",
    "Les contributions de cette question sont privées.",
    "participantFetchInit(reh",
    "resolveRehearsalTokenForSlug(poll.eventSlug",
  ]) {
    assert.ok(results.includes(marker), `missing ${marker}`);
  }
  assert.match(results, /shell, textAlign: "left", overflow: "hidden"/);
  assert.match(read("components/ScreenProjection.jsx"), /<ModeBanner mode="test" variant="screen" \/>/);
});

test("question : compteur contributions et échelle de notation", () => {
  const question = read("components/ScreenQuestion.jsx");
  assert.match(question, /getScreenParticipationCountLabel\(poll\)/);
  assert.match(question, /getScreenClosedAwaitingResultsLabelForPoll/);
  assert.match(question, /screen-question-rating/);
  assert.doesNotMatch(question, /countScreenVotesReceived/);
});

test("OBS : rendus dédiés et regroupement", () => {
  const overlay = read("components/OverlayProjection.jsx");
  assert.match(overlay, /groupOverlayResultsOptions\(poll\?\.options, v\.maxResults\)/);
  assert.match(overlay, /overlay-results-others/);
  assert.match(overlay, /Autres réponses/);
  assert.match(overlay, /<OverlaySpecialResults/);
  assert.match(overlay, /<OverlayQuestionSpecial/);
  assert.match(overlay, /Contributions privées — consultables uniquement par l’organisateur\./);
  assert.doesNotMatch(overlay, /autre\{hiddenResultCount/);
});

test("écran B indépendant : Résultats global ignoré seulement pour B indépendant", () => {
  const screen = read("components/ScreenProjection.jsx");
  assert.match(screen, /normalizedScreenId === "b" && screenBIndependent/);
  assert.match(screen, /liveScene: liveScenePourUx/);
  assert.match(screen, /shouldRenderScreenFinished\(\{\s*liveScene,/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed.`);
  process.exit(1);
}
console.log("\nAll test-screen-1-2-a-projection tests passed.");
