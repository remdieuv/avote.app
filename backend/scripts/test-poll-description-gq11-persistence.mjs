/**
 * GQ.1.1 — régression persistance / restitution description (chemin régie réel).
 *
 * Couvre le mapper réellement utilisé par GET /events/:eventId (mapRegieEventPollJson),
 * le câblage server.js, et les parcours create/PATCH/lecture sans DB.
 *
 * Ce n’est PAS un E2E HTTP+DB : pas de DATABASE_URL de test isolée dans cet
 * environnement (docker/psql absents). Les chemins code exécutés sont ceux de
 * la sérialisation régie et des contrats source create/PATCH/pollToJson.
 *
 * Exécution : node backend/scripts/test-poll-description-gq11-persistence.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const {
  pollDescriptionForApi,
  mapRegieEventPollJson,
} = require("../lib/regieEventPollJson.js");

const serverSrc = readFileSync(join(root, "server.js"), "utf8");
const articlesSrc = readFileSync(join(root, "lib/eventArticles.js"), "utf8");
const adminPageSrc = readFileSync(
  join(root, "../frontend/app/admin/event/[eventId]/page.jsx"),
  "utf8",
);
const createAdminSrc = readFileSync(
  join(root, "../frontend/app/admin/page.js"),
  "utf8",
);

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

/** Simule une ligne Prisma Poll après create / update. */
function storedPoll(overrides = {}) {
  return {
    id: "poll_1",
    title: "Q1",
    question: "Quelle est votre région préférée ?",
    description: "Contexte\nmulti-ligne",
    contestPrize: null,
    contestWinnerCount: 1,
    quizRevealed: false,
    order: 0,
    status: "DRAFT",
    type: "SINGLE_CHOICE",
    leadEnabled: false,
    leadTriggerOptionId: null,
    landingResultHidden: false,
    options: [
      { id: "o1", label: "Nord", order: 0 },
      { id: "o2", label: "Sud", order: 1 },
    ],
    _count: { votes: 0, contestWinners: 0 },
    ...overrides,
  };
}

/** Miroir de l’init formulaire régie (page.jsx). */
function initEditDescriptionFromApiPoll(src) {
  return typeof src?.description === "string" ? src.description : "";
}

test("pollDescriptionForApi : chaîne non vide / vide / null", () => {
  assert.equal(pollDescriptionForApi("Hello"), "Hello");
  assert.equal(pollDescriptionForApi("a\nb"), "a\nb");
  assert.equal(pollDescriptionForApi(""), null);
  assert.equal(pollDescriptionForApi(null), null);
  assert.equal(pollDescriptionForApi(undefined), null);
});

test("1. Création avec description → sérialisation régie → restitution identique", () => {
  const afterCreate = storedPoll({
    description: "Précision initiale\navec retours",
  });
  // Persistance Prisma simulée (create a écrit description) → GET régie.
  const api = mapRegieEventPollJson(afterCreate, {});
  assert.equal(api.description, "Précision initiale\navec retours");
  assert.equal(
    initEditDescriptionFromApiPoll(api),
    "Précision initiale\navec retours",
  );
});

test("2. Modification description → relecture indépendante → nouvelle valeur", () => {
  const afterPatch = storedPoll({ description: "Nouvelle valeur régie" });
  const api = mapRegieEventPollJson(afterPatch, { o1: 0, o2: 0 });
  assert.equal(api.description, "Nouvelle valeur régie");
  assert.equal(initEditDescriptionFromApiPoll(api), "Nouvelle valeur régie");
});

test("3. Ajout depuis la régie → lecture → restitution", () => {
  const afterLiveAdd = storedPoll({
    id: "poll_live",
    description: "Ajoutée en live",
    order: 2,
  });
  const api = mapRegieEventPollJson(afterLiveAdd, {});
  assert.equal(api.description, "Ajoutée en live");
  assert.equal(initEditDescriptionFromApiPoll(api), "Ajoutée en live");
});

test("4. Effacement volontaire → lecture → valeur vide (null API → \"\")", () => {
  const afterClear = storedPoll({ description: null });
  const api = mapRegieEventPollJson(afterClear, {});
  assert.equal(api.description, null);
  assert.equal(initEditDescriptionFromApiPoll(api), "");
});

test("5. PATCH sans description → conservation (sérialisation lit la valeur stockée)", () => {
  const unchangedInDb = storedPoll({ description: "Gardée" });
  // PATCH n’a pas touché description ; GET régie doit toujours la renvoyer.
  const api = mapRegieEventPollJson(unchangedInDb, {});
  assert.equal(api.description, "Gardée");
});

test("6. Conservation des retours à la ligne", () => {
  const multiline = "Ligne 1\n\nLigne 3";
  const api = mapRegieEventPollJson(storedPoll({ description: multiline }), {});
  assert.equal(api.description, multiline);
  assert.equal(initEditDescriptionFromApiPoll(api), multiline);
});

test("7. Régression bug GQ.1 : projection sans description → formulaire vide", () => {
  const stored = storedPoll({ description: "Doit apparaître" });
  // Ancien mapping (omission) — reproduit le bug prod.
  const buggy = {
    id: stored.id,
    title: stored.title,
    question: stored.question,
    // description omise
    voteCount: 0,
    options: [],
  };
  assert.equal(initEditDescriptionFromApiPoll(buggy), "");
  // Correctif
  const fixed = mapRegieEventPollJson(stored, {});
  assert.equal(initEditDescriptionFromApiPoll(fixed), "Doit apparaître");
});

test("server.js : GET /events/:eventId utilise mapRegieEventPollJson", () => {
  assert.match(serverSrc, /mapRegieEventPollJson/);
  const getIdx = serverSrc.indexOf('app.get("/events/:eventId"');
  assert.ok(getIdx > 0, "route GET /events/:eventId introuvable");
  const slice = serverSrc.slice(getIdx, getIdx + 4500);
  assert.match(slice, /mapRegieEventPollJson\(p,\s*optionVoteCounts\)/);
  assert.doesNotMatch(
    slice,
    /polls:\s*event\.polls\.map\(\(p\)\s*=>\s*\(\{[\s\S]*?question:\s*p\.question,\s*contestPrize/,
    "l’ancien map inline sans description ne doit plus être présent",
  );
});

test("server.js : create + live-add + PATCH + pollToJson conservent description", () => {
  assert.match(
    serverSrc,
    /description:\s*e\.descriptionNorm\?\.value\s*\?\?\s*null/,
  );
  assert.match(serverSrc, /description:\s*descriptionNormLive\.value/);
  assert.match(serverSrc, /data\.description\s*=\s*descPatch\.value/);
  assert.match(
    serverSrc,
    /description:\s*pollDescriptionForApi\(poll\.description\)/,
  );
});

test("eventArticles : select description pour restitution article", () => {
  assert.match(
    articlesSrc,
    /select:\s*\{[\s\S]*?question:\s*true,\s*description:\s*true,/,
  );
});

test("FE create admin : payload polls[].description", () => {
  assert.match(
    createAdminSrc,
    /buildQuestionWritePayload|description:\s*normalizePollDescriptionClient\(x\.description\)/,
  );
});

test("FE régie : init editDescription depuis poll.description", () => {
  assert.match(
    adminPageSrc,
    /setEditDescriptionText\(\s*typeof src\?\.description === "string" \? src\.description : ""/,
  );
});

test("FE régie : merge local après PATCH description seule", () => {
  assert.match(adminPageSrc, /descriptionInBody/);
  assert.match(
    adminPageSrc,
    /descriptionInBody[\s\S]{0,200}typeof body\?\.question === "string"/,
  );
});

test("temps réel : pollToJson expose description (pas d’écrasement par GET sans champ)", () => {
  // Après correctif, GET régie et pollToJson partagent pollDescriptionForApi.
  assert.match(serverSrc, /pollDescriptionForApi/);
  const poll = storedPoll({ description: "Socket OK" });
  assert.equal(pollDescriptionForApi(poll.description), "Socket OK");
  assert.equal(mapRegieEventPollJson(poll, {}).description, "Socket OK");
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests GQ.1.1 persistence OK");
