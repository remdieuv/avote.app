"use client";

import { REHEARSAL_QUERY_PARAM } from "@/lib/publicTestParticipation";

/**
 * Indique qu’un QR / lien de projection est un support de répétition (?reh=).
 * @param {{ url?: string | null; compact?: boolean }} props
 */
export function RehearsalSupportBadge({ url = "", compact = false }) {
  const hasReh =
    typeof url === "string" &&
    url.includes(`${REHEARSAL_QUERY_PARAM}=`);
  if (!hasReh) return null;
  return (
    <p
      data-testid="rehearsal-support-badge"
      role="note"
      style={{
        margin: 0,
        fontSize: compact
          ? "clamp(0.55rem, 1vw, 0.65rem)"
          : "clamp(0.62rem, 1.15vw, 0.74rem)",
        fontWeight: 800,
        letterSpacing: "0.05em",
        textTransform: "uppercase",
        color: "#9a3412",
        background: "rgba(255, 237, 213, 0.95)",
        border: "1px solid rgba(251, 146, 60, 0.55)",
        borderRadius: "999px",
        padding: compact ? "0.18rem 0.45rem" : "0.22rem 0.55rem",
        textAlign: "center",
        lineHeight: 1.25,
        fontFamily:
          'system-ui, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
      }}
    >
      Répétition — ne pas diffuser
    </p>
  );
}
