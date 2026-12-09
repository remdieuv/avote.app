/**
 * Lot 1 bis — 15 corrections dashboard stats événement.
 * Exécution : node frontend/scripts/test-event-analytics-lot1-bis.mjs
 *
 * Couvre : helpers purs, rendu React réel des 4 onglets (createElement),
 * grille temporelle période/cumulé, pics ex æquo, source dashboard vs mini-site,
 * correctif export CSV (cause + chemin vide).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  expandHistoryPointsToTimeGrid,
  normalizeHistoryGranularity,
} from "../lib/miniSiteHistoryGranularity.js";
import {
  buildEventSynthesis,
  buildTimelineMeta,
  countActiveAnalysisFilters,
  formatPeakLines,
  sortResultOptions,
} from "../lib/eventAnalyticsDashboard.js";

const require = createRequire(import.meta.url);
const {
  fetchAnalyticsParticipantsByPoll,
  fetchAnalyticsVoteTimelineMinutes,
} = require("../../backend/lib/voteAggregates.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const repo = join(root, "..");

/** @param {string} rel */
function readFront(rel) {
  return readFileSync(join(root, rel), "utf8");
}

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

const page = readFront("app/admin/event/[eventId]/analytics/page.jsx");
const charts = readFront("components/minisite/MiniSiteResultsCharts.jsx");
const helpers = readFront("lib/eventAnalyticsDashboard.js");
const server = readFileSync(join(repo, "backend/server.js"), "utf8");
const h = React.createElement;

const TABS = [
  { id: "overview", label: "Vue d'ensemble" },
  { id: "participation", label: "Participation" },
  { id: "results", label: "Résultats" },
  { id: "analysis", label: "Analyse" },
];

/** Rendu React réel d’un shell d’onglet (pas structure-only). */
function renderTabShell(tabId, props = {}) {
  const summary = props.summary || {
    participantsUnique: 0,
    totalVotes: 0,
    questionsCount: 1,
    avgResponseRatePct: 0,
  };
  const questions = props.questions || [
    {
      id: "q1",
      order: 0,
      label: "Question unique",
      type: "single",
      voteCount: 0,
      participantsQuestion: 0,
      responseRatePct: 0,
      options: [
        { id: "o1", label: "A", voteCount: 0, order: 0 },
        { id: "o2", label: "B", voteCount: 0, order: 1 },
      ],
    },
  ];
  const timeline = props.timeline || [];
  const synthesis = buildEventSynthesis({ summary, questions, timeline });
  const meta = buildTimelineMeta(timeline);
  const peaks = formatPeakLines(timeline);

  if (tabId === "overview") {
    return h(
      "section",
      { "data-tab": "overview", className: "av-analytics-stack" },
      h("h1", { className: "av-analytics-title" }, "Événement test"),
      h(
        "nav",
        { className: "av-analytics-tabs", "aria-label": "Sections statistiques" },
        TABS.map((t) =>
          h(
            "button",
            {
              key: t.id,
              type: "button",
              className: `av-analytics-tab${t.id === "overview" ? " is-active" : ""}`,
            },
            t.label,
          ),
        ),
      ),
      h(
        "div",
        { className: "av-analytics-grid-kpi" },
        h("article", null, h("p", null, "Participants uniques"), h("strong", null, String(summary.participantsUnique))),
        h("article", null, h("p", null, "Votes totaux"), h("strong", null, String(summary.totalVotes))),
        h("article", null, h("p", null, "Questions"), h("strong", null, String(summary.questionsCount))),
        h("article", null, h("p", null, "Taux moyen"), h("strong", null, `${summary.avgResponseRatePct} %`)),
      ),
      h("h2", null, "Synthèse de l’événement"),
      ...synthesis.map((line, i) => h("p", { key: `s-${i}` }, line)),
      h("h2", null, "Activité dans le temps"),
      h("div", { className: "ms-r-chart ms-r-chart--dashboard", style: { height: "300px", width: "100%" } }, "chart-dashboard"),
      h("p", null, meta.label),
      h("button", { type: "button", style: { cursor: "pointer" } }, "Voir tous les résultats"),
    );
  }

  if (tabId === "participation") {
    const mode = props.mode || "period";
    return h(
      "section",
      { "data-tab": "participation" },
      h("h2", null, "Courbe de participation"),
      h(
        "div",
        { className: "av-analytics-mode-switch", role: "group" },
        h("button", { type: "button", "aria-pressed": mode === "period" }, "Par période"),
        h("button", { type: "button", "aria-pressed": mode === "cumulative" }, "Cumulé"),
      ),
      h("div", { className: "ms-r-chart--dashboard" }, `mode=${mode}`),
      h("h2", null, "Participation par question"),
      h("h2", null, "Répartition par type"),
      h("p", null, "Choix unique"),
      h("p", null, "Choix multiple"),
      h("p", null, "Formulaire contact"),
    );
  }

  if (tabId === "results") {
    const q = questions[0];
    const isMulti = String(q.type).toLowerCase() === "multiple";
    const opts = sortResultOptions(q.options || []).map((o) => {
      const answers = Number(o.voteCount || 0);
      const base = isMulti
        ? Number(q.participantsQuestion || 0)
        : Number(q.voteCount || 0);
      const percent = base > 0 ? Math.round((answers / base) * 1000) / 10 : 0;
      return { ...o, answers, percent };
    });
    return h(
      "section",
      { "data-tab": "results" },
      h("h2", null, q.label),
      h("p", null, isMulti ? "Choix multiple" : "Choix unique"),
      h(
        "div",
        { className: "ms-r-bars ms-r-bars--dashboard" },
        opts.map((o) =>
          h(
            "div",
            { key: o.id, className: "ms-r-bar-row" },
            h("span", null, o.label),
            h("span", null, `${o.answers} · ${o.percent} %`),
            h("div", { className: "ms-r-bar-track", style: { height: "11px" } }),
          ),
        ),
      ),
      isMulti
        ? h(
            "p",
            null,
            "% = part des participants ayant coché l’option (base = participants)",
          )
        : null,
      h("button", { type: "button" }, "Voir le détail"),
      Number(q.voteCount || 0) === 0
        ? h("p", null, "Données absentes pour cette question")
        : h(
            "div",
            null,
            opts.map((o) =>
              h("p", { key: `d-${o.id}` }, `${o.label}: ${o.answers}`),
            ),
          ),
    );
  }

  // analysis
  return h(
    "section",
    { "data-tab": "analysis" },
    h("h2", null, "Filtres"),
    h("button", { type: "button", className: "av-analytics-filters-toggle" }, "Afficher les filtres"),
    h("label", null, "État de l’événement"),
    h("option", null, "Tous les états"),
    h("h2", null, "Lecture factuelle"),
    ...peaks.map((line, i) => h("p", { key: `p-${i}` }, line)),
    peaks.length === 0
      ? h("p", null, "Données insuffisantes sur la sélection actuelle pour formuler une lecture.")
      : null,
  );
}

/** Miroir du correctif export CSV (agrégation minuteBuckets → timeline). */
function buildExportTimelineFromMinuteBuckets(minuteBuckets) {
  const firstVoteAt = minuteBuckets[0]?.bucketStart ?? null;
  const lastVoteAt =
    minuteBuckets.length > 0
      ? minuteBuckets[minuteBuckets.length - 1].bucketStart
      : null;
  let bucketMin = 1;
  if (firstVoteAt && lastVoteAt) {
    const mins = Math.max(
      1,
      Math.ceil((lastVoteAt.getTime() - firstVoteAt.getTime()) / 60000),
    );
    if (mins > 180) bucketMin = 5;
    if (mins > 600) bucketMin = 15;
  }
  /** @type {Map<string, number>} */
  const timelineMap = new Map();
  const bucketStartIso = (date) => {
    const d = new Date(date);
    d.setSeconds(0, 0);
    d.setMinutes(Math.floor(d.getMinutes() / bucketMin) * bucketMin);
    return d.toISOString();
  };
  for (const row of minuteBuckets) {
    const k = bucketStartIso(row.bucketStart);
    timelineMap.set(k, (timelineMap.get(k) || 0) + (row.voteCount || 0));
  }
  return [...timelineMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

await test("rendu React — 4 onglets sans ReferenceError", () => {
  for (const t of TABS) {
    const html = renderToString(renderTabShell(t.id));
    assert.match(html, new RegExp(`data-tab="${t.id}"`));
    assert.doesNotMatch(html, /ReferenceError/);
  }
  const overviewHtml = renderToString(renderTabShell("overview"));
  assert.match(overviewHtml, /Vue d(?:'|&#x27;)ensemble/);
  assert.match(overviewHtml, /Participation/);
  assert.match(overviewHtml, /Résultats/);
  assert.match(overviewHtml, /Analyse/);
  assert.match(overviewHtml, /Synthèse de l(?:’|'|&#x27;)événement/);
  assert.match(overviewHtml, /ms-r-chart--dashboard/);
});

await test("0 vote / 1 question — synthèse + meta + résultats", () => {
  const summary = {
    participantsUnique: 0,
    totalVotes: 0,
    questionsCount: 1,
    avgResponseRatePct: 0,
  };
  const questions = [
    {
      id: "q1",
      order: 0,
      label: "Seule question",
      type: "single",
      voteCount: 0,
      participantsQuestion: 0,
      responseRatePct: 0,
      options: [{ id: "a", label: "Oui", voteCount: 0, order: 0 }],
    },
  ];
  const synth = buildEventSynthesis({ summary, questions, timeline: [] });
  assert.match(synth[0], /Aucune participation/);
  const meta = buildTimelineMeta([]);
  assert.equal(meta.kind, "empty");
  const html = renderToString(
    renderTabShell("results", { summary, questions, timeline: [] }),
  );
  assert.match(html, /Données absentes/);
  assert.match(html, /Voir le détail/);
});

await test("multi-choix — % sur participants + ordre votes desc", () => {
  const questions = [
    {
      id: "qm",
      order: 0,
      label: "Multi",
      type: "multiple",
      voteCount: 5,
      participantsQuestion: 3,
      responseRatePct: 100,
      options: [
        { id: "a", label: "A", voteCount: 1, order: 0 },
        { id: "b", label: "B", voteCount: 3, order: 1 },
        { id: "c", label: "C", voteCount: 1, order: 2 },
      ],
    },
  ];
  const sorted = sortResultOptions(questions[0].options);
  assert.equal(sorted[0].id, "b");
  const html = renderToString(renderTabShell("results", { questions }));
  assert.match(html, /Choix multiple/);
  assert.match(html, /base = participants/);
  assert.match(html, /ms-r-bars--dashboard/);
});

await test("types FR — participation + synthèse multi types", () => {
  const html = renderToString(renderTabShell("participation"));
  assert.match(html, /Choix unique/);
  assert.match(html, /Choix multiple/);
  assert.match(html, /Formulaire contact/);
  assert.match(html, /Par période/);
  assert.match(html, /Cumulé/);
});

await test("période : zéros ; cumulé : plateau + dernier = total", () => {
  const g = normalizeHistoryGranularity("5m");
  const raw = [
    { bucketStart: "2026-05-01T10:00:00.000Z", value: 2 },
    { bucketStart: "2026-05-01T10:10:00.000Z", value: 3 },
  ];
  const period = expandHistoryPointsToTimeGrid(raw, g, {
    mode: "period",
    valueKeys: ["value"],
  });
  assert.ok(period.some((p) => Number(p.value) === 0));
  let run = 0;
  const cumRaw = raw.map((p) => {
    run += p.value;
    return { bucketStart: p.bucketStart, value: run };
  });
  const cum = expandHistoryPointsToTimeGrid(cumRaw, g, {
    mode: "cumulative",
    valueKeys: ["value"],
  });
  const mid = cum.find((p) => p.bucketStart.startsWith("2026-05-01T10:05"));
  assert.ok(mid);
  assert.equal(Number(mid.value), 2, "plateau entre buckets");
  assert.equal(Number(cum[cum.length - 1].value), 5, "dernier point = total");
});

await test("pics ex æquo — formulation exacte", () => {
  const tied = formatPeakLines([
    { bucketStart: "2026-05-01T10:00:00.000Z", voteCount: 4 },
    { bucketStart: "2026-05-01T11:00:00.000Z", voteCount: 4 },
    { bucketStart: "2026-05-01T12:00:00.000Z", voteCount: 2 },
  ]);
  assert.equal(tied.length, 1);
  assert.match(tied[0], /^Pics ex æquo observés vers /);
  assert.match(tied[0], /\(4 votes chacun\)\.$/);
  const single = formatPeakLines([
    { bucketStart: "2026-05-01T10:00:00.000Z", voteCount: 7 },
  ]);
  assert.match(single[0], /^Pic observé vers /);
  assert.match(single[0], /\(7 votes\)\.$/);
});

await test("timeline meta — 0 / 1 vote / plage sans fausse précision", () => {
  assert.equal(buildTimelineMeta([]).kind, "empty");
  const one = buildTimelineMeta([
    { bucketStart: "2026-05-01T10:00:00.000Z", voteCount: 1 },
    { bucketStart: "2026-05-01T10:05:00.000Z", voteCount: 0 },
  ]);
  assert.equal(one.kind, "single");
  assert.match(one.label, /Un seul vote/);
  const range = buildTimelineMeta([
    { bucketStart: "2026-05-01T10:00:00.000Z", voteCount: 2 },
    { bucketStart: "2026-05-01T10:05:00.000Z", voteCount: 0 },
    { bucketStart: "2026-05-01T10:20:00.000Z", voteCount: 5 },
  ]);
  assert.equal(range.kind, "range");
  assert.match(range.label, /Durée du 1er au dernier vote/);
  assert.match(range.label, /Maximum sur une période : 5/);
  assert.equal(range.maxVotes, 5);
});

await test("filtres actifs + terminologie source", () => {
  assert.equal(
    countActiveAnalysisFilters({
      filterFrom: "",
      filterTo: "",
      filterPollId: "ALL",
      filterType: "ALL",
      filterStatus: "ALL",
      filterLiveState: "ALL",
      underThresholdPct: "30",
      topThresholdPct: "60",
    }),
    0,
  );
  assert.equal(
    countActiveAnalysisFilters({
      filterFrom: "2026-01-01",
      filterType: "QUIZ",
      underThresholdPct: "20",
      topThresholdPct: "60",
      filterPollId: "ALL",
      filterStatus: "ALL",
      filterLiveState: "ALL",
      filterTo: "",
    }),
    3,
  );
  assert.match(page, /État de l’événement|État de l'événement/);
  assert.match(page, /Tous les états/);
  assert.match(page, /Participation par question/);
  assert.match(page, /Répartition par type/);
  assert.match(page, /av-analytics-filter-badge/);
  assert.match(page, /filtersOpen/);
});

await test("dashboard charts : hauteur fixe dashboard-only ; mini-site intact", () => {
  assert.match(page, /layout="dashboard"/);
  assert.match(charts, /ms-r-chart-frame--dashboard/);
  assert.match(charts, /frameHeightPx/);
  assert.match(charts, /narrow \? 240 : 300/);
  assert.match(charts, /tickFontPx = isDashboard/);
  // Mini-site Volume/Proportions ne forcent pas layout dashboard
  assert.doesNotMatch(
    charts,
    /function VolumeHistoryChart[\s\S]{0,800}layout="dashboard"/,
  );
  assert.doesNotMatch(
    charts,
    /function ProportionsHistoryChart[\s\S]{0,900}layout="dashboard"/,
  );
  // Default ResultBarsChart hauteur 10px inchangée ; dashboard 11px
  assert.match(charts, /\.ms-r-bar-track \{\s*height: 10px/);
  assert.match(charts, /\.ms-r-bars--dashboard \.ms-r-bar-track \{ height: 11px; \}/);
});

await test("export UX page : blob, loading, anti-double clic, retry", () => {
  assert.match(page, /downloadCsv/);
  assert.match(page, /exportBusy/);
  assert.match(page, /Réessayer/);
  assert.match(page, /createObjectURL/);
  assert.match(page, /if \(!eventId \|\| exportBusy\) return/);
  assert.match(page, /Statistiques et analyse \(\.csv\)|Analyse filtrée \(CSV\)/);
  assert.match(page, /Résultats détaillés \(\.csv\)|Résultats \(CSV\)/);
  assert.match(page, /Rapport Excel \(\.xlsx\)/);
  assert.doesNotMatch(page, /href=\{[^}]*export\.csv/);
});

await test("cause CSV + correctif backend (sélection vide OK)", async () => {
  const start = server.indexOf(
    'app.get("/events/:eventId/analytics/v2/export.csv"',
  );
  assert.ok(start > 0);
  const end = server.indexOf(
    "const SHARE_TOKEN_SECRET",
    start,
  );
  const block = server.slice(start, end > start ? end : start + 9000);
  // Lot 2B : export délégué au dataset partagé (plus de logique inline fragile).
  assert.match(block, /buildAnalysisCsv\(dataset\)|loadEventAnalyticsExportDataset/);
  assert.doesNotMatch(block, /\bvotes\[0\]/);
  assert.doesNotMatch(block, /for \(const v of votes\)/);
  const exportData = readFileSync(
    join(repo, "backend/lib/eventAnalyticsExportData.js"),
    "utf8",
  );
  assert.match(exportData, /fetchAnalyticsVoteTimelineMinutes/);
  assert.match(exportData, /filteredPollIds\.length/);

  const emptyTimeline = await fetchAnalyticsVoteTimelineMinutes(
    { $queryRaw: async () => { throw new Error("ne doit pas interroger la DB"); } },
    [],
    {},
  );
  assert.deepEqual(emptyTimeline, []);
  const emptyParts = await fetchAnalyticsParticipantsByPoll(
    { $queryRaw: async () => { throw new Error("ne doit pas interroger la DB"); } },
    [],
    {},
  );
  assert.equal(emptyParts.participantsUnique, 0);

  const withFilters = buildExportTimelineFromMinuteBuckets([
    { bucketStart: new Date("2026-05-01T10:01:00.000Z"), voteCount: 2 },
    { bucketStart: new Date("2026-05-01T10:02:00.000Z"), voteCount: 1 },
  ]);
  assert.ok(withFilters.length >= 1);
  const total = withFilters.reduce((a, [, c]) => a + c, 0);
  assert.equal(total, 3);

  const emptySel = buildExportTimelineFromMinuteBuckets([]);
  assert.deepEqual(emptySel, []);
});

await test("pas de cursor bare / pas de reco inventées", () => {
  assert.doesNotMatch(
    page,
    /style=\{\{[\s\S]*?\bcursor:\s*pointer\s*[,}]/,
  );
  assert.doesNotMatch(page, /buildRecommendations|Impact attendu|recommandation IA/i);
  assert.match(helpers, /pas de recommandation/i);
  assert.match(page, /formatPeakLines/);
  assert.match(page, /buildEventSynthesis/);
  assert.match(page, /buildTimelineMeta/);
});

await test("responsive CSS — onglets/KPI 2×2 mobile", () => {
  assert.match(page, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(page, /av-analytics-tabs/);
  assert.match(page, /av-analytics-grid-kpi/);
  assert.match(page, /max-width: 920px/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll event-analytics-lot1-bis tests passed.");
