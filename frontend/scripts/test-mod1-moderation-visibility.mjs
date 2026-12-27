/**
 * MOD.1 — visibilité et accessibilité de la modération publique.
 * Exécution : node frontend/scripts/test-mod1-moderation-visibility.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  contributionListStatusMessage,
  moderationFilterCounts,
  moderateRegieButtonLabel,
  pendingPublicModerationCount,
  pollHasPublicContributionModeration,
  publicModerationIntro,
  seedWordCloudTermsFromPoll,
} from "../lib/contributionModeration.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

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
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("modération publique : nuage et texte libre public seulement", () => {
  assert.equal(pollHasPublicContributionModeration({ type: "WORD_CLOUD" }), true);
  assert.equal(
    pollHasPublicContributionModeration({ type: "OPEN_TEXT", openTextPublic: true }),
    true,
  );
  assert.equal(
    pollHasPublicContributionModeration({ type: "OPEN_TEXT", openTextPublic: false }),
    false,
  );
  assert.equal(pollHasPublicContributionModeration({ type: "SINGLE_CHOICE" }), false);
  assert.equal(
    pendingPublicModerationCount({
      type: "WORD_CLOUD",
      wordCloudResults: { pendingCount: 3 },
    }),
    3,
  );
  assert.equal(
    pendingPublicModerationCount({
      type: "OPEN_TEXT",
      openTextPublic: true,
      openTextResults: { pendingCount: 2 },
    }),
    2,
  );
  assert.equal(
    pendingPublicModerationCount({
      type: "OPEN_TEXT",
      openTextPublic: false,
      openTextResults: { pendingCount: 4 },
    }),
    null,
  );
  assert.equal(moderateRegieButtonLabel(1), "Modérer (1 en attente)");
  assert.equal(moderateRegieButtonLabel(0), "Modérer (0 en attente)");
});

test("compteurs de filtres : termes distincts, pas les occurrences", () => {
  const cloud = moderationFilterCounts(
    { type: "WORD_CLOUD" },
    {
      participantCount: 5,
      distinctCount: 3,
      pendingCount: 1,
      approvedTermCount: 1,
      hiddenCount: 1,
    },
  );
  assert.deepEqual(cloud, { all: 3, pending: 1, approved: 1, hidden: 1 });
  const text = moderationFilterCounts(
    { type: "OPEN_TEXT", openTextPublic: true },
    {
      contributionCount: 4,
      pendingCount: 2,
      approvedCount: 1,
      hiddenCount: 1,
    },
  );
  assert.deepEqual(text, { all: 4, pending: 2, approved: 1, hidden: 1 });
});

test("textes de modération adaptés au type de question", () => {
  assert.match(publicModerationIntro({ type: "WORD_CLOUD" }), /nuage public/);
  assert.match(
    publicModerationIntro({ type: "OPEN_TEXT", openTextPublic: true }),
    /résultats publics/,
  );
});

test("chargement initial : distinguer seed, chargement, filtre et erreur", () => {
  const poll = {
    type: "WORD_CLOUD",
    wordCloudResults: {
      participantCount: 1,
      distinctCount: 1,
      pendingCount: 1,
      approvedTermCount: 0,
      termPage: [
        {
          term: "interactivité",
          displayText: "Interactivité",
          count: 1,
          status: "PENDING",
        },
      ],
    },
  };
  const seeded = seedWordCloudTermsFromPoll(poll, "ALL");
  assert.equal(seeded.length, 1);
  assert.equal(seeded[0].displayText, "Interactivité");
  assert.equal(seedWordCloudTermsFromPoll(poll, "APPROVED").length, 0);
  assert.equal(
    contributionListStatusMessage({
      loadStatus: "loading",
      hasLoadedOnce: false,
      visibleCount: 0,
      recordedCount: 1,
      filter: "ALL",
      wordCloud: true,
    }),
    "Chargement des contributions…",
  );
  assert.equal(
    contributionListStatusMessage({
      loadStatus: "ready",
      hasLoadedOnce: true,
      visibleCount: 0,
      recordedCount: 1,
      filter: "ALL",
      wordCloud: true,
    }),
    "Aucun terme à afficher pour le moment.",
  );
  assert.equal(
    contributionListStatusMessage({
      loadStatus: "ready",
      hasLoadedOnce: true,
      visibleCount: 0,
      recordedCount: 1,
      filter: "PENDING",
      wordCloud: true,
    }),
    "Aucun terme ne correspond au filtre sélectionné.",
  );
  assert.equal(
    contributionListStatusMessage({
      loadStatus: "error",
      hasLoadedOnce: false,
      visibleCount: 0,
      recordedCount: 1,
      filter: "ALL",
      wordCloud: true,
    }),
    "Impossible de récupérer les contributions. Réessayez.",
  );
  assert.equal(
    contributionListStatusMessage({
      loadStatus: "ready",
      hasLoadedOnce: true,
      visibleCount: 0,
      recordedCount: 0,
      filter: "ALL",
      wordCloud: true,
    }),
    "Aucune contribution reçue.",
  );
});

test("sources régie et fenêtre de modération", () => {
  const panel = read("components/results/LotBResults.jsx");
  const helpers = read("lib/contributionModeration.js");
  assert.match(panel, /Modération des contributions/);
  assert.equal(panel.includes("Gestion organisateur"), false);
  assert.match(panel, /Tous/);
  assert.match(panel, /En attente/);
  assert.match(panel, /Approuver/);
  assert.match(panel, /Masquer/);
  assert.match(panel, /Réapprouver/);
  assert.match(panel, /Mettre en avant/);
  assert.match(panel, /contributionListStatusMessage/);
  assert.match(helpers, /Chargement des contributions/);
  assert.match(helpers, /Impossible de récupérer les contributions/);
  assert.match(panel, /Collecte privée/);
  assert.match(panel, /contribution-moderate-btn-/);
  assert.match(panel, /seedWordCloudTermsFromPoll/);
  const panelStart = panel.indexOf("export function OpenContributionRegiePanel");
  assert.ok(panelStart > 0);
  assert.equal(
    panel.slice(panelStart).includes("Des contributions sont enregistrées."),
    false,
  );

  const live = read("app/admin/event/[eventId]/page.jsx");
  assert.match(live, /ContributionModerateButton/);
  assert.match(live, /handleModeratePlaylistPoll/);
  assert.match(live, /focusModeration/);
  assert.match(live, /Afficher les résultats/);

  const ss = read("components/admin/SelfServiceRegieWorkspace.jsx");
  assert.match(ss, /ContributionModerateButton/);
  assert.match(ss, /Résultats \(\{/);
  assert.match(ss, /setResultsFocusModeration\(true\)/);

  const modal = read("components/admin/SelfServiceResultsModal.jsx");
  assert.match(modal, /initialFilter/);
  assert.match(modal, /focusModeration/);
  assert.match(modal, /maxWidth/);
  assert.match(modal, /46rem/);
});

if (failed) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nMOD.1 — tests ciblés OK");
