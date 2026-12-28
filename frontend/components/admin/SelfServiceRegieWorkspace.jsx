"use client";

import { useCallback, useMemo, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  isSelfServiceCatalogType,
} from "@/lib/consultationMode";
import { getRegiePollTypeLabel, resolveRegiePollType } from "@/lib/regieDesktopLayout";
import { QuestionTypeIcon } from "@/components/question-editor/QuestionTypeIcon";
import { SelfServiceResultsModal } from "@/components/admin/SelfServiceResultsModal";
import { ContributionModerateButton } from "@/components/results/LotBResults";
import { pollHasPublicContributionModeration } from "@/lib/contributionModeration";
import { withRehearsalQuery } from "@/lib/publicTestParticipation";
import { ContextualHelp } from "@/components/help/ContextualHelp";
import {
  canOfferSelfServiceReplayTestPoll,
  getReplayTestPollBlockedLabel,
  getSelfServiceReplayTestPollConfirmMessage,
} from "@/lib/testModeReplayPoll";
import {
  advancedQuizCatalogVisible,
  advancedQuizPlayModeLabel,
  advancedQuizRegieStatusLabel,
  advancedQuizSelfServiceActions,
  advancedQuizVisibilityLabel,
  formatAdvancedQuizScheduleLabel,
  mergeLandingPlaylist,
} from "@/lib/advancedQuiz";
import { ADVANCED_QUIZ_HELP } from "@/lib/advancedQuizHelp";
import {
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_BORDER,
  LANDING_ADMIN_PURPLE_SOFT,
} from "@/lib/landingAdminTheme";

/**
 * Espace central régie — Libre-service (remplace le pilotage live).
 * @param {{
 *   eventId: string;
 *   selfServiceOpen?: boolean;
 *   polls?: Array<{
 *     id: string;
 *     question?: string | null;
 *     title?: string | null;
 *     type?: string;
 *     status?: string;
 *     leadEnabled?: boolean;
 *     options?: Array<{ id?: string }>;
 *     voteCount?: number;
 *     _count?: { votes?: number };
 *   }> | null;
 *   busy?: boolean;
 *   eventLocked?: boolean;
 *   eventFinished?: boolean;
 *   isTestMode?: boolean;
 *   onChanged?: () => void | Promise<void>;
 *   onAddQuestion?: () => void;
 *   onRequestFinish?: () => void;
 *   onOpenQuiz?: (quiz: Record<string, unknown>) => void;
 *   desktop?: boolean;
 *   advancedQuizzes?: Array<Record<string, unknown>> | null;
 * }} props
 */
export function SelfServiceRegieWorkspace({
  eventId,
  selfServiceOpen = false,
  polls = [],
  busy = false,
  eventLocked = false,
  eventFinished = false,
  isTestMode = false,
  onChanged,
  onContributionCounts,
  onAddQuestion,
  onRequestFinish,
  onOpenQuiz,
  desktop = true,
  advancedQuizzes = [],
}) {
  const quizRows = Array.isArray(advancedQuizzes) ? advancedQuizzes : [];
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [resultsPollId, setResultsPollId] = useState(
    /** @type {string | null} */ (null),
  );
  const [resultsFocusModeration, setResultsFocusModeration] = useState(false);
  const [finishQuizId, setFinishQuizId] = useState(
    /** @type {string | null} */ (null),
  );

  const eligiblePolls = useMemo(
    () =>
      (Array.isArray(polls) ? polls : []).filter(
        (p) =>
          p?.id &&
          String(p.status || "").toUpperCase() !== "ARCHIVED" &&
          isSelfServiceCatalogType(p.type),
      ),
    [polls],
  );

  const activities = useMemo(
    () => mergeLandingPlaylist(eligiblePolls, quizRows),
    [eligiblePolls, quizRows],
  );

  const openIds = useMemo(
    () =>
      new Set(
        eligiblePolls
          .filter((p) => String(p.status || "").toUpperCase() === "ACTIVE")
          .map((p) => p.id),
      ),
    [eligiblePolls],
  );

  const run = useCallback(
    async (fn) => {
      if (!eventId || busy || eventLocked || pending) return;
      setPending(true);
      setError(null);
      try {
        const patch = await fn();
        if (onChanged) onChanged(patch || null);
      } catch (e) {
        setError(e?.message || "Action impossible.");
      } finally {
        setPending(false);
      }
    },
    [eventId, busy, eventLocked, pending, onChanged],
  );

  const setOpen = (open) =>
    run(async () => {
      const path = open ? "open" : "close";
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/consultation/${path}`,
        { method: "POST" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Erreur ${res.status}`);
      return {
        selfServiceOpen:
          typeof body.selfServiceOpen === "boolean" ? body.selfServiceOpen : open,
      };
    });

  const replayPoll = (poll) =>
    run(async () => {
      const res = await adminFetch(
        `${apiBaseBrowser()}/polls/${encodeURIComponent(poll.id)}/replay-test`,
        { method: "POST" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Erreur ${res.status}`);
      return null;
    });

  const togglePollOpen = (pollId, wantOpen) =>
    run(async () => {
      const next = new Set(openIds);
      if (wantOpen) next.add(pollId);
      else next.delete(pollId);
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/consultation/polls`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pollIds: [...next] }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Erreur ${res.status}`);
      return {
        openPollIds: Array.isArray(body.openPollIds) ? body.openPollIds : [...next],
      };
    });

  const runQuizAction = (quizId, suffix, body = {}) =>
    run(async () => {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/advanced-quizzes/${encodeURIComponent(quizId)}${suffix}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || `Erreur ${res.status}`);
      return payload?.quiz ? { quiz: payload.quiz } : null;
    });

  const finished = eventFinished || eventLocked;
  const disabled = busy || finished || pending;
  const canFinish =
    typeof onRequestFinish === "function" && !finished && !busy && !pending;
  const resultsPoll = useMemo(
    () =>
      resultsPollId
        ? eligiblePolls.find((p) => p.id === resultsPollId) || null
        : null,
    [eligiblePolls, resultsPollId],
  );
  const visibleCount =
    openIds.size + quizRows.filter((quiz) => advancedQuizCatalogVisible(quiz)).length;

  return (
    <div
      data-testid="self-service-regie-workspace"
      style={{
        display: "grid",
        gap: desktop ? "1rem" : "0.85rem",
        minWidth: 0,
      }}
    >
      {/* Gestion de la consultation */}
      <section
        style={cardStyle}
        aria-label="Gestion de la consultation"
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "0.75rem 1rem",
          }}
        >
          <div style={{ display: "grid", gap: "0.28rem", minWidth: 0, flex: "1 1 16rem" }}>
            <h3 style={titleStyle}>
              <span aria-hidden style={{ marginRight: "0.35rem" }}>
                ▦
              </span>
              Gestion de la consultation
            </h3>
            <p style={mutedStyle}>
              Les participants choisissent librement leurs questions. Aucune
              régie active nécessaire.
            </p>
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.55rem",
              justifyContent: "flex-end",
            }}
          >
            {!finished ? (
              <button
                type="button"
                disabled={disabled}
                onClick={() => setOpen(!selfServiceOpen)}
                data-testid="self-service-toggle-consultation"
                style={{
                  ...primaryBtnStyle,
                  background: selfServiceOpen
                    ? "linear-gradient(180deg, #fb923c 0%, #ea580c 100%)"
                    : "linear-gradient(180deg, #22c55e 0%, #16a34a 100%)",
                  borderColor: selfServiceOpen ? "#c2410c" : "#15803d",
                  opacity: disabled ? 0.6 : 1,
                  cursor: disabled ? "not-allowed" : "pointer",
                }}
              >
                {selfServiceOpen ? "Mettre en pause" : "Ouvrir la consultation"}
              </button>
            ) : null}
            {typeof onRequestFinish === "function" && !finished ? (
              <button
                type="button"
                disabled={!canFinish}
                onClick={() => onRequestFinish()}
                data-testid="self-service-finish-event"
                title="Terminer définitivement l’événement"
                style={{
                  ...primaryBtnStyle,
                  background:
                    "linear-gradient(180deg, #fb7185 0%, #e11d48 100%)",
                  borderColor: "#be123c",
                  color: "#fff",
                  opacity: canFinish ? 1 : 0.6,
                  cursor: canFinish ? "pointer" : "not-allowed",
                }}
              >
                Terminer l’événement
              </button>
            ) : null}
          </div>
        </div>

        <div
          role="status"
          style={{
            marginTop: "0.95rem",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "0.55rem 0.85rem",
            padding: "0.75rem 0.9rem",
            borderRadius: "12px",
            border: finished
              ? "1px solid #cbd5e1"
              : selfServiceOpen
                ? "1px solid #86efac"
                : "1px solid #fdba74",
            background: finished
              ? "#f8fafc"
              : selfServiceOpen
                ? "#f0fdf4"
                : "#fff7ed",
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.3rem",
              padding: "0.22rem 0.55rem",
              borderRadius: "999px",
              fontSize: "0.74rem",
              fontWeight: 800,
              background: finished
                ? "#e2e8f0"
                : selfServiceOpen
                  ? "#dcfce7"
                  : "#ffedd5",
              color: finished
                ? "#334155"
                : selfServiceOpen
                  ? "#166534"
                  : "#9a3412",
            }}
          >
            {finished ? "Terminé" : selfServiceOpen ? "Ouverte" : "En pause"}
          </span>
          <p
            style={{
              margin: 0,
              fontSize: "0.84rem",
              fontWeight: 600,
              color: "#334155",
              lineHeight: 1.4,
              flex: "1 1 14rem",
            }}
          >
            {finished
              ? "Événement terminé. La consultation est définitivement clôturée. Les votes et résultats sont conservés."
              : selfServiceOpen
                ? "La consultation est ouverte. Les participants peuvent voter sans régisseur."
                : "La consultation est momentanément fermée. Les participants ne peuvent pas encore voter."}
          </p>
        </div>
      </section>

      {/* Activités */}
      <section
        style={cardStyle}
        aria-label="Activités proposées au public"
        data-testid="self-service-activities"
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "0.55rem",
            marginBottom: "0.75rem",
          }}
        >
          <div style={{ display: "grid", gap: "0.28rem", minWidth: 0, flex: "1 1 16rem" }}>
            <h3 style={titleStyle}>
              Activités proposées au public ({visibleCount}/{activities.length}{" "}
              visibles)
            </h3>
            <p style={{ ...mutedStyle, margin: 0 }}>
              Décochez une activité pour la masquer aux participants. Les votes,
              réponses et résultats sont conservés. Un Quiz avancé se pilote comme un bloc.
            </p>
            {isTestMode ? (
              <p style={{ ...mutedStyle, margin: 0 }}>
                MODE TEST — Rejouer une question après avoir mis la consultation
                en pause.
                <ContextualHelp
                  label="Aide rejeu Libre-service"
                  text="Rejouer une question supprime uniquement ses participations TEST. Les autres questions sont conservées. Mettez d’abord la consultation en pause."
                />
              </p>
            ) : null}
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onAddQuestion?.()}
            style={{
              padding: "0.48rem 0.75rem",
              borderRadius: "10px",
              border: "1px solid rgba(167, 139, 250, 0.4)",
              background: "rgba(139, 92, 246, 0.08)",
              color: "#5b21b6",
              fontWeight: 700,
              fontSize: "0.8rem",
              cursor: disabled ? "not-allowed" : "pointer",
            }}
          >
            + Ajouter une question
          </button>
        </div>

        {activities.length === 0 ? (
          <p style={{ ...mutedStyle, margin: 0 }}>
            Aucune activité éligible. Ajoutez un sondage, QCM ou quiz (les
            concours et nuages sont exclus du Libre-service V1).
          </p>
        ) : (
          <ul
            data-testid="self-service-activities-list"
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "grid",
              gap: "0.55rem",
            }}
          >
            {activities.map((item) => {
              if (item.kind === "quiz") {
                return (
                  <li key={`quiz-${item.id}`}>
                    <SelfServiceQuizRegieCard
                      quiz={item.quiz}
                      disabled={disabled}
                      finished={finished}
                      pending={pending}
                      busy={busy}
                      onOpenQuiz={onOpenQuiz}
                      onOpen={() =>
                        void runQuizAction(item.id, "/self-service/open")
                      }
                      onPause={() =>
                        void runQuizAction(item.id, "/self-service/pause")
                      }
                      onFinish={() => setFinishQuizId(item.id)}
                      onToggleVisible={(visible) =>
                        void runQuizAction(item.id, "/self-service/visibility", {
                          visible,
                        })
                      }
                    />
                  </li>
                );
              }
              const p = item.poll;
              const selected = openIds.has(p.id);
              const label =
                (typeof p.question === "string" && p.question.trim()) ||
                (typeof p.title === "string" && p.title.trim()) ||
                "Question";
              const typeLabel = getRegiePollTypeLabel(p);
              const pollType = resolveRegiePollType(p);
              const optCount = Array.isArray(p.options) ? p.options.length : 0;
              const votes =
                Number(p.voteCount ?? p._count?.votes ?? 0) || 0;
              const replayGate = canOfferSelfServiceReplayTestPoll({
                isTestMode,
                selfServiceOpen,
                eventFinished,
                eventLocked,
                busy: disabled,
                poll: {
                  ...p,
                  voteCount: votes,
                  leadCount: p.leadCount ?? p._count?.leads ?? 0,
                },
              });
              return (
                <li
                  key={p.id}
                  data-testid={`self-service-poll-card-${p.id}`}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0.55rem 0.75rem",
                    padding: "0.75rem 0.85rem",
                    borderRadius: "12px",
                    border: selected
                      ? "1px solid #86efac"
                      : "1px solid #e2e8f0",
                    background: selected ? "#f0fdf4" : "#f8fafc",
                  }}
                >
                  <label
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "0.55rem",
                      flex: "1 1 14rem",
                      minWidth: 0,
                      cursor: disabled ? "not-allowed" : "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={disabled}
                      onChange={(e) =>
                        togglePollOpen(p.id, e.target.checked)
                      }
                      style={{ marginTop: "0.2rem" }}
                      aria-label={
                        selected
                          ? `Masquer « ${label} »`
                          : `Sélectionner « ${label} »`
                      }
                    />
                    <span style={{ minWidth: 0 }}>
                      <span
                        style={{
                          display: "block",
                          fontWeight: 700,
                          color: "#0f172a",
                          fontSize: "0.92rem",
                          lineHeight: 1.35,
                        }}
                      >
                        {label}
                      </span>
                      <span
                        style={{
                          display: "block",
                          marginTop: "0.2rem",
                          fontSize: "0.76rem",
                          color: "#64748b",
                          fontWeight: 600,
                        }}
                      >
                        <QuestionTypeIcon type={pollType || p.type} /> {typeLabel}
                        {optCount > 0
                          ? pollType === "RATING"
                            ? ` · ${optCount} note${optCount > 1 ? "s" : ""}`
                            : pollType === "RANKING"
                              ? ` · ${optCount} proposition${optCount > 1 ? "s" : ""}`
                              : pollType === "OPEN_TEXT" || pollType === "WORD_CLOUD"
                                ? ""
                              : ` · Choix (${optCount} réponse${optCount > 1 ? "s" : ""})`
                          : ""}
                      </span>
                    </span>
                  </label>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.25rem",
                      padding: "0.2rem 0.5rem",
                      borderRadius: "999px",
                      fontSize: "0.72rem",
                      fontWeight: 800,
                      background: selected ? "#dcfce7" : "#e2e8f0",
                      color: selected ? "#166534" : "#475569",
                    }}
                  >
                    {selected ? "Visible" : "Masquée"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setResultsFocusModeration(false);
                      setResultsPollId(p.id);
                    }}
                    data-testid={`self-service-results-btn-${p.id}`}
                    style={{
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: "#4338ca",
                      padding: "0.35rem 0.55rem",
                      borderRadius: "8px",
                      border: "1px solid #c7d2fe",
                      background: "#eef2ff",
                      cursor: "pointer",
                    }}
                  >
                    Résultats ({votes}{" "}
                    {["OPEN_TEXT", "WORD_CLOUD"].includes(String(p.type || "").toUpperCase())
                      ? votes !== 1
                        ? "contributions"
                        : "contribution"
                      : votes !== 1
                        ? "votes"
                        : "vote"})
                  </button>
                  {pollHasPublicContributionModeration(p) ? (
                    <ContributionModerateButton
                      poll={p}
                      onClick={() => {
                        setResultsFocusModeration(true);
                        setResultsPollId(p.id);
                      }}
                    />
                  ) : null}
                  {isTestMode ? (
                    <button
                      type="button"
                      data-testid={`self-service-replay-btn-${p.id}`}
                      disabled={!replayGate.ok || disabled}
                      title={
                        replayGate.ok
                          ? "Efface les participations TEST de cette question uniquement."
                          : getReplayTestPollBlockedLabel(replayGate.reason)
                      }
                      onClick={() => {
                        if (!replayGate.ok || disabled) return;
                        if (typeof window === "undefined") return;
                        const ok = window.confirm(
                          getSelfServiceReplayTestPollConfirmMessage(p),
                        );
                        if (!ok) return;
                        void replayPoll(p);
                      }}
                      style={{
                        fontSize: "0.78rem",
                        fontWeight: 800,
                        color: replayGate.ok ? "#92400e" : "#94a3b8",
                        padding: "0.35rem 0.55rem",
                        borderRadius: "8px",
                        border: replayGate.ok
                          ? "1px solid #f59e0b"
                          : "1px solid #e2e8f0",
                        background: replayGate.ok ? "#fef3c7" : "#f8fafc",
                        cursor:
                          !replayGate.ok || disabled ? "not-allowed" : "pointer",
                        opacity: !replayGate.ok || disabled ? 0.7 : 1,
                      }}
                    >
                      Rejouer la question
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {error ? (
        <p
          role="alert"
          style={{ margin: 0, fontSize: "0.84rem", color: "#b91c1c", fontWeight: 700 }}
        >
          {error}
        </p>
      ) : null}

      <SelfServiceResultsModal
        open={Boolean(resultsPollId && resultsPoll)}
        poll={resultsPoll}
        focusModeration={resultsFocusModeration}
        onChanged={() => {
          void onChanged?.();
        }}
        onCounts={(data) => {
          if (resultsPoll?.id) onContributionCounts?.(resultsPoll.id, data);
        }}
        onClose={() => {
          setResultsPollId(null);
          setResultsFocusModeration(false);
        }}
      />

      {finishQuizId ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="avote-quiz-finish-modal-title"
          data-testid="self-service-quiz-finish-modal"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 90,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            background: "rgba(15, 23, 42, 0.45)",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !pending) setFinishQuizId(null);
          }}
        >
          <div
            style={{
              width: "min(480px, 100%)",
              borderRadius: "14px",
              background: "#fff",
              border: "1px solid #e2e8f0",
              boxShadow: "0 18px 50px rgba(15, 23, 42, 0.22)",
              padding: "1.15rem 1.2rem 1.05rem",
              boxSizing: "border-box",
            }}
          >
            <h3
              id="avote-quiz-finish-modal-title"
              style={{
                margin: "0 0 0.7rem",
                fontSize: "1.1rem",
                fontWeight: 780,
                color: "#0f172a",
                letterSpacing: "-0.02em",
              }}
            >
              Terminer définitivement le quiz ?
            </h3>
            <div
              style={{
                margin: "0 0 1rem",
                color: "#475569",
                fontSize: "0.9rem",
                lineHeight: 1.5,
                display: "flex",
                flexDirection: "column",
                gap: "0.65rem",
              }}
            >
              <p style={{ margin: 0 }}>
                Le quiz ne pourra pas être rouvert. Les nouvelles participations
                seront fermées.
              </p>
              <p style={{ margin: 0 }}>
                Les participants ayant déjà commencé disposent de 15 minutes pour
                terminer leur tentative.
              </p>
              <p style={{ margin: 0 }}>Les résultats sont conservés.</p>
              <p style={{ margin: 0, fontWeight: 700, color: "#991b1b" }}>
                Cette action est irréversible.
              </p>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                flexWrap: "wrap",
                gap: "0.5rem",
              }}
            >
              <button
                type="button"
                disabled={pending}
                onClick={() => setFinishQuizId(null)}
                style={{
                  padding: "0.55rem 0.9rem",
                  fontSize: "0.88rem",
                  fontWeight: 650,
                  borderRadius: "10px",
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: "#334155",
                  cursor: pending ? "not-allowed" : "pointer",
                }}
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={pending}
                data-testid="self-service-quiz-finish-confirm"
                onClick={() => {
                  const quizId = finishQuizId;
                  setFinishQuizId(null);
                  if (quizId) void runQuizAction(quizId, "/self-service/finish");
                }}
                style={{
                  padding: "0.55rem 0.95rem",
                  fontSize: "0.88rem",
                  fontWeight: 750,
                  borderRadius: "10px",
                  border: "none",
                  background: pending ? "#fca5a5" : "#dc2626",
                  color: "#fff",
                  cursor: pending ? "not-allowed" : "pointer",
                }}
              >
                Terminer le quiz
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Aperçu de la salle — affiché dans la colonne Partage & accès en Libre-service.
 * @param {{ slug?: string | null; rehearsalToken?: string | null; compact?: boolean }} props
 */
export function SelfServiceRoomPreview({
  slug = null,
  rehearsalToken = null,
  compact = true,
}) {
  const hasRehearsal =
    typeof rehearsalToken === "string" && rehearsalToken.trim().length > 0;
  const joinPublicHref = slug
    ? `/join/${encodeURIComponent(slug)}`
    : null;
  const joinTestHref =
    slug && hasRehearsal
      ? withRehearsalQuery(joinPublicHref, rehearsalToken)
      : null;
  const linkStyle = {
    ...primaryBtnStyle,
    width: "100%",
    boxSizing: "border-box",
    minHeight: compact ? "2.1rem" : "2.75rem",
    padding: "0.4rem 0.65rem",
    fontSize: compact ? "0.78rem" : "0.9rem",
    whiteSpace: "normal",
    textAlign: "center",
    overflowWrap: "break-word",
    textDecoration: "none",
    boxShadow: "0 6px 14px rgba(15, 23, 42, 0.1)",
  };

  return (
    <section
      data-testid="self-service-room-preview"
      aria-label="Aperçu de la salle publique"
      style={{
        border: "1px solid rgba(148, 163, 184, 0.18)",
        borderRadius: compact ? "14px" : "18px",
        background: compact ? "rgba(255,255,255,0.78)" : "#fff",
        boxShadow: compact ? undefined : "0 10px 28px rgba(15, 23, 42, 0.06)",
        padding: compact ? "0.65rem 0.75rem" : "0.85rem 1rem",
        boxSizing: "border-box",
        minWidth: 0,
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: "0.55rem",
      }}
    >
      <div style={{ display: "grid", gap: "0.25rem", minWidth: 0 }}>
        <h3
          style={{
            ...titleStyle,
            fontSize: compact ? "0.76rem" : "0.92rem",
            letterSpacing: 0,
            lineHeight: 1.3,
          }}
        >
          {hasRehearsal
            ? "Aperçu salle — TEST ou public"
            : "Aperçu de la salle publique"}
        </h3>
        <p
          style={{
            ...mutedStyle,
            margin: 0,
            fontSize: compact ? "0.72rem" : "0.84rem",
            lineHeight: 1.35,
          }}
        >
          {hasRehearsal
            ? "TEST : essais d’équipe. Public : salle d’attente tant que MODE TEST."
            : "Voyez exactement ce que voient les participants."}
        </p>
      </div>
      {joinPublicHref ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr)",
            gap: "0.45rem",
          }}
        >
          {joinTestHref ? (
            <a
              href={joinTestHref}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="self-service-open-test"
              style={{
                ...linkStyle,
                background:
                  "linear-gradient(180deg, #fb923c 0%, #ea580c 100%)",
                borderColor: "#c2410c",
              }}
            >
              Ouvrir le test ↗
            </a>
          ) : null}
          <a
            href={joinPublicHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="self-service-open-public"
            style={{
              ...linkStyle,
              background: hasRehearsal
                ? "linear-gradient(180deg, #22c55e 0%, #16a34a 100%)"
                : "linear-gradient(180deg, #6366f1 0%, #4f46e5 100%)",
              borderColor: hasRehearsal ? "#15803d" : "#4338ca",
            }}
          >
            {hasRehearsal ? "Ouvrir la salle publique ↗" : "Ouvrir la salle ↗"}
          </a>
        </div>
      ) : null}
    </section>
  );
}

function SelfServiceQuizRegieCard({
  quiz,
  disabled,
  finished,
  pending,
  busy,
  onOpenQuiz,
  onOpen,
  onPause,
  onFinish,
  onToggleVisible,
}) {
  const title = String(quiz?.title || "").trim() || "Quiz sans titre";
  const count = Number(quiz?.questionCount ?? quiz?.questions?.length ?? 0) || 0;
  const started = Number(quiz?.startedAttempts || 0) || 0;
  const completed = Number(quiz?.completedAttempts || 0) || 0;
  const locked = Boolean(quiz?.locked);
  const actions = advancedQuizSelfServiceActions(quiz);
  const openAt = formatAdvancedQuizScheduleLabel(quiz?.scheduledOpenAt);
  const closeAt = formatAdvancedQuizScheduleLabel(quiz?.scheduledCloseAt);
  const catalogVisible = advancedQuizCatalogVisible(quiz);
  const canToggleVisibility = ["RUNNING", "FINISHED"].includes(
    String(quiz?.status || "").toUpperCase(),
  );
  const selected = catalogVisible;

  return (
    <article
      data-testid={`self-service-quiz-card-${quiz.id}`}
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "0.55rem 0.75rem",
        padding: "0.75rem 0.85rem",
        borderRadius: "12px",
        border: selected
          ? `1px solid ${LANDING_ADMIN_PURPLE_BORDER}`
          : "1px solid #e2e8f0",
        background: selected ? LANDING_ADMIN_PURPLE_SOFT : "#f8fafc",
      }}
    >
      <label
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "0.55rem",
          flex: "1 1 14rem",
          minWidth: 0,
          cursor: disabled || !canToggleVisibility ? "not-allowed" : "pointer",
        }}
      >
        <input
          type="checkbox"
          checked={catalogVisible}
          disabled={disabled || !canToggleVisibility}
          data-testid={`self-service-quiz-visible-${quiz.id}`}
          onChange={(event) => onToggleVisible?.(event.target.checked)}
          style={{ marginTop: "0.2rem" }}
          aria-label={
            catalogVisible ? `Masquer « ${title} »` : `Afficher « ${title} »`
          }
        />
        <span style={{ minWidth: 0 }}>
          <span
            style={{
              display: "block",
              fontWeight: 700,
              color: "#0f172a",
              fontSize: "0.92rem",
              lineHeight: 1.35,
            }}
          >
            {title}
          </span>
          <span
            style={{
              display: "block",
              marginTop: "0.2rem",
              fontSize: "0.76rem",
              color: "#64748b",
              fontWeight: 600,
            }}
          >
            Quiz avancé · {advancedQuizPlayModeLabel(quiz)} · {count} question
            {count > 1 ? "s" : ""}
          </span>
        </span>
      </label>
      <span
        data-testid={`self-service-quiz-visibility-${quiz.id}`}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.25rem",
          padding: "0.2rem 0.5rem",
          borderRadius: "999px",
          fontSize: "0.72rem",
          fontWeight: 800,
          background: selected ? "#ede9fe" : "#e2e8f0",
          color: selected ? "#5b21b6" : "#475569",
        }}
      >
        {advancedQuizVisibilityLabel(quiz)}
      </span>
      <span
        data-testid={`self-service-quiz-status-${quiz.id}`}
        style={quizBadgeStyle}
      >
        {advancedQuizRegieStatusLabel(quiz)}
      </span>
      <p style={{ margin: 0, fontSize: "0.78rem", color: "#64748b", fontWeight: 650 }}>
        {started} commencée{started > 1 ? "s" : ""}
        {" · "}
        {completed} terminée{completed > 1 ? "s" : ""}
      </p>
      {openAt || closeAt ? (
        <p
          data-testid={`self-service-quiz-schedule-${quiz.id}`}
          style={{ margin: 0, fontSize: "0.76rem", color: "#6d28d9", fontWeight: 600 }}
        >
          {openAt ? `Ouverture programmée : ${openAt}` : null}
          {openAt && closeAt ? " · " : null}
          {closeAt ? `Fermeture programmée : ${closeAt}` : null}
        </p>
      ) : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginLeft: "auto" }}>
        {actions.canComplete ? (
          <button
            type="button"
            data-testid={`self-service-quiz-complete-${quiz.id}`}
            onClick={() => onOpenQuiz?.(quiz)}
            style={quizActionStyle}
          >
            Compléter le quiz
          </button>
        ) : null}
        {actions.canConsult || locked || finished ? (
          <button
            type="button"
            data-testid={`self-service-quiz-config-${quiz.id}`}
            onClick={() => onOpenQuiz?.(quiz)}
            style={quizActionStyle}
          >
            {locked || finished || actions.canConsult ? "Consulter le quiz" : "Configuration"}
          </button>
        ) : actions.canOpen ? (
          <button
            type="button"
            data-testid={`self-service-quiz-config-${quiz.id}`}
            onClick={() => onOpenQuiz?.(quiz)}
            style={quizActionStyle}
          >
            Consulter le quiz
          </button>
        ) : null}
        {!finished ? (
          <>
            {actions.canOpen ? (
              <span className="aq-action-help" style={{ display: "inline-flex", gap: "0.25rem" }}>
                <button
                  type="button"
                  disabled={disabled || pending || busy}
                  data-testid={`self-service-quiz-open-${quiz.id}`}
                  onClick={onOpen}
                  style={quizActionStyle}
                >
                  Ouvrir les participations
                </button>
                <ContextualHelp
                  text={ADVANCED_QUIZ_HELP.selfServiceOpen}
                  label="Ouvrir les participations"
                />
              </span>
            ) : null}
            {actions.canPause ? (
              <span style={{ display: "inline-flex", gap: "0.25rem" }}>
                <button
                  type="button"
                  disabled={disabled || pending || busy}
                  data-testid={`self-service-quiz-pause-${quiz.id}`}
                  onClick={onPause}
                  style={quizActionStyle}
                >
                  Mettre en pause
                </button>
                <ContextualHelp
                  text={ADVANCED_QUIZ_HELP.selfServicePause}
                  label="Mettre en pause"
                />
              </span>
            ) : null}
            {actions.canResume ? (
              <span style={{ display: "inline-flex", gap: "0.25rem" }}>
                <button
                  type="button"
                  disabled={disabled || pending || busy}
                  data-testid={`self-service-quiz-resume-${quiz.id}`}
                  onClick={onOpen}
                  style={quizActionStyle}
                >
                  Reprendre les participations
                </button>
                <ContextualHelp
                  text={ADVANCED_QUIZ_HELP.selfServiceResume}
                  label="Reprendre les participations"
                />
              </span>
            ) : null}
            {actions.canFinish ? (
              <span style={{ display: "inline-flex", gap: "0.25rem" }}>
                <button
                  type="button"
                  disabled={disabled || pending || busy}
                  data-testid={`self-service-quiz-finish-${quiz.id}`}
                  onClick={onFinish}
                  style={quizActionStyle}
                >
                  Terminer le quiz
                </button>
                <ContextualHelp
                  text={ADVANCED_QUIZ_HELP.selfServiceFinish}
                  label="Terminer le quiz"
                />
              </span>
            ) : null}
          </>
        ) : null}
      </div>
    </article>
  );
}

const cardStyle = {
  padding: "1.05rem 1.1rem",
  borderRadius: "16px",
  border: "1px solid #e2e8f0",
  background:
    "linear-gradient(180deg, rgba(255,255,255,0.99) 0%, rgba(248,250,252,0.96) 100%)",
  boxShadow: "0 12px 28px rgba(15, 23, 42, 0.04)",
  boxSizing: "border-box",
};

const titleStyle = {
  margin: 0,
  fontSize: "1.02rem",
  fontWeight: 800,
  color: "#0f172a",
  letterSpacing: "-0.02em",
};

const mutedStyle = {
  margin: 0,
  fontSize: "0.84rem",
  color: "#64748b",
  lineHeight: 1.45,
  fontWeight: 500,
};

const primaryBtnStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "0.35rem",
  minHeight: "2.75rem",
  padding: "0.65rem 1.1rem",
  borderRadius: "12px",
  border: "1px solid transparent",
  color: "#fff",
  fontWeight: 800,
  fontSize: "0.9rem",
  whiteSpace: "nowrap",
  boxShadow: "0 12px 24px rgba(15, 23, 42, 0.12)",
  flexShrink: 0,
};

const quizBadgeStyle = {
  display: "inline-flex",
  alignItems: "center",
  padding: "0.18rem 0.5rem",
  borderRadius: "999px",
  border: `1px solid ${LANDING_ADMIN_PURPLE_BORDER}`,
  background: "#fff",
  color: LANDING_ADMIN_PURPLE,
  fontSize: "0.7rem",
  fontWeight: 800,
};

const quizActionStyle = {
  fontSize: "0.78rem",
  fontWeight: 700,
  color: "#5b21b6",
  padding: "0.35rem 0.55rem",
  borderRadius: "8px",
  border: `1px solid ${LANDING_ADMIN_PURPLE_BORDER}`,
  background: "#fff",
  cursor: "pointer",
};
