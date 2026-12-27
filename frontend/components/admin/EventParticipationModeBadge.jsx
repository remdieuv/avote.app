"use client";

import {
  getEventParticipationMode,
  getEventParticipationModeLabel,
} from "@/lib/eventParticipationMode";

/**
 * Badge systématique MODE TEST / MODE RÉEL.
 * @param {{ event: { isLiveConsumed?: boolean } }} props
 */
export function EventParticipationModeBadge({ event }) {
  const mode = getEventParticipationMode(event);
  if (!mode) return null;
  const test = mode === "test";
  return (
    <span
      data-testid="event-participation-mode-badge"
      data-mode={mode}
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontSize: "0.68rem",
        fontWeight: 800,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        padding: "0.32rem 0.58rem",
        borderRadius: "999px",
        border: test
          ? "1px solid rgba(234, 88, 12, 0.45)"
          : "1px solid rgba(22, 163, 74, 0.4)",
        background: test ? "rgba(234, 88, 12, 0.12)" : "rgba(22, 163, 74, 0.12)",
        color: test ? "#9a3412" : "#166534",
        whiteSpace: "nowrap",
      }}
    >
      {getEventParticipationModeLabel(mode)}
    </span>
  );
}
