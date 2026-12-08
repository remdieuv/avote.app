/**
 * Lot 2A — analyse approfondie stats événementielles.
 * Exécution : node frontend/scripts/test-event-analytics-lot2a.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  buildGrandTrends,
  buildLot2aAnalyticsPayload,
  buildParticipantEngagement,
  buildParticipationExtremes,
  classifyEngagementCategory,
  filterRelevantSegments,
  isProposedQuestion,
  LOT2A_MIN_VOTES_TREND,
} from "../lib/eventAnalyticsLot2a.js";
import {
  buildEventSynthesis,
  joinAnalyticsCsvRow,
  parseAnalyticsCsvRow,
} from "../lib/eventAnalyticsDashboard.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const repo = join(root, "..");
const require = createRequire(import.meta.url);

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

function readFront(rel) {
  return readFileSync(join(root, rel), "utf8");
}

const page = readFront("app/admin/event/[eventId]/analytics/page.jsx");
const helpersFe = readFront("lib/eventAnalyticsLot2a.js");
const helpersBe = readFileSync(
  join(repo, "backend/lib/eventAnalyticsLot2a.js"),
  "utf8",
);
const server = readFileSync(join(repo, "backend/server.js"), "utf8");
const csvExport = server.includes("analytics/v2/export.csv")
  ? server.slice(
      server.indexOf('app.get("/events/:eventId/analytics/v2/export.csv"'),
      server.indexOf('app.get("/events/:eventId/analytics/v2/export.csv"') + 3500,
    )
  : "";

await test("01 — 0 part. / 0 vote / 1 Q proposée", () => {
  const eng = buildParticipantEngagement({
    proposedCount: 1,
    participantsUnique: 0,
    answeredHistogram: [],
  });
  assert.equal(eng.avgQuestionsAnswered, 0);
  assert.equal(eng.completeParticipationRatePct, 0);
  assert.equal(eng.reliable, false);
  assert.ok(eng.reliabilityNotes.some((n) => /Aucun participant/i.test(n)));
  assert.equal(eng.abandonmentClaimed, false);
  assert.deepEqual(
    eng.categories.map((c) => c.participants),
    [0, 0, 0],
  );
});

await test("01 — partielle / complète / multi=1 Q", () => {
  assert.equal(classifyEngagementCategory(3, 3), "all");
  assert.equal(classifyEngagementCategory(2, 3), "over_half");
  assert.equal(classifyEngagementCategory(1, 3), "half_or_less");
  // 4 participants : 2 complets, 1 >½, 1 ≤½ — answered histogram (multi déjà 1 Q côté SQL)
  const eng = buildParticipantEngagement({
    proposedCount: 3,
    participantsUnique: 4,
    answeredHistogram: [
      { answered: 3, participants: 2 },
      { answered: 2, participants: 1 },
      { answered: 1, participants: 1 },
    ],
  });
  assert.equal(eng.categories.find((c) => c.id === "all")?.participants, 2);
  assert.equal(eng.categories.find((c) => c.id === "over_half")?.participants, 1);
  assert.equal(
    eng.categories.find((c) => c.id === "half_or_less")?.participants,
    1,
  );
  assert.equal(eng.completeParticipationRatePct, 50);
  assert.equal(eng.avgQuestionsAnswered, 2.25);
  assert.equal(eng.reliable, true);
});

await test("01 — Q effectivement proposées + indication non fiable", () => {
  assert.equal(isProposedQuestion({ status: "DRAFT", voteCount: 0 }), false);
  assert.equal(isProposedQuestion({ status: "SCHEDULED", voteCount: 0 }), false);
  assert.equal(isProposedQuestion({ status: "CLOSED", voteCount: 0 }), true);
  assert.equal(isProposedQuestion({ status: "DRAFT", voteCount: 2 }), true);
  const eng = buildParticipantEngagement({
    proposedCount: 0,
    participantsUnique: 5,
    answeredHistogram: [{ answered: 1, participants: 5 }],
  });
  assert.equal(eng.reliable, false);
  assert.ok(eng.reliabilityNotes.some((n) => /non fiable/i.test(n)));
});

await test("02 — max/min/écart/ex æquo + même taux → 1 obs", () => {
  const equal = buildParticipationExtremes([
    { id: "a", label: "Alpha", order: 0, responseRatePct: 40 },
    { id: "b", label: "Beta", order: 1, responseRatePct: 40 },
  ]);
  assert.equal(equal.allRatesEqual, true);
  assert.equal(equal.observations.length, 1);
  assert.match(equal.observations[0], /même taux/);

  const spread = buildParticipationExtremes([
    { id: "a", label: "Alpha", order: 0, responseRatePct: 80 },
    { id: "b", label: "Beta", order: 1, responseRatePct: 20 },
    { id: "c", label: "Gamma", order: 2, responseRatePct: 80 },
  ]);
  assert.equal(spread.max.length, 2);
  assert.match(spread.observations.join(" "), /ex æquo/);
  assert.match(spread.observations.join(" "), /Alpha/);
  assert.equal(spread.gapPct, 60);
  assert.equal(spread.avgRatePct, 60);
  assert.equal(spread.abandonmentClaimed, false);
});

await test("03 — grandes tendances consensus / partagé / égalités / seuils", () => {
  const mk = (id, order, type, votes, opts) => ({
    id,
    order,
    type,
    label: `Q${order + 1}`,
    voteCount: votes,
    options: opts.map((o, i) => ({
      id: `${id}-o${i}`,
      label: o.l,
      order: i,
      voteCount: o.n,
    })),
  });
  const trends = buildGrandTrends(
    [
      mk("s1", 0, "single", 10, [
        { l: "Oui", n: 9 },
        { l: "Non", n: 1 },
      ]),
      mk("s2", 1, "quiz", 10, [
        { l: "A", n: 5 },
        { l: "B", n: 5 },
      ]),
      mk("m1", 2, "multiple", 20, [
        { l: "X", n: 15 },
        { l: "Y", n: 5 },
      ]),
      mk("s3", 3, "single", 2, [
        { l: "Oui", n: 2 },
        { l: "Non", n: 0 },
      ]),
    ],
    { minVotes: LOT2A_MIN_VOTES_TREND },
  );
  assert.equal(trends.percentBase, "votes");
  assert.equal(trends.strongestConsensus[0]?.id, "s1");
  assert.equal(trends.mostShared[0]?.id, "s2");
  assert.ok(trends.reliabilityNotes.some((n) => /multiple/i.test(n)));
  assert.ok(trends.reliabilityNotes.some((n) => /moins de 5 votes/i.test(n)));
  assert.doesNotMatch(trends.observations.join(" "), /recommand/);
});

await test("03 — bases % différentes non mélangées + types compatibles", () => {
  const onlyMulti = buildGrandTrends([
    {
      id: "m",
      order: 0,
      type: "multiple",
      voteCount: 30,
      options: [
        { label: "A", voteCount: 20 },
        { label: "B", voteCount: 10 },
      ],
    },
  ]);
  assert.equal(onlyMulti.reliable, false);
  assert.equal(onlyMulti.strongestConsensus.length, 0);
});

await test("04 — types pertinents only (segments)", () => {
  const filtered = filterRelevantSegments([
    { type: "single", questions: 2 },
    { type: "multiple", questions: 1 },
    { type: "quiz", questions: 1 },
    { type: "lead", questions: 1 },
    { type: "contest", questions: 1 },
    { type: "word_cloud", questions: 3 },
    { type: "single", questions: 0 },
  ]);
  assert.deepEqual(
    filtered.map((s) => s.type),
    ["single", "multiple", "quiz", "lead", "contest"],
  );
});

await test("05 — sélection vide + payload lot2a", () => {
  const empty = buildLot2aAnalyticsPayload({ emptySelection: true });
  assert.equal(empty.emptySelection, true);
  assert.ok(empty.notes[0]);
  assert.match(page, /eventV2Data/);
  assert.match(page, /Sélection vide/);
  assert.match(page, /Engagement des participants/);
  assert.match(page, /Grandes tendances/);
  // Participation / overview restent sur eventV2 (pas analysisData filtré)
  assert.match(page, /timelineSeries=\{eventTimelineSeries\}/);
  assert.match(page, /lot2a=\{eventLot2a\}/);
  assert.match(page, /lot2a=\{analysisLot2a\}/);
});

await test("05 — dénominateurs cohérents engagement", () => {
  const eng = buildParticipantEngagement({
    proposedCount: 4,
    participantsUnique: 10,
    answeredHistogram: [
      { answered: 4, participants: 4 },
      { answered: 1, participants: 6 },
    ],
  });
  const sumPct = eng.categories.reduce((a, c) => a + c.pct, 0);
  assert.ok(Math.abs(sumPct - 100) < 0.2);
  const sumN = eng.categories.reduce((a, c) => a + c.participants, 0);
  assert.equal(sumN, 10);
});

await test("06 — présentation compacte violette + factuel (source)", () => {
  assert.match(page, /EngagementPanel/);
  assert.match(page, /Lot2aObservations/);
  assert.match(page, /#7c3aed|#faf5ff|#5b21b6/);
  assert.doesNotMatch(page, /recommandation IA|ChatGPT|OpenAI/i);
  assert.equal(
    buildParticipantEngagement({
      proposedCount: 1,
      participantsUnique: 1,
      answeredHistogram: [{ answered: 1, participants: 1 }],
    }).abandonmentClaimed,
    false,
  );
  // Autorisé : mention explicite « pas d’abandon sans preuve » ; interdit : allégation d’abandon.
  assert.match(page, /Pas d’abandon sans preuve|pas d'abandon sans preuve/i);
  assert.doesNotMatch(page, /taux d[’']abandon|participants ont abandonné/i);
});

await test("07 — calculs centralisés FE+BE, CSV inchangé", () => {
  assert.match(helpersFe, /buildParticipantEngagement/);
  assert.match(helpersFe, /buildGrandTrends/);
  assert.match(helpersFe, /buildLot2aAnalyticsPayload/);
  assert.match(helpersBe, /fetchAnsweredQuestionsHistogram/);
  assert.match(helpersBe, /buildLot2aAnalyticsPayload/);
  assert.match(server, /lot2a/);
  assert.match(server, /fetchAnsweredQuestionsHistogram/);
  // CSV v2 : pas de colonnes lot2a injectées
  assert.doesNotMatch(csvExport, /lot2a|Engagement des participants/);
  const row = joinAnalyticsCsvRow(["a", "b;c", 'd"e']);
  assert.equal(parseAnalyticsCsvRow(row).length, 3);
});

await test("React réel — panneau engagement (renderToString)", () => {
  function EngagementSmoke({ engagement }) {
    const cats = engagement.categories;
    return React.createElement(
      "section",
      { "data-testid": "engagement" },
      React.createElement("h2", null, "Engagement des participants"),
      React.createElement(
        "p",
        null,
        `${engagement.avgQuestionsAnswered} · ${engagement.completeParticipationRatePct}%`,
      ),
      cats.map((c) =>
        React.createElement(
          "div",
          { key: c.id },
          `${c.label}: ${c.participants} · ${c.pct}%`,
        ),
      ),
    );
  }
  const eng = buildParticipantEngagement({
    proposedCount: 2,
    participantsUnique: 2,
    answeredHistogram: [
      { answered: 2, participants: 1 },
      { answered: 1, participants: 1 },
    ],
  });
  const html = renderToString(
    React.createElement(EngagementSmoke, { engagement: eng }),
  );
  assert.match(html, /Engagement des participants/);
  assert.match(html, /Toutes les questions/);
  assert.match(html, /1 · 50/);
});

await test("Non-régression — 4 onglets + synthèse Lot1 + mini-site charts", () => {
  assert.match(page, /Vue d'ensemble/);
  assert.match(page, /Participation/);
  assert.match(page, /Résultats/);
  assert.match(page, /Analyse/);
  const tabIds = [...page.matchAll(/\{ id: "([^"]+)", label:/g)].map((m) => m[1]);
  assert.deepEqual(tabIds, ["overview", "participation", "results", "analysis"]);
  const syn = buildEventSynthesis({
    summary: { participantsUnique: 1, totalVotes: 1, questionsCount: 1 },
    questions: [{ label: "Solo", order: 0, responseRatePct: 100 }],
  });
  assert.equal(syn.length, 1);
  const charts = readFront("components/minisite/MiniSiteResultsCharts.jsx");
  assert.match(charts, /layout === "dashboard"/);
  assert.match(page, /layout="dashboard"/);
});

await test("API — orga only + pas de dump réponses FE + Prisma inchangé", () => {
  assert.match(server, /buildLot2aAnalyticsPayload/);
  assert.match(server, /assertEventOwnedBy/);
  assert.match(helpersBe, /COUNT\(DISTINCT v\."pollId"\)/);
  assert.match(helpersBe, /GROUP BY per\."answered"/);
  assert.doesNotMatch(helpersBe, /voterSessionId.*res\.json|res\.json.*voterSessionId/);
  assert.doesNotMatch(server, /prisma\.\$executeRaw.*CREATE|prisma migrate/);
  // Unique / multi / quiz couverts dans normalize
  assert.match(helpersBe, /MULTIPLE_CHOICE/);
  assert.match(helpersBe, /QUIZ/);
});

await test("Backend module CJS chargeable (sans Prisma runtime)", () => {
  const mod = require(join(repo, "backend/lib/eventAnalyticsLot2a.js"));
  assert.equal(typeof mod.buildParticipantEngagement, "function");
  assert.equal(typeof mod.fetchAnsweredQuestionsHistogram, "function");
  const eng = mod.buildParticipantEngagement({
    proposedCount: 1,
    participantsUnique: 1,
    answeredHistogram: [{ answered: 1, participants: 1 }],
  });
  assert.equal(eng.categories[0].participants, 1);
});

console.log(failed === 0 ? "\nTous les tests Lot 2A OK." : `\n${failed} test(s) en échec.`);
process.exit(failed === 0 ? 0 : 1);
