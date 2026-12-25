"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_URL } from "@/lib/config";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { getOrCreateVoterSessionId } from "@/lib/votes/voter-session";
import { participantFetchInit } from "@/lib/publicTestParticipation";
import {
  advancedQuizAttemptsLabel,
  formatAdvancedQuizProgressLabel,
} from "@/lib/advancedQuiz";

function readError(body, status) {
  if (body && typeof body === "object" && typeof body.error === "string") {
    return body.error;
  }
  return `Erreur ${status}`;
}

function formatDuration(seconds) {
  const n = Math.trunc(Number(seconds));
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n < 60) return `${n} s`;
  const min = Math.floor(n / 60);
  const rest = n % 60;
  return rest ? `${min} min ${rest} s` : `${min} min`;
}

function optionLabel(options, optionId) {
  const row = (options || []).find((option) => option.id === optionId);
  return row?.label || "Réponse";
}

/**
 * Parcours participant du Quiz avancé, dans la salle Libre-service existante.
 */
export function AdvancedQuizParticipantPlay({
  slug,
  quizId,
  rehearsalToken = null,
  accent = "#6d28d9",
  isDark = false,
  palette = null,
  onBack,
  liveRevision = 0,
}) {
  const fg = palette?.fg || (isDark ? "#f8fafc" : "#0f172a");
  const muted = palette?.muted || (isDark ? "#94a3b8" : "#64748b");
  const cardBg = isDark
    ? "color-mix(in srgb, #7c3aed 18%, rgba(15, 23, 42, 0.82))"
    : "#f8f5ff";
  const cardBorder = isDark ? "rgba(196, 181, 253, 0.4)" : "#ddd6fe";
  const quizAccent = isDark ? "#ddd6fe" : "#6d28d9";

  const [home, setHome] = useState(null);
  const [play, setPlay] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [chosenPseudo, setChosenPseudo] = useState("");
  const [selected, setSelected] = useState([]);
  const [remainingMs, setRemainingMs] = useState(null);
  const playRef = useRef(null);
  const submitLockRef = useRef(false);
  playRef.current = play;

  const sessionId = useMemo(() => getOrCreateVoterSessionId(), []);

  const api = useCallback(
    async (path, options = {}) => {
      const params = new URLSearchParams();
      if (sessionId) params.set("voterSessionId", sessionId);
      const join = path.includes("?") ? "&" : "?";
      const res = await fetch(
        `${API_URL}/events/slug/${encodeURIComponent(slug)}/advanced-quizzes/${encodeURIComponent(quizId)}${path}${join}${params.toString()}`,
        participantFetchInit(rehearsalToken, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
          },
        }),
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(readError(body, res.status));
        err.status = res.status;
        err.code = body?.code;
        throw err;
      }
      return body;
    },
    [quizId, rehearsalToken, sessionId, slug],
  );

  const loadHome = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const body = await api("");
      setHome(body.home || null);
      setPlay(null);
    } catch (e) {
      setError(e?.message || "Quiz indisponible.");
      if (e?.status === 404) onBack?.();
    } finally {
      setBusy(false);
    }
  }, [api, onBack]);

  useEffect(() => {
    void loadHome();
  }, [loadHome]);

  useEffect(() => {
    if (!liveRevision) return undefined;
    const current = playRef.current;
    if (current?.attemptId && current.finished) {
      let cancelled = false;
      (async () => {
        try {
          const body = await api(`/attempts/${encodeURIComponent(current.attemptId)}`);
          if (!cancelled) setPlay(body.play || current);
        } catch {
          /* la consultation reste affichée si la relecture échoue */
        }
      })();
      return () => {
        cancelled = true;
      };
    }
    if (current && !current.finished) return undefined;
    void loadHome();
    return undefined;
  }, [api, liveRevision, loadHome]);

  useEffect(() => {
    const expiresAt = play?.question?.expiresAt;
    if (!expiresAt || play?.question?.locked) {
      setRemainingMs(play?.question?.remainingMs ?? null);
      return undefined;
    }
    const tick = () => {
      setRemainingMs(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [play?.question?.expiresAt, play?.question?.locked, play?.question?.remainingMs]);

  useEffect(() => {
    if (!play?.attemptId || play.finished || play.question?.locked) return undefined;
    if (remainingMs == null || remainingMs > 0) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const body = await api(`/attempts/${encodeURIComponent(play.attemptId)}/answer`, {
          method: "POST",
          body: JSON.stringify({
            voterSessionId: sessionId,
            questionId: play.question?.id,
            optionIds: [],
          }),
        });
        if (!cancelled) {
          setPlay(body.play || null);
          setSelected([]);
        }
      } catch {
        /* le serveur refuse une validation tardive ; l’état sera relu */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api, play, remainingMs, sessionId]);

  async function start(intent) {
    setBusy(true);
    setError(null);
    try {
      const body = await api("/attempts", {
        method: "POST",
        body: JSON.stringify({
          voterSessionId: sessionId,
          chosenPseudo,
          intent,
        }),
      });
      setPlay(body.play || null);
      setSelected([]);
    } catch (e) {
      setError(e?.message || "Impossible de commencer.");
    } finally {
      setBusy(false);
    }
  }

  async function consultResult() {
    if (!home?.lastAttemptId) return;
    setBusy(true);
    setError(null);
    try {
      const body = await api(`/attempts/${encodeURIComponent(home.lastAttemptId)}`);
      setPlay(body.play || null);
    } catch (e) {
      setError(e?.message || "Résultat indisponible.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!play?.attemptId || play.question?.locked) return;
    if (selected.length < 1 || submitLockRef.current || busy) return;
    submitLockRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const body = await api(`/attempts/${encodeURIComponent(play.attemptId)}/answer`, {
        method: "POST",
        body: JSON.stringify({
          voterSessionId: sessionId,
          questionId: play.question?.id,
          optionIds: selected,
        }),
      });
      setPlay(body.play || null);
      setSelected([]);
    } catch (e) {
      setError(e?.message || "Validation impossible.");
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  }

  async function continuePlay() {
    if (!play?.attemptId || submitLockRef.current || busy) return;
    submitLockRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const body = await api(`/attempts/${encodeURIComponent(play.attemptId)}/continue`, {
        method: "POST",
        body: JSON.stringify({ voterSessionId: sessionId }),
      });
      setPlay(body.play || null);
      setSelected([]);
    } catch (e) {
      setError(e?.message || "Impossible de continuer.");
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  }

  function toggleOption(optionId) {
    if (play?.question?.locked || busy) return;
    if (play?.question?.allowMultiple) {
      setSelected((prev) =>
        prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId],
      );
      return;
    }
    setSelected([optionId]);
  }

  const cover = resolveApiAssetUrlNullable(home?.coverUrl);
  const showScore = play && typeof play.score === "number";
  const remainingSec = Math.ceil((remainingMs ?? play?.question?.remainingMs ?? 0) / 1000);
  const timerUrgent = remainingSec <= 5;
  const progressLabel = formatAdvancedQuizProgressLabel(
    (play?.currentIndex ?? 0) + 1,
    play?.questionCount,
  );
  const primaryBtn = {
    minHeight: "48px",
    padding: "0.75rem 1.15rem",
    borderRadius: "12px",
    border: "1px solid #5b21b6",
    background: "linear-gradient(180deg, #7c3aed 0%, #6d28d9 100%)",
    color: "#fff",
    fontWeight: 800,
    cursor: busy ? "not-allowed" : "pointer",
  };
  const secondaryBtn = {
    minHeight: "44px",
    padding: "0.55rem 0.85rem",
    borderRadius: "10px",
    border: `1px solid ${cardBorder}`,
    background: isDark ? "rgba(15, 23, 42, 0.55)" : "#fff",
    color: fg,
    fontWeight: 700,
    cursor: "pointer",
  };

  function renderCorrection(row) {
    const selectedIds = Array.isArray(row.selectedOptionIds) ? row.selectedOptionIds : [];
    const correctIds = Array.isArray(row.correctOptionIds) ? row.correctOptionIds : [];
    return (
      <article
        key={row.id}
        style={{
          marginTop: "0.75rem",
          padding: "0.85rem 0.9rem",
          borderRadius: "12px",
          border: `1px solid ${cardBorder}`,
          background: isDark ? "rgba(15, 23, 42, 0.35)" : "#fff",
        }}
      >
        <strong style={{ display: "block", lineHeight: 1.4 }}>{row.question}</strong>
        <p style={{ margin: "0.4rem 0 0", color: muted, fontSize: "0.88rem" }}>
          Votre réponse :{" "}
          {selectedIds.length
            ? selectedIds.map((id) => optionLabel(row.options, id)).join(", ")
            : "Aucune réponse"}
        </p>
        {correctIds.length ? (
          <p style={{ margin: "0.25rem 0 0", color: muted, fontSize: "0.88rem" }}>
            Bonne{correctIds.length > 1 ? "s" : ""} réponse
            {correctIds.length > 1 ? "s" : ""} :{" "}
            {correctIds.map((id) => optionLabel(row.options, id)).join(", ")}
          </p>
        ) : null}
        <p
          style={{
            margin: "0.35rem 0 0",
            fontWeight: 800,
            color: row.correct ? "#15803d" : "#b91c1c",
          }}
        >
          {row.correct ? "Correct" : "Incorrect"}
          {typeof row.points === "number" ? ` · ${row.points} point${row.points > 1 ? "s" : ""}` : ""}
          {typeof row.bonus === "number" && row.bonus > 0 ? ` · Bonus rapidité : ${row.bonus}` : ""}
        </p>
        {row.explanation ? <p style={{ margin: "0.4rem 0 0", lineHeight: 1.45 }}>{row.explanation}</p> : null}
      </article>
    );
  }

  return (
    <div
      data-testid="advanced-quiz-participant-play"
      style={{
        width: "100%",
        maxWidth: "min(48rem, 100%)",
        margin: "0 auto",
        color: fg,
      }}
    >
      {!play?.finished ? (
        <button type="button" onClick={onBack} style={{ ...secondaryBtn, marginBottom: "0.85rem" }}>
          ← Retour à l’événement
        </button>
      ) : null}

      {error ? (
        <p role="alert" style={{ color: "#b91c1c", fontWeight: 700 }}>
          {error}
        </p>
      ) : null}

      {!play && home ? (
        <section
          data-testid="advanced-quiz-home"
          style={{
            padding: "1.15rem 1.1rem",
            borderRadius: "14px",
            border: `1px solid ${cardBorder}`,
            background: cardBg,
          }}
        >
          <p
            style={{
              margin: "0 0 0.45rem",
              fontSize: "0.72rem",
              fontWeight: 800,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: quizAccent,
            }}
          >
            Quiz avancé
          </p>
          {cover ? (
            <img
              src={cover}
              alt=""
              style={{
                width: "100%",
                maxHeight: "10.5rem",
                objectFit: "cover",
                borderRadius: "10px",
                marginBottom: "0.8rem",
              }}
            />
          ) : null}
          <h2 style={{ margin: "0 0 0.45rem", fontSize: "1.35rem", lineHeight: 1.25 }}>{home.title}</h2>
          {home.canConsultResult ? (
            <p style={{ margin: "0 0 0.45rem", fontWeight: 750, color: muted }}>Quiz terminé</p>
          ) : null}
          {home.description ? (
            <p style={{ margin: "0 0 0.45rem", color: muted, lineHeight: 1.45 }}>{home.description}</p>
          ) : null}
          {home.introMessage ? (
            <p style={{ margin: "0 0 0.7rem", lineHeight: 1.45 }}>{home.introMessage}</p>
          ) : null}
          <dl
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr)",
              gap: "0.38rem",
              margin: 0,
              color: muted,
              fontSize: "0.92rem",
              lineHeight: 1.4,
            }}
          >
            <div>
              {home.questionCount} question{home.questionCount > 1 ? "s" : ""}
              {home.playModeLabel ? ` · ${home.playModeLabel}` : ""}
            </div>
            {home.durationSec ? <div>Durée par question : {formatDuration(home.durationSec)}</div> : null}
            {typeof home.maxPoints === "number" ? <div>Score maximum : {home.maxPoints} points</div> : null}
            <div>{home.identityModeLabel}</div>
            <div data-testid="advanced-quiz-attempts-rule">
              {advancedQuizAttemptsLabel(home)}
            </div>
            {typeof home.lastScore === "number" ? (
              <div>
                Score : {home.lastScore}
                {typeof home.maxPoints === "number" ? ` / ${home.maxPoints}` : ""}
              </div>
            ) : null}
          </dl>
          {home.identityMode === "CHOSEN_PSEUDO" && home.canStart ? (
            <label style={{ display: "grid", gap: "0.35rem", margin: "0.85rem 0 0" }}>
              <span>Votre pseudo</span>
              <input
                value={chosenPseudo}
                onChange={(event) => setChosenPseudo(event.target.value)}
                maxLength={30}
                style={{
                  minHeight: "44px",
                  borderRadius: "10px",
                  border: `1px solid ${cardBorder}`,
                  padding: "0.5rem 0.7rem",
                }}
              />
            </label>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", marginTop: "1rem" }}>
            {home.canResume ? (
              <button type="button" disabled={busy} onClick={() => void start("resume")} style={primaryBtn}>
                Reprendre le quiz
              </button>
            ) : null}
            {home.canStart && !home.canConsultResult ? (
              <button type="button" disabled={busy} onClick={() => void start("start")} style={primaryBtn}>
                Commencer le quiz
              </button>
            ) : null}
            {home.canConsultResult && !home.canResume ? (
              <button type="button" disabled={busy} onClick={() => void consultResult()} style={primaryBtn}>
                Consulter mon résultat
              </button>
            ) : null}
            {home.canReplay ? (
              <button type="button" disabled={busy} onClick={() => void start("replay")} style={secondaryBtn}>
                Rejouer
              </button>
            ) : null}
          </div>
          {!home.canResume &&
          !home.canStart &&
          !home.canConsultResult &&
          !home.canReplay ? (
            <p
              data-testid="advanced-quiz-closed-message"
              style={{ margin: "0.85rem 0 0", fontWeight: 700, color: muted }}
            >
              {home.participationMessage ||
                (home.participationPaused || home.catalogStatus === "PAUSED"
                  ? "Participations temporairement suspendues"
                  : "Participations terminées")}
            </p>
          ) : home.participationMessage && !home.canStart && !home.canResume ? (
            <p
              data-testid="advanced-quiz-closed-message"
              style={{ margin: "0.85rem 0 0", fontWeight: 700, color: muted }}
            >
              {home.participationMessage}
            </p>
          ) : null}
        </section>
      ) : null}

      {play && !play.finished ? (
        <section
          data-testid="advanced-quiz-question"
          style={{
            padding: "1.15rem 1.1rem 1.2rem",
            borderRadius: "14px",
            border: `1px solid ${cardBorder}`,
            background: cardBg,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "0.65rem",
              flexWrap: "wrap",
              marginBottom: "0.85rem",
            }}
          >
            <p
              data-testid="advanced-quiz-progress"
              style={{ margin: 0, color: muted, fontWeight: 750, fontSize: "0.92rem" }}
            >
              {progressLabel}
            </p>
            {play.question?.timerSec ? (
              <p
                data-testid="advanced-quiz-timer"
                style={{
                  margin: 0,
                  minWidth: "4.4rem",
                  textAlign: "center",
                  padding: "0.28rem 0.65rem",
                  borderRadius: "999px",
                  fontWeight: 800,
                  fontSize: "0.95rem",
                  color: timerUrgent ? "#9a3412" : quizAccent,
                  background: timerUrgent
                    ? isDark
                      ? "rgba(154, 52, 18, 0.28)"
                      : "#ffedd5"
                    : isDark
                      ? "rgba(124, 58, 237, 0.28)"
                      : "#ede9fe",
                }}
              >
                {remainingSec} s
              </p>
            ) : null}
          </div>
          {showScore ? (
            <p style={{ margin: "0 0 0.55rem", fontWeight: 700 }}>
              Score : {play.score}
              {play.maxPoints != null ? ` / ${play.maxPoints}` : ""}
            </p>
          ) : null}
          <h2 style={{ fontSize: "clamp(1.2rem, 3.4vw, 1.45rem)", margin: "0 0 0.5rem", lineHeight: 1.3 }}>
            {play.question?.question}
          </h2>
          {play.question?.description ? (
            <p style={{ color: muted, margin: "0 0 0.75rem", lineHeight: 1.45 }}>{play.question.description}</p>
          ) : null}
          {!play.question?.locked ? (
            <p style={{ margin: "0 0 0.75rem", color: muted, fontSize: "0.9rem", lineHeight: 1.4 }}>
              {play.question?.allowMultiple
                ? "Plusieurs réponses possibles. Sélectionnez-les, puis validez."
                : "Choisissez une réponse, puis validez."}
            </p>
          ) : null}
          <div
            role={play.question?.allowMultiple ? "group" : "radiogroup"}
            aria-label="Propositions"
            style={{ display: "grid", gap: "0.65rem" }}
          >
            {(play.question?.options || []).map((option) => {
              const active = selected.includes(option.id);
              const chosen = (play.question?.review?.optionIds || []).includes(option.id);
              const revealed = Array.isArray(play.question?.correctOptionIds);
              const correct = revealed && play.question.correctOptionIds.includes(option.id);
              const wrongChosen = revealed && chosen && !correct;
              const image = resolveApiAssetUrlNullable(option.imageUrl);
              const selectedNow = active || chosen;
              return (
                <button
                  key={option.id}
                  type="button"
                  role={play.question?.allowMultiple ? "checkbox" : "radio"}
                  aria-checked={selectedNow}
                  aria-pressed={selectedNow}
                  disabled={Boolean(play.question?.locked) || busy}
                  onClick={() => toggleOption(option.id)}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "0.7rem",
                    width: "100%",
                    textAlign: "left",
                    minHeight: "52px",
                    padding: "0.85rem 0.95rem",
                    borderRadius: "12px",
                    border: `2px solid ${
                      correct
                        ? "#16a34a"
                        : wrongChosen
                          ? "#dc2626"
                          : selectedNow
                            ? quizAccent
                            : cardBorder
                    }`,
                    background: correct
                      ? "#dcfce7"
                      : wrongChosen
                        ? "#fee2e2"
                        : selectedNow
                          ? isDark
                            ? "rgba(124, 58, 237, 0.38)"
                            : "#ede9fe"
                          : isDark
                            ? "rgba(15, 23, 42, 0.45)"
                            : "#fff",
                    color: fg,
                    cursor: play.question?.locked || busy ? "default" : "pointer",
                    boxShadow: selectedNow && !revealed ? "0 0 0 3px rgba(109, 40, 217, 0.16)" : "none",
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      flex: "0 0 1.25rem",
                      width: "1.25rem",
                      height: "1.25rem",
                      marginTop: "0.12rem",
                      borderRadius: play.question?.allowMultiple ? "6px" : "999px",
                      border: `2px solid ${selectedNow ? quizAccent : cardBorder}`,
                      background: selectedNow ? quizAccent : "transparent",
                      color: "#fff",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "0.78rem",
                      fontWeight: 800,
                      lineHeight: 1,
                    }}
                  >
                    {selectedNow ? "✓" : ""}
                  </span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    {image ? (
                      <img
                        src={image}
                        alt=""
                        style={{
                          display: "block",
                          maxWidth: "100%",
                          maxHeight: "8rem",
                          objectFit: "contain",
                          marginBottom: "0.4rem",
                          borderRadius: "8px",
                        }}
                      />
                    ) : null}
                    <span style={{ fontWeight: selectedNow ? 750 : 600, lineHeight: 1.4 }}>
                      {option.label}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {play.question?.review && play.question?.locked && Array.isArray(play.question?.correctOptionIds) ? (
            <p
              style={{
                margin: "0.85rem 0 0",
                fontWeight: 800,
                color: play.question.review.correct ? "#15803d" : "#b91c1c",
              }}
            >
              {play.question.review.correct ? "Correct" : "Incorrect"}
              {typeof play.question.review.points === "number"
                ? ` · ${play.question.review.points} point${play.question.review.points > 1 ? "s" : ""}`
                : ""}
            </p>
          ) : null}
          {play.question?.explanation ? (
            <p style={{ marginTop: "0.65rem", lineHeight: 1.45 }}>{play.question.explanation}</p>
          ) : null}
          <div style={{ marginTop: "1.05rem", display: "flex", gap: "0.55rem" }}>
            {!play.question?.locked ? (
              <button
                type="button"
                disabled={busy || selected.length < 1}
                onClick={() => void submit()}
                data-testid="advanced-quiz-submit"
                style={{
                  ...primaryBtn,
                  width: "100%",
                  maxWidth: "22rem",
                  opacity: busy || selected.length < 1 ? 0.55 : 1,
                }}
              >
                {busy ? "Enregistrement…" : "Valider ma réponse"}
              </button>
            ) : play.awaitingContinue ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void continuePlay()}
                style={{ ...primaryBtn, width: "100%", maxWidth: "22rem" }}
              >
                {busy ? "Chargement…" : "Question suivante"}
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {play?.finished ? (
        <section
          data-testid="advanced-quiz-result"
          style={{
            padding: "1.15rem 1.1rem",
            borderRadius: "14px",
            border: `1px solid ${cardBorder}`,
            background: cardBg,
          }}
        >
          <h2 style={{ marginTop: 0, fontSize: "1.35rem" }}>{play.endMessage || "Quiz terminé"}</h2>
          <p style={{ margin: "0 0 0.55rem", fontWeight: 700, color: muted }}>
            {play.training ? "Tentative d’entraînement" : "Tentative officielle"}
          </p>
          {play.correctionDeferred ? <p style={{ lineHeight: 1.45 }}>{play.correctionMessage}</p> : null}
          {showScore ? (
            <div
              style={{
                margin: "0.5rem 0 0.85rem",
                padding: "0.9rem 0.95rem",
                borderRadius: "12px",
                background: isDark ? "rgba(15, 23, 42, 0.4)" : "#fff",
                border: `1px solid ${cardBorder}`,
              }}
            >
              <p style={{ margin: 0, fontSize: "1.55rem", fontWeight: 800 }}>
                {play.score}
                {play.maxPoints != null ? ` / ${play.maxPoints}` : ""}
              </p>
              {typeof play.correctCount === "number" ? (
                <p style={{ margin: "0.35rem 0 0", color: muted }}>
                  {play.correctCount} bonne{play.correctCount > 1 ? "s" : ""} réponse
                  {play.correctCount > 1 ? "s" : ""}
                </p>
              ) : null}
              {typeof play.basePoints === "number" ? (
                <p style={{ margin: "0.25rem 0 0", color: muted }}>
                  Points de base : {play.basePoints}
                  {typeof play.bonusPoints === "number" && play.bonusPoints > 0
                    ? ` · Bonus rapidité : ${play.bonusPoints}`
                    : ""}
                </p>
              ) : null}
            </div>
          ) : null}
          {Array.isArray(play.corrections) ? play.corrections.map((row) => renderCorrection(row)) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", marginTop: "1rem" }}>
            <button type="button" onClick={onBack} style={primaryBtn}>
              Retour à l’événement
            </button>
            {home?.canReplay ? (
              <button type="button" disabled={busy} onClick={() => void start("replay")} style={secondaryBtn}>
                Rejouer
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
