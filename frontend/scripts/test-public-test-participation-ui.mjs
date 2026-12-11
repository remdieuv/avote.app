/**
 * UI helpers — PUBLIC + MODE TEST participation.
 * Exécution : node frontend/scripts/test-public-test-participation-ui.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PUBLIC_TEST_PARTICIPATION_LOCKED_CODE,
  REHEARSAL_HEADER_NAME,
  buildPublicTestWaitingCopy,
  buildRehearsalAuthHeaders,
  exchangeRehearsalAccess,
  isPublicTestLockedHttpResponse,
  isPublicTestParticipationLocked,
  participantFetchInit,
  withRehearsalQuery,
  readRehearsalTokenFromSearch,
  resolveRehearsalTokenForSlug,
  rehearsalTokenStorageKey,
} from "../lib/publicTestParticipation.js";
import {
  resolveDiscoverPrimaryCta,
  resolveDiscoverSecondaryCta,
} from "../lib/discoverUi.js";
import { buildParticipantPath } from "../lib/rehearsalJoinUrl.js";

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

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("isPublicTestParticipationLocked", () => {
  assert.equal(
    isPublicTestParticipationLocked({
      isPublic: true,
      isLiveConsumed: false,
    }),
    true,
  );
  assert.equal(
    isPublicTestParticipationLocked({ participationLocked: true }),
    true,
  );
  assert.equal(
    isPublicTestParticipationLocked({
      visibility: "public",
      isLiveConsumed: true,
    }),
    false,
  );
});

test("waiting copy + date", () => {
  const withDate = buildPublicTestWaitingCopy({
    startsAt: "2030-06-01T18:30:00.000Z",
  });
  assert.match(withDate.title, /pas encore commencé/i);
  assert.ok(withDate.startsAtLabel);
  const noDate = buildPublicTestWaitingCopy({});
  assert.match(noDate.body, /mode réel/i);
});

test("discover masque Rejoindre en TEST", () => {
  const upcoming = {
    discoverCategory: "upcoming",
    joinPath: "/join/demo",
    landingPath: "/e/demo",
    landingEnabled: true,
    isLiveConsumed: false,
  };
  const primary = resolveDiscoverPrimaryCta(upcoming);
  assert.equal(primary?.href, "/e/demo");
  assert.equal(resolveDiscoverSecondaryCta(upcoming, primary), null);

  const liveReal = {
    discoverCategory: "live",
    joinPath: "/join/demo",
    isLiveConsumed: true,
  };
  assert.equal(resolveDiscoverPrimaryCta(liveReal)?.label, "Participer");
});

test("rehearsal query helpers", () => {
  assert.equal(withRehearsalQuery("/join/x", "abc"), "/join/x?reh=abc");
  assert.equal(readRehearsalTokenFromSearch("?reh=tok&x=1"), "tok");
  assert.equal(
    buildParticipantPath({
      slug: "demo",
      rehearsalToken: "tok",
    }),
    "/join/demo?reh=tok",
  );
  assert.equal(PUBLIC_TEST_PARTICIPATION_LOCKED_CODE, "PUBLIC_TEST_PARTICIPATION_LOCKED");
});

test("header + fetch init répétition (cross-site)", () => {
  assert.equal(REHEARSAL_HEADER_NAME, "x-avote-reh");
  assert.deepEqual(buildRehearsalAuthHeaders("abc"), {
    "x-avote-reh": "abc",
  });
  assert.deepEqual(buildRehearsalAuthHeaders(""), {});
  const init = participantFetchInit("tok", {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  assert.equal(init.credentials, "include");
  assert.equal(
    /** @type {Headers} */ (init.headers).get("x-avote-reh"),
    "tok",
  );
  assert.equal(
    /** @type {Headers} */ (init.headers).get("Accept"),
    "application/json",
  );
  assert.equal(rehearsalTokenStorageKey("e-c2834a07"), "avote_reh_tok_e-c2834a07");
  assert.equal(resolveRehearsalTokenForSlug("x", "?reh=from-url"), "from-url");
  assert.equal(
    isPublicTestLockedHttpResponse(403, {
      code: PUBLIC_TEST_PARTICIPATION_LOCKED_CODE,
    }),
    true,
  );
  assert.equal(isPublicTestLockedHttpResponse(403, { code: "OTHER" }), false);
  assert.equal(
    isPublicTestLockedHttpResponse(200, {
      code: PUBLIC_TEST_PARTICIPATION_LOCKED_CODE,
    }),
    false,
  );
});

test("composants câblés", () => {
  assert.match(read("components/PublicTestWaitingPanel.jsx"), /public-test-waiting/);
  assert.match(read("components/minisite/MiniSiteParticipate.jsx"), /PublicTestWaitingPanel/);
  assert.match(read("components/minisite/MiniSiteResultsList.jsx"), /PUBLIC_TEST_PARTICIPATION_LOCKED/);
  const join = read("components/JoinLiveHub.jsx");
  assert.match(join, /exchangeRehearsalAccess|rehearsal-access|participationLocked/);
  assert.match(join, /!participationLocked/);
  assert.match(join, /participantFetchInit|resolveRehearsalTokenForSlug/);
  const poll = read("components/PollExperience.jsx");
  assert.match(poll, /PublicTestWaitingPanel/);
  assert.match(poll, /isPublicTestLockedHttpResponse/);
  assert.match(poll, /participantFetchInit/);
  assert.match(poll, /exchangeRehearsalAccess/);
  assert.match(poll, /rehearsalReady/);
  const screen = read("components/ScreenProjection.jsx");
  assert.match(screen, /exchangeRehearsalAccess/);
  assert.match(screen, /participantFetchInit/);
  assert.match(screen, /rehearsalReady/);
  const overlay = read("components/OverlayProjection.jsx");
  assert.match(overlay, /exchangeRehearsalAccess/);
  assert.match(overlay, /participantFetchInit/);
  assert.match(overlay, /rehearsalReady/);
  assert.match(read("lib/publicTestParticipation.js"), /export async function exchangeRehearsalAccess/);
  assert.match(read("app/admin/page.js"), /create-public-confirm-block/);
  assert.match(read("components/admin/FrDatetimeLocalField.jsx"), /parent\.dateIso/);
});

test("exchangeRehearsalAccess est async et partage le header", () => {
  assert.match(
    read("lib/publicTestParticipation.js"),
    /rehearsal-access/,
  );
  assert.match(
    read("lib/publicTestParticipation.js"),
    /REHEARSAL_QUERY_PARAM/,
  );
  assert.equal(typeof exchangeRehearsalAccess, "function");
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll test-public-test-participation-ui tests passed.");
