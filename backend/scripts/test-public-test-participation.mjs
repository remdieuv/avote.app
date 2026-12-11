/**
 * Barrière PUBLIC + MODE TEST — helpers purs.
 * Exécution : node backend/scripts/test-public-test-participation.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  ERROR_CODE,
  QUERY_PARAM,
  isPublicTestParticipationLocked,
  buildRehearsalAccessToken,
  verifyRehearsalAccessToken,
  evaluatePublicTestParticipationAccess,
  buildPublicTestWaitingPayload,
  publicTestParticipationApiFields,
  withRehearsalQuery,
  cookieNameForEvent,
} = require("../lib/publicTestParticipation.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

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

test("lock seulement PUBLIC + isLiveConsumed false", () => {
  assert.equal(
    isPublicTestParticipationLocked({
      visibility: "PUBLIC",
      isLiveConsumed: false,
    }),
    true,
  );
  assert.equal(
    isPublicTestParticipationLocked({
      visibility: "public",
      isLiveConsumed: false,
    }),
    true,
  );
  assert.equal(
    isPublicTestParticipationLocked({
      visibility: "PRIVATE",
      isLiveConsumed: false,
    }),
    false,
  );
  assert.equal(
    isPublicTestParticipationLocked({
      visibility: "PUBLIC",
      isLiveConsumed: true,
    }),
    false,
  );
});

test("jeton répétition stable + verify", () => {
  process.env.JWT_SECRET = "test-secret-at-least-16";
  const t1 = buildRehearsalAccessToken("evt_1");
  const t2 = buildRehearsalAccessToken("evt_1");
  assert.ok(t1 && t1.includes("."));
  assert.equal(t1, t2);
  assert.equal(verifyRehearsalAccessToken("evt_1", t1), true);
  assert.equal(verifyRehearsalAccessToken("evt_2", t1), false);
  assert.equal(verifyRehearsalAccessToken("evt_1", "nope"), false);
});

test("evaluate : owner / grant / bloqué", () => {
  const event = {
    id: "e1",
    visibility: "PUBLIC",
    isLiveConsumed: false,
    userId: "owner",
  };
  assert.equal(
    evaluatePublicTestParticipationAccess({ event }).allowed,
    false,
  );
  assert.equal(
    evaluatePublicTestParticipationAccess({ event }).code,
    ERROR_CODE,
  );
  assert.equal(
    evaluatePublicTestParticipationAccess({
      event,
      userId: "owner",
    }).allowed,
    true,
  );
  assert.equal(
    evaluatePublicTestParticipationAccess({
      event,
      hasRehearsalGrant: true,
    }).allowed,
    true,
  );
  assert.equal(
    evaluatePublicTestParticipationAccess({
      event: { ...event, isLiveConsumed: true },
    }).allowed,
    true,
  );
});

test("waiting payload + api fields token owner", () => {
  process.env.JWT_SECRET = "test-secret-at-least-16";
  const waiting = buildPublicTestWaitingPayload({
    slug: "demo",
    title: "Demo",
    startsAt: new Date("2030-06-01T18:30:00.000Z"),
  });
  assert.equal(waiting.participationLocked, true);
  assert.equal(waiting.code, ERROR_CODE);
  assert.ok(waiting.startsAt);

  const fields = publicTestParticipationApiFields(
    {
      id: "e1",
      slug: "demo",
      visibility: "PUBLIC",
      isLiveConsumed: false,
      startsAt: new Date("2030-06-01T18:30:00.000Z"),
    },
    { allowed: true, includeToken: true },
  );
  assert.equal(fields.participationLocked, false);
  assert.ok(typeof fields.rehearsalAccessToken === "string");
  assert.match(String(fields.rehearsalJoinPath), /\?reh=/);
  assert.equal(QUERY_PARAM, "reh");
  assert.match(cookieNameForEvent("e1"), /^avote_reh_/);
});

test("withRehearsalQuery", () => {
  assert.equal(withRehearsalQuery("/join/x", null), "/join/x");
  assert.equal(
    withRehearsalQuery("/join/x", "tok"),
    "/join/x?reh=tok",
  );
  assert.equal(
    withRehearsalQuery("/screen/x?pm=standard", "tok"),
    "/screen/x?pm=standard&reh=tok",
  );
});

test("cookie répétition : SameSite=None en production (cross-site Vercel→Railway)", () => {
  const src = readFileSync(
    join(root, "lib/publicTestParticipation.js"),
    "utf8",
  );
  assert.match(src, /sameSite:\s*secure\s*\?\s*[\"']none[\"']\s*:\s*[\"']lax[\"']/);
  assert.match(src, /Cross-site|cross-site|SameSite=None/);
});

test("server.js câble le gate + endpoint rehearsal-access", () => {
  const src = readFileSync(join(root, "server.js"), "utf8");
  assert.match(src, /publicTestParticipation/);
  assert.match(src, /rehearsal-access/);
  assert.match(src, /PUBLIC_TEST_PARTICIPATION_LOCKED|participationLocked/);
  assert.match(src, /resolvePublicTestParticipationGate/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll test-public-test-participation tests passed.");
