"use client";

import {
  advancedQuizCatalogVisible,
  advancedQuizRegieStatusLabel,
  advancedQuizVisibilityLabel,
} from "@/lib/advancedQuiz";
import {
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_BORDER,
  LANDING_ADMIN_PURPLE_SOFT,
} from "@/lib/landingAdminTheme";

/**
 * Carte compacte d’un Quiz avancé dans la file gauche de la régie Libre-service.
 */
export function SelfServiceQuizPlaylistCard({
  quiz,
  index = 0,
  total = 0,
  busy = false,
  canMove = false,
  canMoveUp = false,
  canMoveDown = false,
  locked = false,
  onMoveUp,
  onMoveDown,
  onOpen,
}) {
  const title = String(quiz?.title || "").trim() || "Quiz sans titre";
  const count = Number(quiz?.questionCount ?? 0) || 0;
  const visible = advancedQuizCatalogVisible(quiz);
  return (
    <article
      data-testid={`self-service-playlist-quiz-${quiz?.id || "quiz"}`}
      style={{
        border: visible
          ? `1px solid ${LANDING_ADMIN_PURPLE_BORDER}`
          : "1px solid #e2e8f0",
        borderRadius: "14px",
        padding: "0.55rem 0.62rem",
        background: visible ? LANDING_ADMIN_PURPLE_SOFT : "#f8fafc",
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "0.4rem",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <span
            style={{
              display: "block",
              fontSize: "0.62rem",
              fontWeight: 800,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: LANDING_ADMIN_PURPLE,
            }}
          >
            Quiz avancé · {index + 1}/{Math.max(total, 1)}
          </span>
          <strong
            style={{
              display: "block",
              marginTop: "0.12rem",
              fontSize: "0.8rem",
              color: "#0f172a",
              lineHeight: 1.3,
              overflowWrap: "anywhere",
            }}
          >
            {title}
          </strong>
          <span
            style={{
              display: "block",
              marginTop: "0.15rem",
              fontSize: "0.68rem",
              fontWeight: 650,
              color: "#6d28d9",
            }}
          >
            {advancedQuizRegieStatusLabel(quiz)}
            {" · "}
            <span
              style={{
                color: visible ? "#166534" : "#475569",
                fontWeight: 800,
              }}
            >
              {advancedQuizVisibilityLabel(quiz)}
            </span>
            {" · "}
            {count} question{count > 1 ? "s" : ""}
          </span>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.28rem",
          marginTop: "0.35rem",
        }}
      >
        <button
          type="button"
          disabled={busy || !canMove || !canMoveUp}
          onClick={() => onMoveUp?.(quiz.id)}
          aria-label="Monter le quiz"
          title="Monter le quiz"
          style={moveBtnStyle(busy || !canMove || !canMoveUp)}
        >
          ↑
        </button>
        <button
          type="button"
          disabled={busy || !canMove || !canMoveDown}
          onClick={() => onMoveDown?.(quiz.id)}
          aria-label="Descendre le quiz"
          title="Descendre le quiz"
          style={moveBtnStyle(busy || !canMove || !canMoveDown)}
        >
          ↓
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onOpen?.(quiz)}
          data-testid={`self-service-playlist-quiz-open-${quiz?.id || "quiz"}`}
          style={{
            marginLeft: "auto",
            padding: "0.22rem 0.45rem",
            borderRadius: "8px",
            border: `1px solid ${LANDING_ADMIN_PURPLE_BORDER}`,
            background: "#fff",
            color: LANDING_ADMIN_PURPLE,
            fontSize: "0.68rem",
            fontWeight: 750,
            cursor: busy ? "not-allowed" : "pointer",
          }}
        >
          {locked ? "Consulter" : "Configuration"}
        </button>
      </div>
    </article>
  );
}

function moveBtnStyle(disabled) {
  return {
    width: "1.7rem",
    height: "1.7rem",
    padding: 0,
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    background: disabled ? "#f8fafc" : "#ffffff",
    color: disabled ? "#94a3b8" : "#334155",
    fontSize: "0.72rem",
    fontWeight: 800,
    cursor: disabled ? "not-allowed" : "pointer",
    lineHeight: 1,
  };
}
