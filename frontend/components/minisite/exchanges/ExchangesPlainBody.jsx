"use client";

/**
 * Corps de commentaire en texte brut.
 * Pas de HTML, pas de dangerouslySetInnerHTML, pas d’auto-liens URL.
 * @param {{
 *   text?: string | null;
 *   placeholder?: string | null;
 *   muted?: boolean;
 * }} props
 */
export function ExchangesPlainBody({ text, placeholder, muted = false }) {
  const content =
    typeof placeholder === "string" && placeholder.trim()
      ? placeholder.trim()
      : typeof text === "string"
        ? text
        : "";
  if (!content) return null;
  return (
    <p
      data-testid="exchanges-comment-body"
      style={{
        margin: "0.45rem 0 0",
        minWidth: 0,
        maxWidth: "100%",
        fontSize: "0.98rem",
        lineHeight: 1.55,
        color: muted ? "#94a3b8" : "#334155",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        fontStyle: muted ? "italic" : "normal",
      }}
    >
      {content}
    </p>
  );
}
