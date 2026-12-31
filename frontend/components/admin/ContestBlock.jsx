"use client";

import { contestStatusLabel } from "@/lib/contestModule";
import {
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_BORDER,
  LANDING_ADMIN_PURPLE_SOFT,
  landingAdminCardStyle,
} from "@/lib/landingAdminTheme";
import "./landing-questions.css";

/**
 * Carte Concours dans Gestion des questions, alignée sur les cartes GQ.
 */
export function ContestBlock({
  contest,
  locked,
  busy,
  onOpen,
  onDuplicate,
  onDelete,
}) {
  const title = String(contest?.title || "").trim() || "Concours sans titre";
  const description =
    typeof contest?.description === "string" ? contest.description.trim() : "";
  const prizeCount = Number(contest?.prizeCount || 0);
  const questionCount = Number(contest?.questionCount || 0);
  const deleteBlocked = Boolean(busy || locked);

  return (
    <article
      className="landing-question-card landing-quiz-card"
      data-testid="landing-contest-card"
      style={{
        ...landingAdminCardStyle,
        padding: "0.9rem 1rem",
        minWidth: 0,
        background: LANDING_ADMIN_PURPLE_SOFT,
        borderColor: LANDING_ADMIN_PURPLE_BORDER,
      }}
    >
      <div className="landing-question-card-head">
        <span
          data-testid="landing-contest-type"
          style={{
            display: "inline-flex",
            alignItems: "center",
            minWidth: 0,
            flex: "1 1 auto",
            color: LANDING_ADMIN_PURPLE,
            fontSize: "0.78rem",
            fontWeight: 750,
          }}
        >
          Concours
        </span>
      </div>

      <div className="landing-question-card-states" data-testid="landing-contest-state">
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            minHeight: 24,
            padding: "0.15rem 0.5rem",
            borderRadius: 999,
            border: "1px solid #ddd6fe",
            background: "#f5f3ff",
            color: "#5b21b6",
            fontSize: "0.75rem",
            fontWeight: 750,
          }}
        >
          {contestStatusLabel(contest)}
        </span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            minHeight: 24,
            padding: "0.15rem 0.5rem",
            borderRadius: 999,
            border: "1px solid #e2e8f0",
            background: "#f8fafc",
            color: "#475569",
            fontSize: "0.75rem",
            fontWeight: 700,
          }}
        >
          {prizeCount} lot{prizeCount > 1 ? "s" : ""}
        </span>
        {contest?.questionMode === "WITH_QUESTIONS" ? (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              minHeight: 24,
              padding: "0.15rem 0.5rem",
              borderRadius: 999,
              border: "1px solid #e2e8f0",
              background: "#f8fafc",
              color: "#475569",
              fontSize: "0.75rem",
              fontWeight: 700,
            }}
          >
            {questionCount} question{questionCount > 1 ? "s" : ""}
          </span>
        ) : null}
      </div>

      <h3
        data-testid="landing-contest-title"
        style={{
          margin: 0,
          fontSize: "1rem",
          fontWeight: 750,
          color: "#0f172a",
          lineHeight: 1.4,
          overflowWrap: "anywhere",
        }}
      >
        {title}
      </h3>
      {description ? (
        <p
          style={{
            margin: 0,
            color: "#475569",
            fontSize: "0.88rem",
            lineHeight: 1.45,
          }}
        >
          {description}
        </p>
      ) : null}

      <div className="landing-question-card-actions">
        <button
          type="button"
          className="landing-question-action"
          disabled={busy}
          onClick={() => onOpen?.(contest)}
          data-testid="landing-contest-edit"
        >
          {locked ? "Consulter" : "Modifier"}
        </button>
        <button
          type="button"
          className="landing-question-action"
          disabled={busy || locked}
          onClick={() => onDuplicate?.(contest)}
          data-testid="landing-contest-duplicate"
        >
          Dupliquer
        </button>
        <button
          type="button"
          className="landing-question-action"
          disabled={deleteBlocked}
          onClick={() => onDelete?.(contest)}
          data-testid="landing-contest-delete"
        >
          Supprimer
        </button>
      </div>
    </article>
  );
}
