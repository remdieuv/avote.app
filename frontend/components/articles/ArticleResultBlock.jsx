"use client";

import { ResultBarsChart } from "@/components/minisite/MiniSiteResultsCharts";
import {
  RankingResultsBlock,
  RatingResultsBlock,
} from "@/components/results/LotAResults";
import {
  OpenTextResultsBlock,
  WordCloudResultsBlock,
} from "@/components/results/LotBResults";
import { PollQuestionDescription } from "@/components/PollQuestionDescription";
import {
  formatFrenchDisplayText,
  minisiteResultTypeLabel,
} from "@/lib/miniSiteUi";
import { articleQuestionDisplayTitle } from "@/lib/articleEditor";

/**
 * Bloc résultats éditorial (V1.2 Lot 2) — réutilise ResultBarsChart du mini-site.
 * Aucune donnée Lead/CRM ; agrégats publics uniquement.
 * Typo article : densifiée (variant chart "article") ; mention discrète « Clôturé ».
 *
 * @param {{
 *   result?: {
 *     pollId?: string;
 *     question?: string;
 *     type?: string;
 *     respondents?: number;
 *     answers?: number;
 *     percentMayExceed100?: boolean;
 *     percentBase?: string;
 *     options?: {
 *       id: string;
 *       label: string;
 *       answers: number;
 *       percent: number;
 *       isCorrect?: boolean;
 *     }[];
 *     isTestMode?: boolean;
 *   } | null;
 *   accent?: string;
 *   poll?: object | null;
 *   orphan?: boolean;
 * }} props
 */
export function ArticleResultBlock({
  result = null,
  accent = "#0f766e",
  poll = null,
  orphan = false,
}) {
  if (orphan || !result) {
    return (
      <div
        data-testid="article-result-preview-block"
        data-orphan="true"
        style={{
          margin: "0.85rem 0",
          padding: "0.7rem 0.85rem",
          borderRadius: 10,
          border: "1.5px dashed #f59e0b",
          background: "#fffbeb",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "0.68rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#b45309",
          }}
        >
          Résultats
        </p>
        <p
          style={{
            margin: "0.35rem 0 0",
            fontSize: "0.9375rem",
            fontWeight: 600,
            color: "#92400e",
            lineHeight: 1.4,
          }}
        >
          {poll
            ? articleQuestionDisplayTitle(poll)
            : "Question introuvable ou résultats non exposables"}
        </p>
        <p
          style={{
            margin: "0.35rem 0 0",
            fontSize: "0.8rem",
            color: "#64748b",
            fontWeight: 600,
          }}
        >
          Ce bloc ne sera pas visible publiquement (visibilité / type).
        </p>
      </div>
    );
  }

  const options = Array.isArray(result.options) ? result.options : [];
  const question =
    typeof result.question === "string" && result.question.trim()
      ? result.question.trim()
      : poll
        ? articleQuestionDisplayTitle(poll)
        : "Résultats";

  return (
    <div
      data-testid="article-result-public-block"
      data-poll-id={result.pollId || undefined}
      style={{
        margin: "0.85rem 0",
        padding: "0.75rem 0.85rem 0.9rem",
        borderRadius: 12,
        border: "1px solid #bfdbfe",
        background: "#f8fbff",
        width: "100%",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.45rem 0.75rem",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "0.68rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#1d4ed8",
          }}
        >
          Résultats
          {result.type ? ` · ${minisiteResultTypeLabel(result.type)}` : ""}
        </p>
        <span
          data-testid="article-result-closed-badge"
          style={{
            margin: 0,
            fontSize: "0.68rem",
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "#64748b",
          }}
        >
          Clôturé
        </span>
      </div>
      <h3
        style={{
          margin: "0.35rem 0 0",
          fontSize: "0.9375rem",
          fontWeight: 600,
          color: "#0f172a",
          lineHeight: 1.35,
        }}
      >
        {formatFrenchDisplayText(question)}
      </h3>
      <PollQuestionDescription
        description={result.description}
        variant="compact"
        style={{ marginTop: "0.3rem", color: "#64748b" }}
      />
      {result.isTestMode ? (
        <p
          role="status"
          style={{
            margin: "0.45rem 0 0",
            fontSize: "0.8rem",
            fontWeight: 650,
            color: "#b45309",
          }}
        >
          Mode test — ces résultats ne sont pas définitifs
        </p>
      ) : null}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.65rem 1.15rem",
          marginTop: "0.65rem",
        }}
      >
        <div>
          <strong
            style={{
              display: "block",
              fontSize: "1rem",
              fontVariantNumeric: "tabular-nums",
              color: "#0f172a",
              fontWeight: 700,
            }}
          >
            {Number(result.respondents) || 0}
          </strong>
          <span style={{ fontSize: "0.78rem", color: "#64748b", fontWeight: 600 }}>
            Répondants
          </span>
        </div>
        <div>
          <strong
            style={{
              display: "block",
              fontSize: "1rem",
              fontVariantNumeric: "tabular-nums",
              color: "#0f172a",
              fontWeight: 700,
            }}
          >
            {Number(result.answers) || 0}
          </strong>
          <span style={{ fontSize: "0.78rem", color: "#64748b", fontWeight: 600 }}>
            Réponses
          </span>
        </div>
      </div>
      {String(result?.type || "").toUpperCase() === "RANKING" ? (
        <div style={{ marginTop: "0.75rem" }}>
          <RankingResultsBlock results={result?.rankingResults} />
        </div>
      ) : String(result?.type || "").toUpperCase() === "RATING" ? (
        <div style={{ marginTop: "0.75rem" }}>
          <RatingResultsBlock results={result?.ratingResults} />
        </div>
      ) : String(result?.type || "").toUpperCase() === "OPEN_TEXT" ? (
        <div style={{ marginTop: "0.75rem" }}>
          <OpenTextResultsBlock results={result?.openTextResults} pollId={result?.pollId} />
        </div>
      ) : String(result?.type || "").toUpperCase() === "WORD_CLOUD" ? (
        <div style={{ marginTop: "0.75rem" }}>
          <WordCloudResultsBlock results={result?.wordCloudResults} pollId={result?.pollId} />
        </div>
      ) : options.length > 0 ? (
        <div style={{ marginTop: "0.75rem" }}>
          <ResultBarsChart
            options={options}
            accent={accent}
            percentMayExceed100={Boolean(result.percentMayExceed100)}
            variant="article"
          />
        </div>
      ) : (
        <p
          style={{
            margin: "0.65rem 0 0",
            fontSize: "0.875rem",
            color: "#64748b",
          }}
        >
          Aucune réponse enregistrée pour le moment.
        </p>
      )}
    </div>
  );
}
