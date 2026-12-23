"use client";

import { useState } from "react";
import { advancedQuizStatusLabel } from "@/lib/advancedQuiz";
import {
  LANDING_ADMIN_PURPLE,
  landingAdminCardStyle,
} from "@/lib/landingAdminTheme";
import "./landing-questions.css";

/**
 * Bloc quiz dans la liste Gestion des questions.
 */
export function AdvancedQuizBlock({
  quiz,
  locked,
  busy,
  onOpen,
  onDuplicate,
  onDelete,
  onMoveUp,
  onMoveDown,
  canMove,
}) {
  const [open, setOpen] = useState(false);
  const questions = Array.isArray(quiz?.questions) ? quiz.questions : [];
  const count = Number(quiz?.questionCount ?? questions.length) || 0;

  return (
    <article
      className="landing-question-card landing-quiz-card"
      data-testid="landing-advanced-quiz-card"
      style={{ ...landingAdminCardStyle, borderColor: "#ddd6fe" }}
    >
      <div className="landing-question-card-head">
        <div>
          <p
            style={{
              margin: 0,
              fontSize: "0.72rem",
              fontWeight: 800,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: LANDING_ADMIN_PURPLE,
            }}
          >
            Quiz avancé
          </p>
          <h3 style={{ margin: "0.2rem 0 0", fontSize: "1.02rem" }}>
            {quiz?.title || "Quiz sans titre"}
          </h3>
          <p style={{ margin: "0.3rem 0 0", color: "#64748b", fontSize: "0.88rem" }}>
            {count} question{count > 1 ? "s" : ""} · {advancedQuizStatusLabel(quiz)}
          </p>
        </div>
      </div>
      <div className="landing-question-actions" style={{ flexWrap: "wrap", marginTop: "0.7rem" }}>
        <button
          type="button"
          className="landing-questions-add"
          disabled={busy}
          onClick={onOpen}
        >
          Modifier
        </button>
        <button
          type="button"
          className="landing-question-action"
          disabled={busy}
          onClick={() => setOpen((value) => !value)}
          data-testid="landing-advanced-quiz-toggle"
        >
          {open ? "Masquer les questions" : "Voir les questions"}
        </button>
        <button
          type="button"
          className="landing-question-action"
          disabled={busy || locked}
          onClick={onDuplicate}
        >
          Dupliquer
        </button>
        <button
          type="button"
          className="landing-question-action"
          disabled={busy || locked || quiz?.locked}
          onClick={onDelete}
        >
          Supprimer
        </button>
        {canMove ? (
          <>
            <button
              type="button"
              className="landing-question-action"
              disabled={busy}
              onClick={onMoveUp}
            >
              Monter
            </button>
            <button
              type="button"
              className="landing-question-action"
              disabled={busy}
              onClick={onMoveDown}
            >
              Descendre
            </button>
          </>
        ) : null}
      </div>
      {open ? (
        <ol
          data-testid="landing-advanced-quiz-questions"
          style={{ margin: "0.75rem 0 0", paddingLeft: "1.1rem", color: "#334155" }}
        >
          {questions.length === 0 ? (
            <li>Aucune question dans ce quiz.</li>
          ) : (
            questions.map((question) => (
              <li key={question.id}>{question.question || "Question"}</li>
            ))
          )}
        </ol>
      ) : null}
    </article>
  );
}
