/**
 * RESET.3.2 — signal explicite de rejeu TEST.
 * Exécution : node backend/scripts/test-reset-3-2-replay-signal.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  participationResetSignal,
  attachParticipationResetSignal,
} = require("../lib/testModeReplayPoll.js");

const here = dirname(fileURLToPath(import.meta.url));
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");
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

test("signal public : identifiant de question uniquement", () => {
  assert.deepEqual(participationResetSignal(" poll-1 "), {
    participationResetPollId: "poll-1",
  });
  assert.equal(participationResetSignal(""), null);
  const payload = attachParticipationResetSignal(
    { eventId: "e1", votersCount: 0 },
    "poll-1",
  );
  assert.equal(payload.participationResetPollId, "poll-1");
  assert.equal(payload.eventId, "e1");
  assert.equal("pendingCount" in payload, false);
  assert.equal("moderation" in payload, false);
});

test("rejeu TEST : les emits live portent le signal, les autres non", () => {
  assert.match(serverSrc, /emitPollUpdated\(io, poll\.id, poll\.id\)/);
  assert.match(serverSrc, /emitEventLiveUpdated\(io, poll\.eventId, poll\.id\)/);
  assert.match(serverSrc, /attachParticipationResetSignal\(bundle\.payload, resetPollId\)/);
  assert.equal(
    /emitEventLiveUpdated\(io, eventId\);[\s\S]{0,80}participationResetPollId/.test(
      serverSrc,
    ),
    false,
  );
});

test("catalogue slug : le rechargement chrono conserve les compteurs", () => {
  const timerReload = serverSrc.indexOf("fermerVoteSiChronoEpuise(io, eventApres.id)");
  assert.ok(timerReload > 0);
  const slice = serverSrc.slice(timerReload, timerReload + 900);
  assert.match(slice, /_count:\s*\{\s*select:\s*\{\s*votes:\s*true,\s*rankings:\s*true,\s*contributions:\s*true/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests RESET.3.2 signal OK");
