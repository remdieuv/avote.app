"use client";

import { ResultBarsChart } from "@/components/minisite/MiniSiteResultsCharts";
import {
  formatFrenchDisplayText,
  minisiteResultTypeLabel,
} from "@/lib/miniSiteUi";
import { articleQuestionDisplayTitle } from "@/lib/articleEditor";

/**
 * Bloc résultats éditorial (V1.2 Lot 2) — réutilise ResultBarsChart du mini-site.
 * Aucune donnée Lead/CRM ; agrégats publics uniquement.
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
          margin: "1.1rem 0",
          padding: "0.85rem 1rem",
          borderRadius: 12,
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
            margin: "0.4rem 0 0",
            fontSize: "1.02rem",
            fontWeight: 700,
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
            margin: "0.45rem 0 0",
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
        margin: "1.25rem 0",
        padding: "1rem 1.05rem 1.15rem",
        borderRadius: 14,
        border: "1px solid #bfdbfe",
        background: "#f8fbff",
        width: "100%",
        boxSizing: "border-box",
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
      <h3
        style={{
          margin: "0.4rem 0 0",
          fontSize: "1.05rem",
          fontWeight: 750,
          color: "#0f172a",
          lineHeight: 1.35,
        }}
      >
        {formatFrenchDisplayText(question)}
      </h3>
      {result.isTestMode ? (
        <p
          role="status"
          style={{
            margin: "0.55rem 0 0",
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
          gap: "0.85rem 1.35rem",
          marginTop: "0.85rem",
        }}
      >
        <div>
          <strong
            style={{
              display: "block",
              fontSize: "1.15rem",
              fontVariantNumeric: "tabular-nums",
              color: "#0f172a",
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
              fontSize: "1.15rem",
              fontVariantNumeric: "tabular-nums",
              color: "#0f172a",
            }}
          >
            {Number(result.answers) || 0}
          </strong>
          <span style={{ fontSize: "0.78rem", color: "#64748b", fontWeight: 600 }}>
            Réponses
          </span>
        </div>
      </div>
      {options.length > 0 ? (
        <div style={{ marginTop: "0.95rem" }}>
          <ResultBarsChart
            options={options}
            accent={accent}
            percentMayExceed100={Boolean(result.percentMayExceed100)}
          />
        </div>
      ) : (
        <p
          style={{
            margin: "0.85rem 0 0",
            fontSize: "0.88rem",
            color: "#64748b",
          }}
        >
          Aucune réponse enregistrée pour le moment.
        </p>
      )}
    </div>
  );
}
