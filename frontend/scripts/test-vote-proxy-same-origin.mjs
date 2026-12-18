/**
 * Vote participant via proxy same-origin — cookie compte, TEST, IP.
 * Exécution : node frontend/scripts/test-vote-proxy-same-origin.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  participantFetchInit,
  REHEARSAL_HEADER_NAME,
} from "../lib/publicTestParticipation.js";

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

test("PollExperience vote via apiBaseBrowser, leads inchangés", () => {
  const src = read("components/PollExperience.jsx");
  assert.match(src, /apiBaseBrowser/);
  assert.match(src, /\$\{apiBaseBrowser\(\)\}\/polls\/\$\{pollId\}\/vote/);
  assert.doesNotMatch(src, /\$\{API_POLLS\}\/\$\{pollId\}\/vote/);
  assert.match(src, /\$\{API_POLLS\}\/\$\{pollId\}\/leads/);
  assert.match(src, /participantFetchInit/);
  assert.match(src, /voterSessionId: sessionId/);
  assert.match(src, /optionIds/);
});

test("Join /p /poll réutilisent PollExperience", () => {
  assert.match(read("components/JoinLiveHub.jsx"), /PollExperience/);
  assert.match(read("app/p/[slug]/page.js"), /PollExperience/);
  assert.match(read("app/poll/[id]/page.js"), /PollExperience/);
});

test("participantFetchInit conserve credentials et en-tête répétition", () => {
  const init = participantFetchInit("reh-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(init.credentials, "include");
  const headers = new Headers(init.headers);
  assert.equal(headers.get(REHEARSAL_HEADER_NAME), "reh-token");
  assert.equal(headers.get("Content-Type"), "application/json");
});

test("proxy transmet cookie, répétition TEST et IP", () => {
  const proxy = read("app/api/backend/[...path]/route.js");
  assert.match(proxy, /["']cookie["']/);
  assert.match(proxy, /["']x-avote-reh["']/);
  assert.match(proxy, /["']x-forwarded-for["']/);
  assert.match(proxy, /["']x-real-ip["']/);
  assert.match(proxy, /POST/);
});

test("backend vote : optionalAuth + historique seulement si compte", () => {
  const server = readFileSync(join(root, "../backend/server.js"), "utf8");
  assert.match(server, /"\/polls\/:pollId\/vote"/);
  assert.match(server, /optionalAuth/);
  assert.match(server, /if \(req\.userId && pollEvt\?\.eventId\)/);
  assert.match(server, /recordAccountEventParticipation/);
  assert.match(server, /voteIpBurstLimiter/);
  assert.match(server, /app\.set\("trust proxy", 1\)/);
  const schema = readFileSync(join(root, "../backend/prisma/schema.prisma"), "utf8");
  const vote = schema.slice(schema.indexOf("model Vote {"), schema.indexOf("model LeadCapture"));
  assert.doesNotMatch(vote, /userId/);
  const auth = readFileSync(join(root, "../backend/lib/auth.js"), "utf8");
  assert.match(auth, /sameSite:\s*"lax"/);
});

if (failed) process.exit(1);
console.log("\nTous les tests vote proxy same-origin OK");
