/**
 * V1I.C.6 — finitions ergonomiques et réactivité du Quiz avancé Libre-service.
 * node frontend/scripts/test-v1i-c6-quiz-finitions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  advancedQuizCatalogCardPresentation,
  advancedQuizRegieStatusLabel,
  applySelfServiceRegiePatch,
  formatAdvancedQuizProgressLabel,
} from "../lib/advancedQuiz.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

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

test("exécuté — cartes catalogue selon l’état participant", () => {
  const available = advancedQuizCatalogCardPresentation({
    title: "Culture",
    questionCount: 5,
    playModeLabel: "Compétition",
    canStart: true,
  });
  assert.equal(available.kicker, "Quiz disponible");
  assert.equal(available.secondary, "5 questions · Compétition");
  assert.equal(available.action, "Commencer le quiz");

  const done = advancedQuizCatalogCardPresentation({
    title: "Culture",
    canConsultResult: true,
    lastScore: 126,
    maxPoints: 150,
  });
  assert.equal(done.secondary, "Quiz terminé · Score : 126/150");
  assert.equal(done.action, "Consulter mon résultat");

  const hiddenScore = advancedQuizCatalogCardPresentation({
    title: "Culture",
    canConsultResult: true,
    lastScore: null,
  });
  assert.equal(hiddenScore.secondary, "Quiz terminé");

  const paused = advancedQuizCatalogCardPresentation({
    title: "Culture",
    catalogStatus: "PAUSED",
  });
  assert.equal(paused.secondary, "Participations temporairement suspendues");
  assert.equal(paused.action, null);

  const closed = advancedQuizCatalogCardPresentation({
    title: "Culture",
    catalogStatus: "FINISHED",
  });
  assert.equal(closed.secondary, "Participations terminées");
});

test("exécuté — statut régie unique et patch immédiat", () => {
  assert.equal(advancedQuizRegieStatusLabel({ status: "DRAFT", ready: false }), "Incomplet");
  assert.equal(advancedQuizRegieStatusLabel({ status: "DRAFT", ready: true }), "Prêt");
  assert.equal(
    advancedQuizRegieStatusLabel({ status: "RUNNING", participationOpen: true }),
    "Ouvert",
  );
  assert.equal(
    advancedQuizRegieStatusLabel({
      status: "RUNNING",
      participationOpen: false,
      participationClosedAt: "2026-12-25T10:00:00.000Z",
    }),
    "En pause",
  );
  assert.equal(
    advancedQuizRegieStatusLabel({
      status: "RUNNING",
      participationOpen: false,
      finalizeDeadlineAt: "2099-01-01T00:00:00.000Z",
    }),
    "Clôture en cours",
  );
  assert.equal(advancedQuizRegieStatusLabel({ status: "FINISHED" }), "Terminé");
  assert.equal(formatAdvancedQuizProgressLabel(1, 5), "Question 1 sur 5");

  const patched = applySelfServiceRegiePatch(
    {
      selfServiceOpen: false,
      advancedQuizzes: [{ id: "q1", participationOpen: false, selfServiceVisible: true }],
      polls: [
        { id: "p1", status: "CLOSED" },
        { id: "p2", status: "ARCHIVED" },
      ],
    },
    {
      selfServiceOpen: true,
      quiz: { id: "q1", participationOpen: true },
      openPollIds: ["p1"],
    },
  );
  assert.equal(patched.selfServiceOpen, true);
  assert.equal(patched.advancedQuizzes[0].participationOpen, true);
  assert.equal(patched.polls[0].status, "ACTIVE");
  assert.equal(patched.polls[1].status, "ARCHIVED");
});

test("source — sélection, validation, régie, confirmation, réactivité", () => {
  const play = read("components/AdvancedQuizParticipantPlay.jsx");
  const catalog = read("components/SelfServiceJoinCatalog.jsx");
  const regie = read("components/admin/SelfServiceRegieWorkspace.jsx");
  const page = read("app/admin/event/[eventId]/page.jsx");
  const poll = read("components/PollExperience.jsx");
  assert.match(play, /Valider ma réponse/);
  assert.match(play, /Enregistrement…/);
  assert.match(play, /Plusieurs réponses possibles/);
  assert.match(play, /disabled=\{busy \|\| selected.length < 1\}/);
  assert.match(play, /submitLockRef/);
  assert.match(play, /aria-checked/);
  assert.match(play, /Question suivante/);
  assert.match(catalog, /advancedQuizCatalogCardPresentation/);
  assert.doesNotMatch(catalog, /advancedQuizAttemptsLabel/);
  assert.match(regie, /Annuler/);
  assert.match(regie, /Terminer le quiz/);
  assert.match(regie, /15 minutes/);
  assert.match(regie, /onChanged\(patch \|\| null\)/);
  assert.doesNotMatch(regie, /await onChanged/);
  assert.match(page, /applySelfServiceRegiePatch/);
  assert.match(page, /liveScope: true/);
  assert.match(poll, /Choisis une réponse, puis valide/);
  assert.match(poll, /Coche une ou plusieurs réponses, puis valide/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — V1I.C.6 finitions Quiz avancé Libre-service");
