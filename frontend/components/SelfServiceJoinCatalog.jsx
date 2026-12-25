"use client";

import {
  advancedQuizAttemptsLabel,
  advancedQuizCatalogStatusLabel,
  advancedQuizParticipantClosedMessage,
  mergeLandingPlaylist,
} from "@/lib/advancedQuiz";

/**
 * Catalogue libre-service dans `/join`.
 * Couleurs dérivées de la palette salle (clair / sombre / auto).
 * @param {{
 *   eventTitle?: string | null;
 *   consultationOpen: boolean;
 *   catalogPolls: Array<{
 *     id: string;
 *     label: string;
 *     type?: string;
 *     open?: boolean;
 *     votable?: boolean;
 *     order?: number;
 *   }>;
 *   votedPollIds: Set<string> | Record<string, boolean>;
 *   slug?: string;
 *   accent?: string;
 *   isDark?: boolean;
 *   palette?: {
 *     fg: string;
 *     fg2: string;
 *     muted: string;
 *     muted2: string;
 *     cardBg: string;
 *     cardBorder: string;
 *     headerBorder: string;
 *     link: string;
 *   } | null;
 *   onSelectPoll?: (pollId: string) => void;
 *   selectedPollId?: string | null;
 *   catalogQuizzes?: Array<{
 *     id: string;
 *     title?: string;
 *     questionCount?: number;
 *     playModeLabel?: string;
 *     participationOpen?: boolean;
 *     catalogStatus?: string;
 *     canStart?: boolean;
 *     canResume?: boolean;
 *     canConsultResult?: boolean;
 *     lastScore?: number | null;
 *     order?: number;
 *     playlistOrder?: number;
 *   }>;
 *   onSelectQuiz?: (quizId: string) => void;
 * }} props
 */
export function SelfServiceJoinCatalog({
  eventTitle,
  consultationOpen,
  catalogPolls,
  votedPollIds,
  slug: _slug,
  accent = "#2563eb",
  isDark = false,
  palette = null,
  onSelectPoll,
  selectedPollId = null,
  catalogQuizzes = [],
  onSelectQuiz,
}) {
  const votedSet =
    votedPollIds instanceof Set
      ? votedPollIds
      : new Set(
          Object.entries(votedPollIds || {})
            .filter(([, v]) => Boolean(v))
            .map(([k]) => k),
        );

  const openPolls = (catalogPolls || []).filter((p) => p.open || p.votable);
  const closedPolls = (catalogPolls || []).filter((p) => !(p.open || p.votable));
  const visibleQuizzes = Array.isArray(catalogQuizzes) ? catalogQuizzes : [];
  const mixedCatalog =
    visibleQuizzes.length > 0
      ? mergeLandingPlaylist(catalogPolls || [], visibleQuizzes)
      : null;

  const fg = palette?.fg || (isDark ? "#f8fafc" : "#0f172a");
  const fg2 = palette?.fg2 || (isDark ? "#e2e8f0" : "#334155");
  const muted = palette?.muted || (isDark ? "#94a3b8" : "#64748b");
  const cardBg =
    palette?.cardBg ||
    (isDark ? "rgba(15, 23, 42, 0.72)" : "rgba(248, 250, 252, 0.95)");
  const cardBorder =
    palette?.cardBorder ||
    (isDark ? "rgba(148, 163, 184, 0.22)" : "#e2e8f0");
  const optionBg = isDark ? "rgba(15, 23, 42, 0.55)" : "#fff";
  const optionBgSelected = isDark
    ? `color-mix(in srgb, ${accent} 22%, rgba(15, 23, 42, 0.75))`
    : `color-mix(in srgb, ${accent} 12%, #ffffff)`;
  const optionBorder = isDark
    ? "rgba(148, 163, 184, 0.28)"
    : "#cbd5e1";
  const closedBg = isDark ? "rgba(15, 23, 42, 0.4)" : "#f8fafc";
  const closedBorder = isDark
    ? "rgba(148, 163, 184, 0.18)"
    : "#e2e8f0";
  const doneColor = isDark ? "#86efac" : "#166534";

  return (
    <div
      style={{ width: "100%", maxWidth: "min(48rem, 100%)", margin: "0 auto" }}
      data-testid="self-service-join-catalog"
      data-theme={isDark ? "dark" : "light"}
    >
      {eventTitle ? (
        <h1
          data-testid="self-service-event-title"
          style={{
            margin: "0 0 0.75rem",
            fontSize: "clamp(1.35rem, 4vw, 1.75rem)",
            fontWeight: 800,
            color: fg,
            letterSpacing: "-0.02em",
            textAlign: "center",
          }}
        >
          {eventTitle}
        </h1>
      ) : null}

      {!consultationOpen ? (
        <div
          role="status"
          data-testid="self-service-consultation-paused"
          style={{
            margin: "1rem 0",
            padding: "1.1rem 1.15rem",
            borderRadius: "14px",
            border: `1px solid ${cardBorder}`,
            background: cardBg,
            textAlign: "center",
          }}
        >
          <p style={{ margin: 0, fontWeight: 700, color: fg }}>
            Consultation en pause
          </p>
          <p
            style={{
              margin: "0.45rem 0 0",
              fontSize: "0.92rem",
              color: muted,
              lineHeight: 1.45,
            }}
          >
            Les votes sont temporairement fermés. Vous pouvez consulter les
            résultats actuels des questions déjà répondues.
          </p>
        </div>
      ) : (
        <p
          style={{
            margin: "0 0 1rem",
            textAlign: "center",
            color: muted,
            fontSize: "0.95rem",
            lineHeight: 1.45,
          }}
        >
          Choisissez une question — répondez à votre rythme.
        </p>
      )}

      {mixedCatalog ? (
        <ul
          data-testid="self-service-mixed-catalog"
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: "0.65rem",
          }}
        >
          {mixedCatalog.map((item) => {
            if (item.kind === "quiz") {
              const quiz = item.quiz;
              const statusLabel = advancedQuizCatalogStatusLabel(quiz);
              const quizBg = isDark
                ? "color-mix(in srgb, #7c3aed 22%, rgba(15, 23, 42, 0.78))"
                : "#f3e8ff";
              const quizBorder = isDark
                ? "rgba(196, 181, 253, 0.45)"
                : "#ddd6fe";
              const quizAccent = isDark ? "#ddd6fe" : "#6d28d9";
              const actionLabel = quiz.canResume
                ? "Reprendre le quiz"
                : quiz.canConsultResult
                  ? "Consulter mon résultat"
                  : quiz.canStart
                    ? "Commencer le quiz"
                    : null;
              const closedMessage = quiz.canStart
                ? null
                : advancedQuizParticipantClosedMessage(quiz);
              return (
                <li key={`quiz-${quiz.id}`} data-testid="self-service-quiz-catalog">
                  <button
                    type="button"
                    onClick={() => onSelectQuiz?.(quiz.id)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "0.95rem 1rem",
                      borderRadius: "12px",
                      border: `1px solid ${quizBorder}`,
                      background: quizBg,
                      cursor: "pointer",
                    }}
                  >
                    <span
                      style={{
                        display: "block",
                        fontWeight: 700,
                        color: fg,
                        fontSize: "0.98rem",
                      }}
                    >
                      {quiz.title || "Quiz"}
                    </span>
                    <span
                      style={{
                        display: "inline-block",
                        marginTop: "0.4rem",
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        color: quizAccent,
                      }}
                    >
                      Quiz avancé
                      {quiz.questionCount
                        ? ` · ${quiz.questionCount} question${quiz.questionCount > 1 ? "s" : ""}`
                        : ""}
                      {quiz.playModeLabel ? ` · ${quiz.playModeLabel}` : ""}
                    </span>
                    <span
                      data-testid={`self-service-quiz-status-${quiz.id}`}
                      style={{
                        display: "block",
                        marginTop: "0.28rem",
                        fontSize: "0.78rem",
                        fontWeight: 750,
                        color: quizAccent,
                      }}
                    >
                      {statusLabel}
                      {typeof quiz.lastScore === "number"
                        ? ` · Score : ${quiz.lastScore}`
                        : ""}
                    </span>
                    <span
                      data-testid={`self-service-quiz-attempts-${quiz.id}`}
                      style={{
                        display: "block",
                        marginTop: "0.2rem",
                        fontSize: "0.74rem",
                        fontWeight: 650,
                        color: quizAccent,
                      }}
                    >
                      {advancedQuizAttemptsLabel(quiz)}
                    </span>
                    {actionLabel ? (
                      <span
                        style={{
                          display: "inline-block",
                          marginTop: "0.45rem",
                          fontSize: "0.78rem",
                          fontWeight: 800,
                          color: quizAccent,
                        }}
                      >
                        {actionLabel}
                      </span>
                    ) : null}
                    {!actionLabel || closedMessage ? (
                      <span
                        data-testid={`self-service-quiz-closed-${quiz.id}`}
                        style={{
                          display: "block",
                          marginTop: "0.45rem",
                          fontSize: "0.78rem",
                          fontWeight: 800,
                          color: quizAccent,
                        }}
                      >
                        {closedMessage ||
                          "Les participations à ce quiz sont terminées."}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            }
            const p = item.poll;
            const open = Boolean(p.open || p.votable);
            const done = votedSet.has(p.id);
            const selected = selectedPollId === p.id;
            if (!open) {
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onSelectPoll?.(p.id)}
                    style={{
                      display: "block",
                      width: "100%",
                      textAlign: "left",
                      padding: "0.7rem 0.85rem",
                      borderRadius: "10px",
                      border: `1px solid ${closedBorder}`,
                      background: closedBg,
                      color: fg2,
                      fontWeight: 600,
                      fontSize: "0.9rem",
                      cursor: "pointer",
                    }}
                  >
                    {p.label}
                    <span
                      style={{
                        display: "block",
                        marginTop: "0.2rem",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        color: muted,
                      }}
                    >
                      {done ? "Répondu · résultats" : "Résultats"}
                    </span>
                  </button>
                </li>
              );
            }
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onSelectPoll?.(p.id)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "0.95rem 1rem",
                    borderRadius: "12px",
                    border: selected
                      ? `2px solid ${accent}`
                      : `1px solid ${optionBorder}`,
                    background: selected ? optionBgSelected : optionBg,
                    cursor: "pointer",
                    boxShadow: isDark
                      ? "0 4px 14px rgba(0, 0, 0, 0.28)"
                      : "0 4px 14px rgba(15, 23, 42, 0.04)",
                  }}
                >
                  <span
                    style={{
                      display: "block",
                      fontWeight: 700,
                      color: fg,
                      fontSize: "0.98rem",
                      lineHeight: 1.35,
                    }}
                  >
                    {p.label}
                  </span>
                  <span
                    style={{
                      display: "inline-block",
                      marginTop: "0.4rem",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: done ? doneColor : accent,
                    }}
                  >
                    {done ? "Répondu" : "À répondre"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {(catalogPolls || []).length === 0 && visibleQuizzes.length === 0 ? (
        <div
          role="status"
          data-testid="self-service-no-visible-questions"
          style={{
            margin: "1rem 0",
            padding: "1.1rem 1.15rem",
            borderRadius: "14px",
            border: `1px solid ${cardBorder}`,
            background: cardBg,
            textAlign: "center",
          }}
        >
          <p style={{ margin: 0, fontWeight: 700, color: fg }}>
            Aucune question visible
          </p>
          <p
            style={{
              margin: "0.45rem 0 0",
              fontSize: "0.92rem",
              color: muted,
              lineHeight: 1.45,
            }}
          >
            L’organisateur n’a pas encore proposé de question. Revenez dans un
            instant.
          </p>
        </div>
      ) : mixedCatalog ? null : openPolls.length > 0 ? (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: "0.65rem",
          }}
        >
          {openPolls.map((p) => {
            const done = votedSet.has(p.id);
            const selected = selectedPollId === p.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onSelectPoll?.(p.id)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "0.95rem 1rem",
                    borderRadius: "12px",
                    border: selected
                      ? `2px solid ${accent}`
                      : `1px solid ${optionBorder}`,
                    background: selected ? optionBgSelected : optionBg,
                    cursor: "pointer",
                    boxShadow: isDark
                      ? "0 4px 14px rgba(0, 0, 0, 0.28)"
                      : "0 4px 14px rgba(15, 23, 42, 0.04)",
                  }}
                >
                  <span
                    style={{
                      display: "block",
                      fontWeight: 700,
                      color: fg,
                      fontSize: "0.98rem",
                      lineHeight: 1.35,
                    }}
                  >
                    {p.label}
                  </span>
                  <span
                    style={{
                      display: "inline-block",
                      marginTop: "0.4rem",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: done ? doneColor : accent,
                    }}
                  >
                    {done ? "Répondu" : "À répondre"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : consultationOpen ? (
        <p
          style={{
            margin: "1rem 0",
            textAlign: "center",
            color: muted,
            fontSize: "0.92rem",
          }}
        >
          Aucune question ouverte pour l’instant.
        </p>
      ) : null}

      {!mixedCatalog && closedPolls.length > 0 ? (
        <div style={{ marginTop: "1.75rem" }}>
          <p
            style={{
              margin: "0 0 0.55rem",
              fontSize: "0.8rem",
              fontWeight: 700,
              color: muted,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            Autres questions
          </p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {closedPolls.map((p) => (
              <li key={p.id} style={{ marginBottom: "0.45rem" }}>
                <button
                  type="button"
                  onClick={() => onSelectPoll?.(p.id)}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "0.7rem 0.85rem",
                    borderRadius: "10px",
                    border: `1px solid ${closedBorder}`,
                    background: closedBg,
                    color: fg2,
                    fontWeight: 600,
                    fontSize: "0.9rem",
                    cursor: "pointer",
                  }}
                >
                  {p.label}
                  <span
                    style={{
                      display: "block",
                      marginTop: "0.2rem",
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: muted,
                    }}
                  >
                    {votedSet.has(p.id) ? "Répondu · résultats" : "Résultats"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
