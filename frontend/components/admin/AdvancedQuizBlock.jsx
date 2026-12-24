"use client";

import { advancedQuizStatusLabel } from "@/lib/advancedQuiz";
import {
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_BORDER,
  LANDING_ADMIN_PURPLE_SOFT,
  landingAdminCardStyle,
} from "@/lib/landingAdminTheme";
import "./landing-questions.css";

function LandingQuestionIcon({ children }) {
  return (
    <svg
      className="landing-question-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

function ArrowUpIcon() {
  return (
    <LandingQuestionIcon>
      <path d="M12 19V5" />
      <path d="M6 11l6-6 6 6" />
    </LandingQuestionIcon>
  );
}

function ArrowDownIcon() {
  return (
    <LandingQuestionIcon>
      <path d="M12 5v14" />
      <path d="M6 13l6 6 6-6" />
    </LandingQuestionIcon>
  );
}

function PencilIcon() {
  return (
    <LandingQuestionIcon>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </LandingQuestionIcon>
  );
}

function DuplicateIcon() {
  return (
    <LandingQuestionIcon>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M4 16V6a2 2 0 0 1 2-2h10" />
    </LandingQuestionIcon>
  );
}

function TrashIcon() {
  return (
    <LandingQuestionIcon>
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </LandingQuestionIcon>
  );
}

/**
 * Carte Quiz avancé dans Gestion des questions, alignée sur les cartes GQ.
 */
export function AdvancedQuizBlock({
  quiz,
  locked,
  busy,
  position = null,
  onOpen,
  onDuplicate,
  onDelete,
  onMoveUp,
  onMoveDown,
  canMove,
  canMoveUp,
  canMoveDown,
  reorderHandle = null,
}) {
  const questions = Array.isArray(quiz?.questions) ? quiz.questions : [];
  const count = Number(quiz?.questionCount ?? questions.length) || 0;
  const title = String(quiz?.title || "").trim() || "Quiz sans titre";
  const description =
    typeof quiz?.description === "string" ? quiz.description.trim() : "";
  const deleteBlocked = Boolean(busy || locked || quiz?.locked);

  return (
    <article
      className="landing-question-card landing-quiz-card"
      data-testid="landing-advanced-quiz-card"
      style={{
        ...landingAdminCardStyle,
        padding: "0.9rem 1rem",
        minWidth: 0,
        background: LANDING_ADMIN_PURPLE_SOFT,
        borderColor: LANDING_ADMIN_PURPLE_BORDER,
      }}
    >
      <div className="landing-question-card-head">
        {reorderHandle}
        {position != null ? (
          <span
            data-testid="landing-advanced-quiz-position"
            style={{
              flex: "0 0 auto",
              minWidth: "1.8rem",
              height: "1.8rem",
              borderRadius: 999,
              display: "inline-grid",
              placeItems: "center",
              background: "#fff",
              color: LANDING_ADMIN_PURPLE,
              fontSize: "0.78rem",
              fontWeight: 800,
            }}
          >
            {position}
          </span>
        ) : null}
        <span
          data-testid="landing-advanced-quiz-type"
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
          Quiz avancé
        </span>
        {canMove ? (
          <div className="landing-question-card-moves">
            <div
              className="landing-question-reorder"
              data-testid="landing-advanced-quiz-reorder"
            >
              <button
                type="button"
                className="landing-question-move"
                disabled={busy || !canMoveUp}
                aria-label="Monter le quiz"
                title="Monter le quiz"
                data-testid="landing-advanced-quiz-move-up"
                onClick={onMoveUp}
              >
                <ArrowUpIcon />
              </button>
              <button
                type="button"
                className="landing-question-move"
                disabled={busy || !canMoveDown}
                aria-label="Descendre le quiz"
                title="Descendre le quiz"
                data-testid="landing-advanced-quiz-move-down"
                onClick={onMoveDown}
              >
                <ArrowDownIcon />
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="landing-question-card-states" data-testid="landing-advanced-quiz-state">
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
          {advancedQuizStatusLabel(quiz)}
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
          {count} question{count > 1 ? "s" : ""}
        </span>
      </div>

      <h3
        data-testid="landing-advanced-quiz-title"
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
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            overflowWrap: "anywhere",
          }}
        >
          {description}
        </p>
      ) : null}

      <div className="landing-question-actions-block">
        <div className="landing-question-actions" data-testid="landing-advanced-quiz-actions">
          <button
            type="button"
            className="landing-question-action"
            disabled={busy}
            aria-label={locked ? "Consulter le quiz" : "Modifier le quiz"}
            title={locked ? "Consulter le quiz" : "Modifier le quiz"}
            onClick={onOpen}
          >
            <PencilIcon />
            <span>{locked ? "Consulter" : "Modifier"}</span>
          </button>
          <button
            type="button"
            className="landing-question-action"
            disabled={busy || locked}
            aria-label="Dupliquer le quiz"
            title="Dupliquer le quiz"
            onClick={onDuplicate}
          >
            <DuplicateIcon />
            <span>Dupliquer</span>
          </button>
          <button
            type="button"
            className={
              deleteBlocked
                ? "landing-question-delete"
                : "landing-question-delete landing-question-delete--active"
            }
            disabled={deleteBlocked}
            aria-label="Supprimer le quiz"
            title="Supprimer le quiz"
            onClick={onDelete}
          >
            <TrashIcon />
          </button>
        </div>
      </div>
    </article>
  );
}
