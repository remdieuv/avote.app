/**
 * Contrats submitVote après perf : replace Lead/Concours, capacité atomique, MC.
 * Exécution : node backend/scripts/test-submit-vote-perf-guards.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const serverSrc = readFileSync(join(here, "../server.js"), "utf8");
assert.match(serverSrc, /submitVoteRecord\(prisma, input\)/);
const src = readFileSync(join(here, "../lib/submitVote.js"), "utf8");
const fnStart = src.indexOf("async function submitVote");
assert.ok(fnStart > 0);
const body = src.slice(fnStart);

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

test("replace Lead/Concours conservé", () => {
  assert.match(body, /canReplaceLeadContestVote/);
  assert.match(body, /CONTEST_ENTRY/);
  assert.match(body, /leadEnabled/);
  assert.match(body, /deleteMany/);
});

test("alreadyVoted si non-replaceable", () => {
  assert.match(body, /alreadyVoted:\s*true/);
  assert.match(body, /MULTIPLE_CHOICE/);
});

test("capacité atomique + isLocked (plus de COUNT sous FOR UPDATE)", () => {
  assert.match(body, /claimParticipantSlot/);
  assert.match(body, /lockParticipantSession/);
  assert.match(body, /limitReached:\s*true/);
  assert.match(src, /isLocked:\s*true/);
  assert.match(src, /Boolean\(event\.isLocked\)/);
  assert.match(src, /participantsLimit/);
  assert.doesNotMatch(body, /countDistinctParticipantsForEvent/);
  assert.doesNotMatch(body, /FOR UPDATE/);
});

test("unicité P2002 conservée", () => {
  assert.match(body, /P2002/);
});

if (failed) process.exit(1);
console.log("all ok");
