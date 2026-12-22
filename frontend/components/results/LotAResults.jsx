"use client";

import { formatStat } from "@/lib/ratingRanking";

export function RatingResultsBlock({ results }) {
  if (!results || !results.responseCount) {
    return <p style={{ margin: 0 }}>Aucune réponse pour le moment.</p>;
  }
  return (
    <div>
      <p style={{ margin: "0 0 0.35rem", fontWeight: 800 }}>
        Moyenne {formatStat(results.mean)} · Médiane {formatStat(results.median)}
      </p>
      <p style={{ margin: "0 0 0.55rem" }}>
        {results.responseCount} réponse{results.responseCount > 1 ? "s" : ""}
      </p>
      <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
        {(results.distribution || []).map((row) => (
          <li key={row.value}>
            {row.value} : {row.count} ({formatStat(row.percent)} %)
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
  return (
    <div>
      <p style={{ margin: "0 0 0.55rem" }}>
        {results.participantCount} participant
        {results.participantCount > 1 ? "s" : ""}
      </p>
      <ol style={{ margin: 0, paddingLeft: "1.2rem" }}>
        {(results.ranking || []).map((row) => (
          <li key={row.optionId} style={{ marginBottom: "0.35rem" }}>
            {row.tied ? "Ex æquo · " : ""}
            {row.label} — {row.points} points, rang moyen {formatStat(row.averageRank)}
          </li>
        ))}
      </ol>
    </div>
  );
}
