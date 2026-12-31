/**
 * CREA.1 — événement sans question + blocage du démarrage des votes.
 * Exécution : node backend/scripts/test-crea-1-empty-event.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const server = readFileSync(join(here, "../server.js"), "utf8");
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

test("POST /polls accepte un tableau polls vide", () => {
  assert.match(server, /if \(!Array\.isArray\(src\)\) return null;/);
  assert.doesNotMatch(
    server,
    /if \(!Array\.isArray\(src\) \|\| src\.length === 0\) return null;/,
  );
  assert.match(server, /éventuellement vide/);
  assert.match(
    server,
    /eventId: createdEvent\.eventId,\s*eventSlug: slug,\s*activePollId: null,\s*polls: \[\]/,
  );
});

test("création vide conserve modèle et profil organisateur", () => {
  const createIdx = server.indexOf('app.post("/polls", requireAuth');
  const slice = server.slice(createIdx, createIdx + 12000);
  assert.match(slice, /resolveEventTemplateForEventCreate/);
  assert.match(slice, /resolveOrganizerSnapshotForEventCreate/);
  assert.match(slice, /body\.eventTemplateId/);
  assert.match(slice, /body\.organizerProfileId/);
});

test("ouverture des votes refusée sans question valide", () => {
  assert.match(server, /function pollHasValidQuestionText/);
  assert.match(server, /async function eventHasValidPlayableQuestion/);
  assert.match(
    server,
    /Ajoutez au moins une question valide avant d’ouvrir les votes/,
  );
  const openIdx = server.indexOf('app.post("/polls/:pollId/open"');
  const openSlice = server.slice(openIdx, openIdx + 3500);
  assert.match(openSlice, /pollHasValidQuestionText\(fresh\)/);
  const consultIdx = server.indexOf('app.post("/events/:eventId/consultation/open"');
  const consultSlice = server.slice(consultIdx, consultIdx + 2200);
  assert.match(consultSlice, /eventHasValidPlayableQuestion\(eventId\)/);
});

test("première question ajoutée à un événement vide devient active", () => {
  assert.match(server, /priorIndependentPollCount === 0 && !launchNow/);
  assert.match(server, /data: \{ activePollId: created\.id \}/);
});

test("duplication autorisée sans question", () => {
  const dupIdx = server.indexOf('app.post("/events/:eventId/duplicate"');
  const slice = server.slice(dupIdx, dupIdx + 9000);
  assert.doesNotMatch(slice, /Aucune question à dupliquer/);
  assert.match(slice, /let firstPollId = null/);
});

test("MODE RÉEL refusé sans question valide avant consommation", () => {
  const idx = server.indexOf('app.post("/events/:eventId/start-real"');
  const nextRoute = server.indexOf('app.post("/polls/:pollId/open"', idx + 1);
  const block = server.slice(idx, nextRoute > idx ? nextRoute : idx + 14000);
  assert.match(block, /NO_VALID_QUESTION/);
  assert.match(
    block,
    /Préparez au moins une question valide avant de passer en MODE RÉEL/,
  );
  const guardIdx = block.indexOf("NO_VALID_QUESTION");
  const consumeIdx = block.indexOf("eventActivation.update");
  const wipeIdx = block.indexOf("wipeStartRealParticipationData");
  assert.ok(guardIdx > 0 && consumeIdx > guardIdx, "garde avant consommation");
  assert.ok(wipeIdx > guardIdx, "garde avant wipe");
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll CREA.1 backend tests passed.");
