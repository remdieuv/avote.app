/**
 * Lot 1 — Tableau de bord organisateur : calculs, période Paris, exclusion TEST, CSV, readonly.
 * Exécution : npm run test:account-dashboard-lot1
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const {
  parseParisDayStart,
  parseParisDayEnd,
  parisMonthKey,
  resolveAccountAnalyticsRange,
  averageParticipationPct,
  contactCollectionPct,
  computeAccountAnalyticsPayload,
  toReadonlyAccountAnalyticsPayload,
  ACCOUNT_ANALYTICS_TZ,
} = require(join(__dirname, "../lib/accountAnalytics.js"));
const {
  buildAccountAnalyticsCsv,
} = require(join(__dirname, "../lib/accountAnalyticsExportCsv.js"));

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

test("fuseau Europe/Paris", () => {
  assert.equal(ACCOUNT_ANALYTICS_TZ, "Europe/Paris");
});

test("bornes jour Paris — été (CEST UTC+2)", () => {
  const start = parseParisDayStart("2026-07-01");
  const end = parseParisDayEnd("2026-07-01");
  assert.ok(start);
  assert.ok(end);
  assert.equal(start.toISOString(), "2026-06-30T22:00:00.000Z");
  assert.equal(end.toISOString(), "2026-07-01T21:59:59.999Z");
});

test("bornes jour Paris — hiver (CET UTC+1)", () => {
  const start = parseParisDayStart("2026-01-15");
  assert.equal(start.toISOString(), "2026-01-14T23:00:00.000Z");
});

test("parisMonthKey respecte Paris", () => {
  // 2026-07-01 00:30 Paris = 2026-06-30 22:30 UTC → mois 2026-07
  assert.equal(parisMonthKey(new Date("2026-06-30T22:30:00.000Z")), "2026-07");
});

test("presets période", () => {
  const now = new Date("2026-03-10T12:00:00.000Z");
  const month = resolveAccountAnalyticsRange("month", "", "", now);
  assert.equal(month.preset, "month");
  assert.equal(month.fromYmd, "2026-03-01");
  assert.equal(month.toYmd, "2026-03-31");
  const all = resolveAccountAnalyticsRange("all", "", "", now);
  assert.equal(all.preset, "all");
  assert.equal(all.from, null);
  assert.equal(all.to, null);
});

test("taux participation = moyenne des taux question (Stats event)", () => {
  // 2 questions, 10 participants event : Q1=5 → 50%, Q2=2 → 20% → moy 35%
  assert.equal(
    averageParticipationPct([{ participants: 5 }, { participants: 2 }], 10),
    35,
  );
  assert.equal(averageParticipationPct([], 10), 0);
  assert.equal(averageParticipationPct([{ participants: 3 }], 0), 0);
});

test("taux collecte = sessions collecte / union vote∪collecte", () => {
  assert.equal(contactCollectionPct(127, 3110), 4.1);
  assert.equal(contactCollectionPct(1, 0), 0);
  // Avec union, numérateur ⊆ dénominateur → ≤ 100 % en pratique
  assert.equal(contactCollectionPct(2, 4), 50);
  assert.equal(contactCollectionPct(3, 3), 100);
});

test("agrégats — participants cumulés + exclusion logique TEST côté caller", () => {
  const payload = computeAccountAnalyticsPayload({
    events: [
      {
        id: "e1",
        title: "A",
        createdAt: "2026-04-01T10:00:00.000Z",
        polls: [
          { id: "p1", type: "SINGLE" },
          { id: "p2", type: "MULTIPLE_CHOICE" },
        ],
      },
      {
        id: "e2",
        title: "B",
        createdAt: "2026-05-01T10:00:00.000Z",
        polls: [{ id: "p3", type: "QUIZ" }],
      },
    ],
    votes: [
      { pollId: "p1", voterSessionId: "s1", createdAt: "2026-04-02T10:00:00.000Z" },
      { pollId: "p1", voterSessionId: "s2", createdAt: "2026-04-02T11:00:00.000Z" },
      { pollId: "p2", voterSessionId: "s1", createdAt: "2026-04-03T10:00:00.000Z" },
      // même session sur e2 → cumul +1 (pas de dédup transverse)
      { pollId: "p3", voterSessionId: "s1", createdAt: "2026-05-02T10:00:00.000Z" },
      { pollId: "p3", voterSessionId: "s3", createdAt: "2026-05-02T11:00:00.000Z" },
    ],
    leads: [
      { eventId: "e1", voterSessionId: "s1", createdAt: "2026-04-04T10:00:00.000Z" },
      { eventId: "e1", voterSessionId: "s2", createdAt: "2026-04-05T10:00:00.000Z" },
    ],
    eventOptions: [
      { id: "e1", title: "A", createdAt: "2026-04-01T10:00:00.000Z" },
      { id: "e2", title: "B", createdAt: "2026-05-01T10:00:00.000Z" },
    ],
  });

  assert.equal(payload.summary.totalEvents, 2);
  assert.equal(payload.summary.totalVotes, 5);
  // e1: s1,s2 = 2 ; e2: s1,s3 = 2 → cumul 4
  assert.equal(payload.summary.totalParticipants, 4);
  assert.equal(payload.summary.totalContacts, 2);
  // e1 scope=2 (s1,s2), e2 scope=2 (s1,s3) → total scope 4 ; contactParticipants 2 → 50 %
  assert.equal(payload.summary.avgCollectionPct, 50);
  assert.ok(payload.activityEvolution.length >= 1);
  assert.ok(payload.questionTypeAnalysis.some((x) => x.type === "single"));
  assert.equal(payload.events.length, 2);
  // Pas de bestPerformer
  assert.equal("bestPerformer" in payload, false);
});

test("participants par type — cumul par event+type (pas de dédup transverse)", () => {
  // Cas type prod : 2 events, même session sur les deux, 1 question single chacun,
  // 100 % participation → participants type single = 2 (pas 1).
  const payload = computeAccountAnalyticsPayload({
    events: [
      {
        id: "e1",
        title: "A",
        createdAt: "2026-04-01T10:00:00.000Z",
        polls: [{ id: "p1", type: "SINGLE" }],
      },
      {
        id: "e2",
        title: "B",
        createdAt: "2026-05-01T10:00:00.000Z",
        polls: [{ id: "p2", type: "SINGLE" }],
      },
    ],
    votes: [
      { pollId: "p1", voterSessionId: "shared", createdAt: "2026-04-02T10:00:00.000Z" },
      { pollId: "p1", voterSessionId: "a2", createdAt: "2026-04-02T11:00:00.000Z" },
      { pollId: "p1", voterSessionId: "a3", createdAt: "2026-04-02T12:00:00.000Z" },
      { pollId: "p1", voterSessionId: "a4", createdAt: "2026-04-02T13:00:00.000Z" },
      { pollId: "p1", voterSessionId: "a5", createdAt: "2026-04-02T14:00:00.000Z" },
      { pollId: "p1", voterSessionId: "a6", createdAt: "2026-04-02T15:00:00.000Z" },
      { pollId: "p1", voterSessionId: "a7", createdAt: "2026-04-02T16:00:00.000Z" },
      { pollId: "p1", voterSessionId: "a8", createdAt: "2026-04-02T17:00:00.000Z" },
      { pollId: "p1", voterSessionId: "a9", createdAt: "2026-04-02T18:00:00.000Z" },
      { pollId: "p1", voterSessionId: "a10", createdAt: "2026-04-02T19:00:00.000Z" },
      // 6 sessions déjà vues sur e1 + 4 nouvelles → cumul KPI 20 si e2 a 10
      { pollId: "p2", voterSessionId: "shared", createdAt: "2026-05-02T10:00:00.000Z" },
      { pollId: "p2", voterSessionId: "a2", createdAt: "2026-05-02T11:00:00.000Z" },
      { pollId: "p2", voterSessionId: "a3", createdAt: "2026-05-02T12:00:00.000Z" },
      { pollId: "p2", voterSessionId: "a4", createdAt: "2026-05-02T13:00:00.000Z" },
      { pollId: "p2", voterSessionId: "a5", createdAt: "2026-05-02T14:00:00.000Z" },
      { pollId: "p2", voterSessionId: "a6", createdAt: "2026-05-02T15:00:00.000Z" },
      { pollId: "p2", voterSessionId: "b7", createdAt: "2026-05-02T16:00:00.000Z" },
      { pollId: "p2", voterSessionId: "b8", createdAt: "2026-05-02T17:00:00.000Z" },
      { pollId: "p2", voterSessionId: "b9", createdAt: "2026-05-02T18:00:00.000Z" },
      { pollId: "p2", voterSessionId: "b10", createdAt: "2026-05-02T19:00:00.000Z" },
    ],
    leads: [],
  });
  assert.equal(payload.summary.totalEvents, 2);
  assert.equal(payload.summary.totalParticipants, 20);
  assert.equal(payload.summary.totalVotes, 20);
  const single = payload.questionTypeAnalysis.find((x) => x.type === "single");
  assert.ok(single);
  // Avant fix : Set global session → 14 ; attendu : 20 (10+10)
  assert.equal(single.participants, 20);
  assert.equal(single.avgParticipationPct, 100);
});

test("plusieurs collectes même participant → contacts++, taux sur distinct session", () => {
  const payload = computeAccountAnalyticsPayload({
    events: [
      {
        id: "e1",
        title: "Multi",
        createdAt: "2026-04-01T10:00:00.000Z",
        polls: [
          { id: "p1", type: "SINGLE" },
          { id: "p2", type: "LEAD", leadEnabled: true },
          { id: "p3", type: "CONTEST_ENTRY" },
        ],
      },
    ],
    votes: [
      { pollId: "p1", voterSessionId: "s1", createdAt: "2026-04-02T10:00:00.000Z" },
      { pollId: "p1", voterSessionId: "s2", createdAt: "2026-04-02T11:00:00.000Z" },
      { pollId: "p1", voterSessionId: "s3", createdAt: "2026-04-02T12:00:00.000Z" },
      { pollId: "p1", voterSessionId: "s4", createdAt: "2026-04-02T13:00:00.000Z" },
    ],
    leads: [
      // 3 collectes pour s1 (multi-questions) + 1 pour s2
      { eventId: "e1", voterSessionId: "s1", createdAt: "2026-04-03T10:00:00.000Z" },
      { eventId: "e1", voterSessionId: "s1", createdAt: "2026-04-03T11:00:00.000Z" },
      { eventId: "e1", voterSessionId: "s1", createdAt: "2026-04-03T12:00:00.000Z" },
      { eventId: "e1", voterSessionId: "s2", createdAt: "2026-04-03T13:00:00.000Z" },
    ],
  });
  const row = payload.events[0];
  assert.equal(row.contactsCount, 4);
  assert.equal(row.contactParticipants, 2);
  assert.equal(row.participants, 4);
  assert.equal(row.collectionScope, 4);
  // 2 / 4 = 50 % — pas 4/4
  assert.equal(row.collectionPct, 50);
  assert.equal(payload.summary.totalContacts, 4);
  assert.equal(payload.summary.avgCollectionPct, 50);
});

test("collecte sans vote — dénominateur = union vote∪collecte (taux ≤ 100 %)", () => {
  const payload = computeAccountAnalyticsPayload({
    events: [
      {
        id: "e1",
        title: "Lead only",
        createdAt: "2026-04-01T10:00:00.000Z",
        polls: [
          { id: "p1", type: "SINGLE" },
          { id: "p2", type: "LEAD", leadEnabled: true },
        ],
      },
    ],
    votes: [
      { pollId: "p1", voterSessionId: "v1", createdAt: "2026-04-02T10:00:00.000Z" },
      { pollId: "p1", voterSessionId: "v2", createdAt: "2026-04-02T11:00:00.000Z" },
    ],
    leads: [
      // Session qui a collecté sans voter dans la période
      { eventId: "e1", voterSessionId: "lead-only", createdAt: "2026-04-03T10:00:00.000Z" },
      { eventId: "e1", voterSessionId: "v1", createdAt: "2026-04-03T11:00:00.000Z" },
    ],
  });
  const row = payload.events[0];
  assert.equal(row.participants, 2); // KPI Participants = votes uniquement
  assert.equal(row.contactsCount, 2); // total collectes
  assert.equal(row.contactParticipants, 2); // lead-only + v1
  assert.equal(row.collectionScope, 3); // v1, v2, lead-only
  // 2 / 3 ≈ 66,7 % — plus de > 100 %
  assert.equal(row.collectionPct, 66.7);
  assert.equal(payload.summary.totalParticipants, 2);
  assert.equal(payload.summary.totalContacts, 2);
  assert.equal(payload.summary.avgCollectionPct, 66.7);
});

test("CSV aligné sur contacts/participation", () => {
  const payload = computeAccountAnalyticsPayload({
    events: [
      {
        id: "e1",
        title: 'Soirée "test";',
        createdAt: "2026-04-01T10:00:00.000Z",
        polls: [{ id: "p1", type: "SINGLE" }],
      },
    ],
    votes: [
      { pollId: "p1", voterSessionId: "s1", createdAt: "2026-04-02T10:00:00.000Z" },
    ],
    leads: [],
  });
  const csv = buildAccountAnalyticsCsv(payload);
  assert.match(csv.body, /^\ufeff/);
  assert.match(
    csv.body,
    /Événement;Date;Questions;Participants;Votes;Contacts;Taux participation \(%\);Taux collecte \(%\)/,
  );
  assert.doesNotMatch(csv.body, /event_id|lead_conversion|contact_participants/);
  assert.match(csv.body, /Soirée ""test"";/);
});

test("readonly — pas de PII / pas d’options events", () => {
  const payload = computeAccountAnalyticsPayload({
    events: [
      {
        id: "e1",
        title: "Public",
        createdAt: "2026-04-01T10:00:00.000Z",
        polls: [{ id: "p1", type: "LEAD", leadEnabled: true }],
      },
    ],
    votes: [],
    leads: [
      { eventId: "e1", voterSessionId: "s1", createdAt: "2026-04-02T10:00:00.000Z" },
    ],
    eventOptions: [{ id: "e1", title: "Public", createdAt: "2026-04-01T10:00:00.000Z" }],
  });
  const ro = toReadonlyAccountAnalyticsPayload(payload);
  const blob = JSON.stringify(ro);
  assert.doesNotMatch(blob, /email|phone|firstName|lastName|eventOptions/i);
  assert.equal(ro.summary.totalContacts, 1);
  assert.ok(Array.isArray(ro.events));
});

test("périodes cohérentes — votes et leads filtrés sur createdAt (même range)", () => {
  const src = readFileSync(join(__dirname, "../lib/accountAnalytics.js"), "utf8");
  assert.match(src, /const voteWhere = \{/);
  assert.match(src, /const leadWhere = \{/);
  assert.match(src, /pollId: \{ in: pollIds \},\s*\n\s*\.\.\.\(from \|\| to/);
  assert.match(src, /eventId: \{ in: eventIds \},\s*\n\s*\.\.\.\(from \|\| to/);
  assert.match(src, /isLiveConsumed:\s*true/);
  // Events listés hors filtre createdAt (activité = votes/leads).
  assert.match(
    src,
    /where: \{\s*\n\s*userId,\s*\n\s*isLiveConsumed: true,\s*\n\s*\.\.\.\(eventId \? \{ id: eventId \} : \{\}\),\s*\n\s*\}/,
  );
});

test("server.js — routes mutualisées + garde-fous", () => {
  const src = readFileSync(join(__dirname, "../server.js"), "utf8");
  assert.match(src, /require\("\.\/lib\/accountAnalytics"\)/);
  assert.match(src, /accountAnalyticsShareLimiter/);
  assert.match(src, /timingSafeEqual/);
  assert.match(src, /toReadonlyAccountAnalyticsPayload/);
  assert.match(src, /excludeTestEvents:\s*true/);
  assert.match(src, /isLiveConsumed:\s*true/);
  assert.match(src, /encryptShareToken/);
  assert.match(src, /decryptShareToken/);
  assert.match(src, /app\.delete\("\/analytics\/account\/share-links\/:shareId"/);
  assert.match(src, /app\.delete\("\/analytics\/account\/share-links"/);
  assert.match(src, /tokenEnc/);
  assert.doesNotMatch(src, /async function buildAccountAnalyticsPayload\(userId/);
});

test("période active — n’inclut que les events avec activité (≥1 vote ou ≥1 collecte)", () => {
  const from = parseParisDayStart("2026-03-04");
  const to = parseParisDayEnd("2026-03-10");
  const payload = computeAccountAnalyticsPayload({
    events: [
      {
        id: "active",
        title: "Actif",
        createdAt: "2026-01-01T10:00:00.000Z",
        polls: [{ id: "p1", type: "SINGLE" }],
      },
      {
        id: "silent",
        title: "Sans activité période",
        createdAt: "2026-02-01T10:00:00.000Z",
        polls: [{ id: "p2", type: "SINGLE" }],
      },
      {
        id: "lead-only",
        title: "Collecte seule",
        createdAt: "2026-02-15T10:00:00.000Z",
        polls: [{ id: "p3", type: "LEAD", leadEnabled: true }],
      },
    ],
    // Votes/leads déjà bornés à la période côté caller (comme buildAccountAnalyticsPayload)
    votes: [
      { pollId: "p1", voterSessionId: "s1", createdAt: "2026-03-05T10:00:00.000Z" },
      { pollId: "p1", voterSessionId: "s2", createdAt: "2026-03-06T10:00:00.000Z" },
    ],
    leads: [
      { eventId: "lead-only", voterSessionId: "c1", createdAt: "2026-03-07T10:00:00.000Z" },
    ],
    requireActivityInPeriod: true,
    range: {
      from,
      to,
      fromYmd: "2026-03-04",
      toYmd: "2026-03-10",
      preset: "7d",
    },
    eventOptions: [
      { id: "active", title: "Actif", createdAt: "2026-01-01T10:00:00.000Z" },
      { id: "silent", title: "Sans activité période", createdAt: "2026-02-01T10:00:00.000Z" },
      { id: "lead-only", title: "Collecte seule", createdAt: "2026-02-15T10:00:00.000Z" },
    ],
  });
  assert.equal(payload.summary.totalEvents, 2);
  assert.equal(payload.summary.totalParticipants, 2);
  assert.equal(payload.summary.totalVotes, 2);
  assert.equal(payload.summary.totalContacts, 1);
  assert.ok(payload.events.every((e) => e.id !== "silent"));
  assert.equal(payload.activityGranularity, "day");
  assert.equal(payload.activityEvolution.length, 7);
  assert.ok(payload.activityEvolution.every((r) => typeof r.period === "string"));
  // Jours sans activité à 0 (pas omis)
  assert.ok(payload.activityEvolution.some((r) => r.votes === 0 && r.contacts === 0));
  assert.equal(payload.eventOptions.length, 3);
  assert.match(payload.scope.periodLabel, /7 derniers jours/);
});

test("sans filtre temporel — events LIVE sans activité restent listés", () => {
  const payload = computeAccountAnalyticsPayload({
    events: [
      {
        id: "empty",
        title: "Vide",
        createdAt: "2026-01-01T10:00:00.000Z",
        polls: [{ id: "p1", type: "SINGLE" }],
      },
    ],
    votes: [],
    leads: [],
    requireActivityInPeriod: false,
    range: { preset: "all" },
  });
  assert.equal(payload.summary.totalEvents, 1);
  assert.equal(payload.summary.totalVotes, 0);
  assert.equal(payload.scope.periodLabel, "Toutes les périodes");
});

if (failed) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll account-dashboard-lot1 tests passed.");
