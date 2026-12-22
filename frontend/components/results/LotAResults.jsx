"use client";

import { formatStat } from "@/lib/ratingRanking";

function barWidth(value, max) {
  const n = Math.max(0, Number(value) || 0);
  const top = Math.max(0, Number(max) || 0);
  if (top <= 0) return 0;
  return Math.min(100, (n / top) * 100);
}

export function RatingResultsBlock({ results }) {
  if (!results || !results.responseCount) {
    return <p style={{ margin: 0 }}>Aucune réponse pour le moment.</p>;
  }
  const distribution = [...(results.distribution || [])].sort((a, b) => {
    const an = Number(a.value);
    const bn = Number(b.value);
    if (Number.isFinite(an) && Number.isFinite(bn)) return an - bn;
    return String(a.value).localeCompare(String(b.value), "fr", { numeric: true });
  });
  const maxCount = distribution.reduce(
    (max, row) => Math.max(max, Number(row.count) || 0),
    0,
  );
  return (
    <div data-testid="rating-results">
      <p style={{ margin: "0 0 0.35rem", fontWeight: 800 }}>
        Moyenne {formatStat(results.mean)} · Médiane {formatStat(results.median)}
      </p>
      <p style={{ margin: "0 0 0.75rem" }}>
        {results.responseCount} réponse{results.responseCount > 1 ? "s" : ""}
      </p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.55rem" }}>
        {distribution.map((row) => (
          <li key={String(row.value)}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "0.75rem",
                fontSize: "0.88rem",
                marginBottom: "0.25rem",
              }}
            >
              <strong>{row.value}</strong>
              <span>
                {row.count} vote{row.count > 1 ? "s" : ""} · {formatStat(row.percent)} %
              </span>
            </div>
            <div
              style={{
                height: 8,
                borderRadius: 999,
                background: "rgba(15, 23, 42, 0.1)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${barWidth(row.count, maxCount)}%`,
                  height: "100%",
                  background: "#7c3aed",
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RankingResultsBlock({ results }) {
  if (!results || !results.participantCount) {
    return <p style={{ margin: 0 }}>Aucun classement pour le moment.</p>;
  }
  const ranking = Array.isArray(results.ranking) ? results.ranking : [];
  const maxPoints = ranking.reduce(
    (max, row) => Math.max(max, Number(row.points) || 0),
    0,
  );
  return (
    <div data-testid="ranking-results">
      <p style={{ margin: "0 0 0.75rem" }}>
        {results.participantCount} participant
        {results.participantCount > 1 ? "s" : ""}
      </p>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.65rem" }}>
        {ranking.map((row) => (
          <li key={row.optionId}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "0.75rem",
                fontSize: "0.88rem",
                marginBottom: "0.25rem",
              }}
            >
              <span>
                <strong>{row.rank}.</strong> {row.tied ? "Ex æquo · " : ""}
                {row.label}
              </span>
              <span>
                {row.points} points · rang moyen {formatStat(row.averageRank)}
              </span>
            </div>
            <div
              style={{
                height: 8,
                borderRadius: 999,
                background: "rgba(15, 23, 42, 0.1)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${barWidth(row.points, maxPoints)}%`,
                  height: "100%",
                  background: "#7c3aed",
                }}
              />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
