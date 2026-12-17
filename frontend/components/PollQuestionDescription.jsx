"use client";

/**
 * Affichage sécurisé de la description d’une question (texte brut, pas de HTML).
 * Aucun nœud rendu si description absente / vide.
 *
 * @param {{
 *   description?: unknown;
 *   variant?: "participant" | "screen" | "minisite" | "compact";
 *   style?: React.CSSProperties;
 *   className?: string;
 * }} props
 */
export function PollQuestionDescription({
  description,
  variant = "participant",
  style,
  className,
}) {
  const text =
    typeof description === "string" ? description.replace(/^\s+/, "").replace(/\s+$/, "") : "";
  if (!text) return null;

  const base =
    variant === "screen"
      ? {
          margin: "0.35rem 0 0 0",
          fontSize: "clamp(0.95rem, 2.4vw, 1.45rem)",
          fontWeight: 500,
          lineHeight: 1.35,
          color: "rgba(248, 250, 252, 0.88)",
          maxWidth: "42ch",
          textWrap: "balance",
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          wordBreak: "break-word",
        }
      : variant === "minisite"
        ? {
            margin: "0.45rem 0 0 0",
            fontSize: "0.95rem",
            fontWeight: 450,
            lineHeight: 1.5,
            color: "#475569",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            wordBreak: "break-word",
          }
        : variant === "compact"
          ? {
              margin: "0.25rem 0 0 0",
              fontSize: "0.82rem",
              fontWeight: 450,
              lineHeight: 1.45,
              color: "#64748b",
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              wordBreak: "break-word",
            }
          : {
              margin: "0 0 0.65rem 0",
              fontSize: "0.95rem",
              fontWeight: 450,
              lineHeight: 1.5,
              color: "#64748b",
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              wordBreak: "break-word",
            };

  return (
    <p
      className={className}
      data-testid="poll-question-description"
      style={{ ...base, ...style }}
    >
      {text}
    </p>
  );
}
