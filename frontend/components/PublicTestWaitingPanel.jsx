"use client";

import { buildPublicTestWaitingCopy } from "@/lib/publicTestParticipation";

/**
 * Écran d’attente visiteurs publics — événement PUBLIC encore en MODE TEST.
 * @param {{
 *   startsAt?: string | null;
 *   message?: string | null;
 *   accent?: string;
 *   compact?: boolean;
 * }} props
 */
export function PublicTestWaitingPanel({
  startsAt = null,
  message = null,
  accent = "#7c3aed",
  compact = false,
}) {
  const copy = buildPublicTestWaitingCopy({ startsAt, message });
  return (
    <section
      data-testid="public-test-waiting"
      aria-live="polite"
      style={{
        margin: compact ? "0" : "1.25rem auto 0",
        maxWidth: compact ? "100%" : "32rem",
        padding: compact ? "1.1rem 1.15rem" : "1.35rem 1.35rem 1.45rem",
        borderRadius: 16,
        border: "1px solid #e2e8f0",
        background:
          "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
        boxSizing: "border-box",
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: "0.72rem",
          fontWeight: 800,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: accent,
        }}
      >
        Bientôt
      </p>
      <h2
        style={{
          margin: "0.45rem 0 0",
          fontSize: compact ? "1.15rem" : "1.35rem",
          fontWeight: 800,
          letterSpacing: "-0.02em",
          color: "#0f172a",
          lineHeight: 1.25,
        }}
      >
        {copy.title}
      </h2>
      <p
        style={{
          margin: "0.55rem 0 0",
          color: "#475569",
          lineHeight: 1.5,
          fontSize: "0.95rem",
        }}
      >
        {copy.message}
      </p>
      {copy.startsAtLabel ? (
        <p
          style={{
            margin: "0.85rem 0 0",
            display: "inline-flex",
            alignItems: "center",
            gap: "0.4rem",
            padding: "0.4rem 0.7rem",
            borderRadius: 999,
            background: "rgba(124, 58, 237, 0.08)",
            color: "#5b21b6",
            fontWeight: 700,
            fontSize: "0.84rem",
          }}
        >
          {copy.startsAtLabel}
        </p>
      ) : null}
    </section>
  );
}
