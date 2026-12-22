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
      <style>{`
        .lot-a-ranking-head {
          display: flex;
          justify-content: space-between;
          gap: 0.75rem;
          font-size: 0.88rem;
          margin-bottom: 0.25rem;
        }
        .lot-a-ranking-label {
          min-width: 0;
          overflow-wrap: anywhere;
        }
        .lot-a-ranking-meta {
          flex-shrink: 0;
        }
        .lot-a-ranking-points,
        .lot-a-ranking-rank {
          white-space: nowrap;
        }
        .lot-a-ranking-points::after {
          content: " · ";
        }
        .lot-a-ranking-rank-label-mobile {
          display: none;
        }
        @media (max-width: 640px) {
          .lot-a-ranking-head {
            flex-direction: column;
            align-items: stretch;
            gap: 0.28rem;
          }
          .lot-a-ranking-label {
            width: 100%;
          }
          .lot-a-ranking-meta {
            display: flex;
            justify-content: space-between;
            align-items: baseline;
            gap: 0.75rem;
            width: 100%;
          }
          .lot-a-ranking-points::after {
            content: none;
          }
          .lot-a-ranking-rank-label-desktop {
            display: none;
          }
          .lot-a-ranking-rank-label-mobile {
            display: inline;
          }
        }
      `}</style>
      <p style={{ margin: "0 0 0.75rem" }}>
        {results.participantCount} participant
        {results.participantCount > 1 ? "s" : ""}
      </p>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.65rem" }}>
        {ranking.map((row) => (
          <li key={row.optionId}>
            <div className="lot-a-ranking-head">
              <span className="lot-a-ranking-label">
                <strong>{row.rank}.</strong> {row.tied ? "Ex æquo · " : ""}
                {row.label}
              </span>
              <span className="lot-a-ranking-meta">
                <span className="lot-a-ranking-points">
                  {row.points} point{Number(row.points) === 1 ? "" : "s"}
                </span>
                <span className="lot-a-ranking-rank">
                  <span className="lot-a-ranking-rank-label-desktop">
                    rang moyen {formatStat(row.averageRank)}
                  </span>
                  <span className="lot-a-ranking-rank-label-mobile">
                    Rang moyen : {formatStat(row.averageRank)}
                  </span>
                </span>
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
