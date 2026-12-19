/**
 * V1B Lot 2 — UI participations, invitations, navigation, vue d’ensemble.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const { PARTICIPANT_NAV_ITEMS, PARTICIPANT_HEADER_MENU_ITEMS } = await import(
  pathToFileURL(join(root, "lib/accountNav.js")).href
);
const { siteNavItems } = await import(
  pathToFileURL(join(root, "lib/siteNav.js")).href
);
const { upcomingParticipantEvents } = await import(
  pathToFileURL(join(root, "lib/participantOverview.js")).href
);
const {
  recordAccountParticipationAfterAcceptedVote,
  hasRecordedAccountParticipation,
  markAccountParticipationRecorded,
} = await import(
  pathToFileURL(join(root, "lib/accountEventParticipation.js")).href
);

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("navigation participant inclut participations et invitations", () => {
  assert.deepEqual(
    siteNavItems(true, "PARTICIPANT").map((i) => i.label),
    [
      "Les événements",
      "Mes favoris",
      "Mes participations",
      "Mes invitations",
    ],
  );
  const labels = PARTICIPANT_NAV_ITEMS.map((i) => i.label);
  assert.ok(labels.includes("Mes participations"));
  assert.ok(labels.includes("Mes invitations"));
  assert.ok(!labels.includes("Mes contributions"));
  assert.ok(!labels.includes("Mes résultats"));
  const menu = PARTICIPANT_HEADER_MENU_ITEMS.map((i) => i.label);
  assert.ok(menu.includes("Mes participations"));
  assert.ok(menu.includes("Mes invitations"));
});

test("pages et API réutilisées", () => {
  const part = read("app/participant/participations/page.jsx");
  const inv = read("app/participant/invitations/page.jsx");
  const overview = read("app/participant/page.jsx");
  assert.match(part, /\/me\/participations/);
  assert.match(part, /Toutes/);
  assert.match(part, /En cours/);
  assert.match(part, /Terminées/);
  assert.match(part, /resultsPath/);
  assert.doesNotMatch(part, /voterSessionId/);
  assert.match(inv, /\/me\/invitations/);
  assert.match(inv, /Voir les souvenirs/);
  assert.match(overview, /\/me\/participations/);
  assert.match(overview, /\/me\/invitations/);
  assert.match(read("app/admin/events/page.js"), /\/me\/invitations/);
});

test("prochains événements : dédoublonnage favoris / invitations", () => {
  const now = new Date("2026-12-18T12:00:00.000Z");
  const merged = upcomingParticipantEvents(
    [{ id: "a", discoverCategory: "upcoming", title: "Fav" }],
    [
      {
        event: {
          id: "a",
          startsAt: "2026-12-20T10:00:00.000Z",
          liveState: "waiting",
          slug: "a",
        },
      },
      {
        event: {
          id: "b",
          startsAt: "2026-12-21T10:00:00.000Z",
          liveState: "waiting",
          slug: "b",
        },
      },
    ],
    now,
  );
  assert.deepEqual(
    merged.map((e) => e.id),
    ["a", "b"],
  );
});

test("vote participant inchangé : API actuelle, pas /api/backend", () => {
  const poll = read("components/PollExperience.jsx");
  assert.match(poll, /\$\{API_POLLS\}\/\$\{pollId\}\/vote/);
  assert.doesNotMatch(poll, /\$\{apiBaseBrowser\(\)\}\/polls\/\$\{pollId\}\/vote/);
  assert.match(poll, /scheduleAccountParticipationAfterAcceptedVote/);
  const voteCall = poll.indexOf("`${API_POLLS}/${pollId}/vote`");
  const scheduleCall = poll.indexOf(
    "scheduleAccountParticipationAfterAcceptedVote({",
  );
  const notOk = poll.indexOf("if (!res.ok)", voteCall);
  assert.ok(voteCall > 0 && notOk > voteCall && scheduleCall > notOk);
  assert.match(poll, /participantFetchInit/);
});

test("appel participation seulement après vote accepté, hors chemin bloquant", () => {
  const poll = read("components/PollExperience.jsx");
  const helper = read("lib/accountEventParticipation.js");
  assert.match(poll, /void \(async \(\) => \{/);
  assert.match(helper, /apiBaseBrowser\(\)/);
  assert.match(helper, /adminFetch/);
  assert.match(helper, /\/me\/participations/);
  assert.match(helper, /if \(!input\.isAuthed\) return false/);
  assert.match(helper, /if \(!res\.ok\) return false/);
  assert.doesNotMatch(helper, /localStorage/);
});

async function testAsync(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

function installSessionStorage() {
  const store = new Map();
  globalThis.window = {
    sessionStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => {
        store.set(k, String(v));
      },
    },
  };
  return store;
}

await testAsync("vote sans compte : aucun POST participation", async () => {
  installSessionStorage();
  let called = 0;
  globalThis.fetch = async () => {
    called += 1;
    return { ok: true, json: async () => ({}) };
  };
  const ok = await recordAccountParticipationAfterAcceptedVote({
    isAuthed: false,
    userId: null,
    pollId: "poll-1",
    voterSessionId: "sess-1",
    eventId: "evt-1",
  });
  assert.equal(ok, false);
  assert.equal(called, 0);
});

await testAsync("vote connecté accepté : POST puis mémoire après succès", async () => {
  installSessionStorage();
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return {
      ok: true,
      json: async () => ({ ok: true, eventId: "evt-1" }),
    };
  };
  const ok = await recordAccountParticipationAfterAcceptedVote({
    isAuthed: true,
    userId: "user-1",
    pollId: "poll-1",
    voterSessionId: "sess-1",
    eventId: "evt-1",
  });
  assert.equal(ok, true);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/me\/participations$/);
  assert.equal(calls[0].init.credentials, "include");
  assert.equal(hasRecordedAccountParticipation("user-1", "evt-1"), true);

  const again = await recordAccountParticipationAfterAcceptedVote({
    isAuthed: true,
    userId: "user-1",
    pollId: "poll-2",
    voterSessionId: "sess-1",
    eventId: "evt-1",
  });
  assert.equal(again, true);
  assert.equal(calls.length, 1);
});

await testAsync("échec d’enregistrement : pas de succès mémorisé", async () => {
  installSessionStorage();
  globalThis.fetch = async () => ({
    ok: false,
    status: 500,
    json: async () => ({}),
  });
  const failedHttp = await recordAccountParticipationAfterAcceptedVote({
    isAuthed: true,
    userId: "user-1",
    pollId: "poll-1",
    voterSessionId: "sess-1",
    eventId: "evt-1",
  });
  assert.equal(failedHttp, false);
  assert.equal(hasRecordedAccountParticipation("user-1", "evt-1"), false);

  globalThis.fetch = async () => {
    throw new Error("network");
  };
  const failedNet = await recordAccountParticipationAfterAcceptedVote({
    isAuthed: true,
    userId: "user-1",
    pollId: "poll-1",
    voterSessionId: "sess-1",
    eventId: "evt-1",
  });
  assert.equal(failedNet, false);
  assert.equal(hasRecordedAccountParticipation("user-1", "evt-1"), false);
});

await testAsync("preuve refusée : pas de mémoire de succès", async () => {
  installSessionStorage();
  globalThis.fetch = async () => ({
    ok: false,
    status: 404,
    json: async () => ({ error: "Vote accepté introuvable." }),
  });
  const ok = await recordAccountParticipationAfterAcceptedVote({
    isAuthed: true,
    userId: "user-1",
    pollId: "poll-1",
    voterSessionId: "sess-faux",
    eventId: "evt-1",
  });
  assert.equal(ok, false);
  assert.equal(hasRecordedAccountParticipation("user-1", "evt-1"), false);
});

test("mémoire de session distincte par compte et événement", () => {
  installSessionStorage();
  markAccountParticipationRecorded("user-1", "evt-1");
  assert.equal(hasRecordedAccountParticipation("user-1", "evt-1"), true);
  assert.equal(hasRecordedAccountParticipation("user-1", "evt-2"), false);
  assert.equal(hasRecordedAccountParticipation("user-2", "evt-1"), false);
});

if (failed) process.exit(1);
console.log("\nTous les tests V1B Lot 2 UI OK");
