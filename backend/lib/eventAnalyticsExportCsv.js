/**
 * Lot 2B — CSV professionnels (UTF-8 BOM, `;`, Excel FR).
 *
 * Rupture de schéma (signalée avant merge) :
 * - results : colonnes étendues (type, répondants, % répondants, % sélections,
 *   is_correct, scope, filters) — l’ancien `pct` devient `pct_selections`.
 * - analysis : colonnes stables étendues (scope, filters_summary, generated_at).
 */

const {
  joinCsvRow,
  buildExportFilename,
} = require("./eventAnalyticsExportShared");

const RESULTS_CSV_HEADERS = [
  "event_title",
  "scope",
  "filters_summary",
  "question_order",
  "question",
  "question_type",
  "question_status",
  "respondents",
  "total_selections",
  "option_order",
  "option",
  "selections",
  "pct_respondents",
  "pct_selections",
  "is_correct",
];

const ANALYSIS_CSV_HEADERS = [
  "section",
  "event_title",
  "scope",
  "filters_summary",
  "generated_at",
  "question_order",
  "question",
  "type",
  "status",
  "metric",
  "value",
  "extra",
];

/**
 * @param {object} dataset — sortie loadEventAnalyticsExportDataset
 */
function buildResultsCsv(dataset) {
  const eventTitle = dataset?.event?.title || "";
  const scope = dataset?.scope?.scope || "complet";
  const filtersSummary = dataset?.scope?.filtersSummary || "Aucun";
  const lines = [joinCsvRow(RESULTS_CSV_HEADERS)];

  const questions = Array.isArray(dataset?.questionsDetailed)
    ? dataset.questionsDetailed
    : [];

  if (!questions.length) {
    lines.push(
      joinCsvRow([
        eventTitle,
        scope,
        filtersSummary,
        "",
        "",
        "",
        "",
        "0",
        "0",
        "",
        "",
        "0",
        "0",
        "0",
        "",
      ]),
    );
  } else {
    for (const q of questions) {
      const order = Number(q.order) + 1;
      const respondents = Number(q.participants) || 0;
      const totalSelections = Number(q.voteCount) || 0;
      const options = Array.isArray(q.options) ? q.options : [];
      if (!options.length) {
        lines.push(
          joinCsvRow([
            eventTitle,
            scope,
            filtersSummary,
            String(order),
            q.label,
            q.type,
            q.status,
            String(respondents),
            String(totalSelections),
            "",
            "",
            "0",
            "0",
            "0",
            "",
          ]),
        );
        continue;
      }
      // Forms / concours : agrégats only — pas de libellés d’options personnelles
      // (les options de sondage restent des agrégats anonymes).
      for (const o of options) {
        lines.push(
          joinCsvRow([
            eventTitle,
            scope,
            filtersSummary,
            String(order),
            q.label,
            q.type,
            q.status,
            String(respondents),
            String(totalSelections),
            String(Number(o.order) + 1),
            o.label,
            String(Number(o.selections ?? o.voteCount) || 0),
            String(Number(o.pctRespondents) || 0),
            String(Number(o.pctSelections ?? o.votePct) || 0),
            q.type === "quiz" ? (o.isCorrect ? "1" : "0") : "",
          ]),
        );
      }
    }
  }

  for (const row of Array.isArray(dataset?.contributionExports) ? dataset.contributionExports : []) {
    lines.push(
      joinCsvRow([
        eventTitle,
        scope,
        filtersSummary,
        row.question,
        row.kind === "word_cloud" ? "Nuage de mots" : "Texte libre",
        "",
        row.kind === "word_cloud" ? row.text : "",
        row.kind === "word_cloud" ? String(row.count || 0) : "",
        "",
        row.kind === "word_cloud" ? String(row.percent === "" ? "" : row.percent) : "",
        "",
        "",
        "",
        row.kind === "open_text"
          ? `${row.text || ""} | ${row.status || ""} | ${row.createdAt || ""}`
          : row.status || "",
      ]),
    );
  }

  return {
    body: `\ufeff${lines.join("\n")}`,
    filename: buildExportFilename({
      eventTitle,
      kind: "results",
      generatedAt: dataset?.generatedAt,
    }),
    headers: RESULTS_CSV_HEADERS,
    schemaBreakFromLot1: true,
  };
}

/**
 * @param {object} dataset
 */
function buildAnalysisCsv(dataset) {
  const eventTitle = dataset?.event?.title || "";
  const scope = dataset?.scope?.scope || "complet";
  const filtersSummary = dataset?.scope?.filtersSummary || "Aucun";
  const generatedAt =
    dataset?.generatedAt instanceof Date
      ? dataset.generatedAt.toISOString()
      : new Date().toISOString();
  const lines = [joinCsvRow(ANALYSIS_CSV_HEADERS)];

  const push = (section, qOrder, question, type, status, metric, value, extra) => {
    lines.push(
      joinCsvRow([
        section,
        eventTitle,
        scope,
        filtersSummary,
        generatedAt,
        qOrder,
        question,
        type,
        status,
        metric,
        value,
        extra,
      ]),
    );
  };

  push(
    "meta",
    "",
    "",
    "",
    "",
    "scope",
    dataset?.scope?.scopeLabel || scope,
    filtersSummary,
  );
  push(
    "meta",
    "",
    "",
    "",
    "",
    "participantsUnique",
    String(Number(dataset?.participantsUnique) || 0),
    "",
  );

  const kpis = dataset?.lot2a?.synthesis?.kpis || {};
  push("kpi", "", "", "", "", "questionsCount", String(kpis.questionsCount || 0), "");
  push("kpi", "", "", "", "", "totalVotes", String(kpis.totalVotes || 0), "");
  push(
    "kpi",
    "",
    "",
    "",
    "",
    "avgResponseRatePct",
    String(kpis.avgResponseRatePct || 0),
    "",
  );

  for (const h of dataset?.lot2a?.synthesis?.highlights || []) {
    push("highlight", "", "", "", "", h.id || "fact", h.text || "", "");
  }

  const bucketMin = dataset?.timeline?.bucketMinutes || 1;
  for (const row of dataset?.chronology?.rows || []) {
    push(
      "timeline",
      "",
      "",
      "",
      "",
      row.bucketStart,
      String(row.voteCount),
      `bucket=${bucketMin}m;cumulative=${row.cumulative}`,
    );
  }

  for (const q of dataset?.funnel || []) {
    push(
      "funnel",
      String(Number(q.order) + 1),
      q.label,
      q.type || "",
      q.status || "",
      "participants",
      String(q.participants),
      `dropOffPct=${q.dropOffPct};ratePct=${q.responseRatePct}`,
    );
  }

  const underThr = dataset?.filters?.underThresholdPct ?? 30;
  const topThr = dataset?.filters?.topThresholdPct ?? 60;
  for (const q of dataset?.insights?.underperforming || []) {
    push(
      "insight_under",
      String(Number(q.order) + 1),
      q.label,
      q.type || "",
      q.status || "",
      "responseRatePct",
      String(q.responseRatePct),
      `threshold<=${underThr}`,
    );
  }
  for (const q of dataset?.insights?.topEngagement || []) {
    push(
      "insight_top",
      String(Number(q.order) + 1),
      q.label,
      q.type || "",
      q.status || "",
      "responseRatePct",
      String(q.responseRatePct),
      `threshold>=${topThr}`,
    );
  }

  const engagement = dataset?.lot2a?.engagement;
  if (engagement) {
    push(
      "engagement",
      "",
      "",
      "",
      "",
      "avgQuestionsAnswered",
      String(engagement.avgQuestionsAnswered || 0),
      `completePct=${engagement.completeParticipationRatePct || 0}`,
    );
    for (const cat of engagement.categories || []) {
      push(
        "engagement_category",
        "",
        "",
        "",
        "",
        cat.id,
        String(cat.participants || 0),
        `pct=${cat.pct || 0}`,
      );
    }
  }

  const trends = dataset?.lot2a?.grandTrends;
  if (trends?.scored?.length) {
    for (const s of trends.scored) {
      push(
        "trend",
        String(Number(s.order) + 1),
        s.label,
        s.type || "single",
        "",
        "topPct",
        String(s.topPct || 0),
        `gapPct=${s.gapPct || 0};tied=${s.tiedForFirst ? 1 : 0}`,
      );
    }
  }

  const quiz = dataset?.lot2a?.quizResults;
  if (quiz?.present) {
    for (const q of quiz.questions || []) {
      push(
        "quiz",
        String(Number(q.order) + 1),
        q.label,
        "quiz",
        "",
        "successRatePct",
        q.successRatePct == null ? "" : String(q.successRatePct),
        `respondents=${q.respondents};correct=${q.correctCount ?? ""}`,
      );
    }
  }

  const multi = dataset?.lot2a?.multipleResults;
  if (multi?.present) {
    for (const q of multi.questions || []) {
      for (const o of q.options || []) {
        push(
          "multiple",
          String(Number(q.order) + 1),
          q.label,
          "multiple",
          "",
          o.label,
          String(o.voteCount || 0),
          `respondentPct=${o.respondentPct || 0};note=pct_respondents_may_exceed_100`,
        );
      }
    }
  }

  for (const row of Array.isArray(dataset?.contributionExports) ? dataset.contributionExports : []) {
    push(
      row.kind === "word_cloud" ? "nuage" : "texte_libre",
      "",
      row.question,
      row.kind,
      row.status || "",
      row.kind === "word_cloud" ? "occurrences" : "contribution",
      row.kind === "word_cloud" ? String(row.count || 0) : row.text || "",
      row.kind === "word_cloud"
        ? `terme=${row.text || ""};pourcentage=${row.percent === "" ? "" : row.percent}`
        : `date=${row.createdAt || ""}`,
    );
  }

  return {
    body: `\ufeff${lines.join("\n")}`,
    filename: buildExportFilename({
      eventTitle,
      kind: "analysis",
      generatedAt: dataset?.generatedAt,
    }),
    headers: ANALYSIS_CSV_HEADERS,
    schemaBreakFromLot1: true,
  };
}

module.exports = {
  RESULTS_CSV_HEADERS,
  ANALYSIS_CSV_HEADERS,
  buildResultsCsv,
  buildAnalysisCsv,
};
