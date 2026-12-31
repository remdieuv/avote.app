/**
 * GQ.3.1 — page Gestion des questions et navigation.
 *
 * Distingue :
 * - tests exécutés : catalogue, liens, compteurs, recherche, types, états ;
 * - vérifications source : shell, page, accès, absence de mutation / pilotage.
 *
 * Exécution : node frontend/scripts/test-gq31-landing-questions.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  countLandingQuestions,
  describeLandingQuestionState,
  filterLandingQuestions,
  getLandingQuestionTypeLabel,
  orderedLandingQuestions,
  resolveLandingQuestionTypeKey,
} from "../lib/landingQuestions.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
let failed = 0;

/** @param {string} name @param {() => void | Promise<void>} fn */
async function test(name, fn) {
  try {
    await fn();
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

const sections = await import(
  pathToFileURL(join(root, "lib/landingAdminSections.js")).href
);

await test("exécuté — section=questions reconnue et lien généré", () => {
  assert.equal(sections.parseLandingAdminSection("questions"), "questions");
  assert.equal(
    sections.landingAdminHref("evt1", "questions"),
    "/admin/events/evt1/landing?section=questions",
  );
  assert.equal(sections.parseLandingAdminSection("inconnue"), "general");
});

await test("exécuté — routes et sections existantes conservées", () => {
  for (const id of [
    "general",
    "accueil",
    "participer",
    "resultats",
    "journal",
    "galerie",
    "a-propos",
    "confidentialite",
    "partage",
    "echanges",
  ]) {
    assert.equal(sections.parseLandingAdminSection(id), id);
    assert.equal(
      sections.landingAdminHref("evt1", id),
      `/admin/events/evt1/landing?section=${id}`,
    );
  }
  assert.equal(
    sections.landingAdminHref("evt1", "journal", "articles"),
    "/admin/events/evt1/landing?section=journal#articles",
  );
});

await test("exécuté — deux groupes de navigation", () => {
  const groups = sections.groupLandingAdminSections(
    sections.LANDING_ADMIN_SECTIONS,
  );
  assert.deepEqual(
    groups.map((g) => g.id),
    ["event", "minisite"],
  );
  assert.deepEqual(
    groups[0].sections.map((s) => s.id),
    ["general", "questions"],
  );
  assert.ok(groups[1].sections.some((s) => s.id === "accueil"));
  assert.ok(groups[1].sections.some((s) => s.id === "partage"));
  assert.equal(
    groups[0].sections.some((s) => s.group !== "event"),
    false,
  );
});

await test("exécuté — Échanges reste conditionnel, questions toujours visible", () => {
  const off = sections.landingAdminSectionsForOrga(false);
  const on = sections.landingAdminSectionsForOrga(true);
  assert.ok(off.some((s) => s.id === "questions"));
  assert.ok(!off.some((s) => s.id === "echanges"));
  assert.ok(on.some((s) => s.id === "echanges"));
  assert.equal(
    sections.parseLandingAdminSection("questions", { sections: off }),
    "questions",
  );
});

await test("exécuté — compteurs total / sans vote / avec votes", () => {
  const polls = [
    { id: "a", voteCount: 0 },
    { id: "b", voteCount: 3 },
    { id: "c", voteCount: 0 },
    { id: "d", voteCount: 1 },
  ];
  assert.deepEqual(countLandingQuestions(polls), {
    total: 4,
    withoutVotes: 2,
    withVotes: 2,
  });
  assert.deepEqual(countLandingQuestions([]), {
    total: 0,
    withoutVotes: 0,
    withVotes: 0,
  });
});

await test("exécuté — recherche intitulé et description, accents, ordre réel", () => {
  const polls = [
    {
      id: "2",
      order: 1,
      question: "Quelle équipe ?",
      description: "Votez pour la finale",
    },
    {
      id: "1",
      order: 0,
      question: "Bienvenue",
      description: "Précision générale",
    },
    {
      id: "3",
      order: 2,
      question: "Autre sujet",
      description: "À propos de l’équipe invitée",
    },
  ];
  const ordered = orderedLandingQuestions(polls);
  assert.deepEqual(
    ordered.map((p) => p.id),
    ["1", "2", "3"],
  );
  const byTitle = filterLandingQuestions(polls, "equipe");
  assert.deepEqual(
    byTitle.map((p) => ({ id: p.id, pos: p.landingPosition })),
    [
      { id: "2", pos: 2 },
      { id: "3", pos: 3 },
    ],
  );
  const byDesc = filterLandingQuestions(polls, "PRECISION");
  assert.deepEqual(
    byDesc.map((p) => p.id),
    ["1"],
  );
  assert.equal(filterLandingQuestions(polls, "introuvable").length, 0);
});

await test("exécuté — type LEAD via leadEnabled, types historiques sans erreur", () => {
  assert.equal(
    resolveLandingQuestionTypeKey({
      type: "SINGLE_CHOICE",
      leadEnabled: true,
    }),
    "LEAD",
  );
  assert.equal(
    getLandingQuestionTypeLabel({ type: "SINGLE_CHOICE", leadEnabled: true }),
    "Formulaire de contact",
  );
  assert.equal(
    getLandingQuestionTypeLabel({ type: "CONTEST_ENTRY", leadEnabled: true }),
    "Concours",
  );
  assert.equal(getLandingQuestionTypeLabel({ type: "QUIZ" }), "Quiz");
  assert.equal(
    getLandingQuestionTypeLabel({ type: "WORD_CLOUD" }),
    "Nuage de mots",
  );
  assert.equal(getLandingQuestionTypeLabel({}), "Type non renseigné");
});

await test("exécuté — états Live : ouverte, antenne, CLOSED neutre", () => {
  const live = {
    consultationMode: "live",
    activePollId: "p1",
    voteState: "open",
    isLocked: false,
  };
  const open = describeLandingQuestionState(
    { id: "p1", status: "ACTIVE" },
    live,
  );
  assert.equal(open.primaryLabel, "Ouverte au vote");
  assert.ok(open.badges.includes("À l’antenne"));

  const antennaClosedVote = describeLandingQuestionState(
    { id: "p1", status: "ACTIVE" },
    { ...live, voteState: "closed" },
  );
  assert.equal(antennaClosedVote.primaryLabel, "À l’antenne");
  assert.ok(antennaClosedVote.badges.includes("Vote fermé"));

  const createdClosed = describeLandingQuestionState(
    { id: "p2", status: "CLOSED" },
    live,
  );
  assert.equal(createdClosed.primaryLabel, "Vote fermé");
  assert.doesNotMatch(createdClosed.primaryLabel, /diffus/i);
  assert.doesNotMatch(createdClosed.primaryLabel, /clôtur/i);

  const draft = describeLandingQuestionState(
    { id: "p3", status: "DRAFT" },
    live,
  );
  assert.equal(draft.primaryLabel, "Non ouverte au vote");

  const archived = describeLandingQuestionState(
    { id: "p4", status: "ARCHIVED" },
    live,
  );
  assert.equal(archived.primaryLabel, "Archivée");
});

await test("exécuté — états Libre-service : sélection et ouverture", () => {
  const ss = {
    consultationMode: "self_service",
    selfServiceOpen: true,
    selfServiceSelectedPollIds: ["p1"],
    isLocked: false,
  };
  const open = describeLandingQuestionState(
    { id: "p1", status: "ACTIVE", type: "SINGLE_CHOICE" },
    ss,
  );
  assert.equal(open.primaryLabel, "Ouverte au vote");
  assert.ok(open.badges.includes("Sélectionnée"));

  const selectedPaused = describeLandingQuestionState(
    { id: "p1", status: "ACTIVE", type: "SINGLE_CHOICE" },
    { ...ss, selfServiceOpen: false },
  );
  assert.equal(selectedPaused.primaryLabel, "Non ouverte au vote");
  assert.ok(selectedPaused.badges.includes("Sélectionnée"));

  const draft = describeLandingQuestionState(
    { id: "p2", status: "DRAFT", type: "SINGLE_CHOICE" },
    ss,
  );
  assert.equal(draft.primaryLabel, "Non ouverte au vote");
  assert.equal(draft.badges.includes("Sélectionnée"), false);

  const closed = describeLandingQuestionState(
    { id: "p3", status: "CLOSED", type: "QUIZ" },
    ss,
  );
  assert.equal(closed.primaryLabel, "Vote fermé");
});

await test("source — page, shell, accès, mini-site désactivé, pas de mutation", () => {
  const page = read("app/admin/events/[eventId]/customization/page.jsx");
  const shell = read("components/admin/LandingAdminShell.jsx");
  const workspace = read("components/admin/LandingQuestionsWorkspace.jsx");
  const card = read("components/admin/EventDashboardCard.jsx");
  const shared = read("components/admin/OrganizedEventShared.jsx");
  const regie = read("app/admin/event/[eventId]/page.jsx");
  const landing = read("app/admin/events/[eventId]/landing/page.jsx");

  assert.match(landing, /mode=["']landing["']/);
  assert.match(page, /LandingQuestionsWorkspace/);
  assert.match(page, /landingSection === "questions"/);
  assert.match(page, /landingPolls/);
  assert.match(page, /selfServiceSelectedPollIds/);
  assert.match(page, /isLiveConsumed/);
  assert.match(page, /refreshLandingQuestions/);
  assert.match(page, /miniSiteActive=\{Boolean\(landingEnabled\)\}/);
  assert.doesNotMatch(
    page,
    /landingEnabled[\s\S]{0,80}landingSection === "questions"/,
  );

  assert.match(shell, /groupLandingAdminSections/);
  assert.match(shell, /optgroup/);
  assert.match(shell, /Administration de l’événement|group\.label/);
  assert.match(shell, /landing-admin-nav-group/);
  assert.match(shell, /landing-admin-nav-\$\{s\.id\}/);

  assert.match(workspace, /Rechercher une question/);
  assert.match(workspace, /Sans vote/);
  assert.match(workspace, /Avec votes/);
  assert.match(workspace, /landing-questions-search-empty/);
  assert.match(workspace, /Aucune question pour cet événement/);
  assert.match(workspace, /loadError/);
  assert.doesNotMatch(workspace, /Visibles|Masquées|landingResultHidden/);
  assert.doesNotMatch(workspace, /Ajouter et lancer/);
  assert.doesNotMatch(workspace, /\/open|\/close|show-results|display-question/);

  assert.match(card, /OrganizedEventActions/);
  assert.match(shared, /event-card-questions/);
  assert.match(shared, /landingAdminHref\(event\.id, "questions"\)/);
  assert.match(shared, /event-card-regie/);
  assert.match(shared, /event-card-minisite/);
  assert.match(shared, /event-card-salle-live/);

  assert.match(regie, /File de questions/);
  assert.match(regie, /regie-questions-admin-link/);
  assert.match(regie, /buildLandingAdminHref\(eventId, "questions"\)/);
  assert.doesNotMatch(
    regie,
    /isSelfServiceRegie \? "Gestion des questions" : "Questions"/,
  );
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nTous les tests GQ.3.1 OK");
