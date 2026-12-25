"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_URL } from "@/lib/config";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { getOrCreateVoterSessionId } from "@/lib/votes/voter-session";
import { participantFetchInit } from "@/lib/publicTestParticipation";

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
      setBusy(false);
    }
  }

  async function continuePlay() {
    if (!play?.attemptId) return;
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
      setBusy(false);
    }
  }

  function toggleOption(optionId) {
    if (play?.question?.locked) return;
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
  const primaryBtn = {
    minHeight: "44px",
    padding: "0.65rem 1rem",
    borderRadius: "10px",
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
          padding: "0.75rem 0.8rem",
          borderRadius: "12px",
          border: `1px solid ${cardBorder}`,
          background: isDark ? "rgba(15, 23, 42, 0.35)" : "#fff",
        }}
      >
        <strong>{row.question}</strong>
        <p style={{ margin: "0.35rem 0 0", color: muted, fontSize: "0.88rem" }}>
          Votre réponse :{" "}
          {selectedIds.length
            ? selectedIds.map((id) => optionLabel(row.options, id)).join(", ")
            : "Aucune réponse"}
        </p>
        {correctIds.length ? (
          <p style={{ margin: "0.2rem 0 0", color: muted, fontSize: "0.88rem" }}>
            Bonne{correctIds.length > 1 ? "s" : ""} réponse
            {correctIds.length > 1 ? "s" : ""} :{" "}
            {correctIds.map((id) => optionLabel(row.options, id)).join(", ")}
          </p>
        ) : null}
        <p
          style={{
            margin: "0.25rem 0 0",
            fontWeight: 800,
            color: row.correct ? "#15803d" : "#b91c1c",
          }}
        >
          {row.correct ? "Correct" : "Incorrect"}
          {typeof row.points === "number" ? ` · ${row.points} point${row.points > 1 ? "s" : ""}` : ""}
        </p>
        {row.explanation ? <p style={{ margin: "0.35rem 0 0" }}>{row.explanation}</p> : null}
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
        <button type="button" onClick={onBack} style={{ ...secondaryBtn, marginBottom: "0.75rem" }}>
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
            padding: "1rem",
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
                marginBottom: "0.7rem",
              }}
            />
          ) : null}
          <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.3rem" }}>{home.title}</h2>
          {home.canConsultResult ? (
            <p style={{ margin: "0 0 0.4rem", fontWeight: 800, color: quizAccent }}>Quiz terminé</p>
          ) : null}
          {home.description ? (
            <p style={{ margin: "0 0 0.4rem", color: muted }}>{home.description}</p>
          ) : null}
          {home.introMessage ? <p style={{ margin: "0 0 0.55rem" }}>{home.introMessage}</p> : null}
          <dl
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr)",
              gap: "0.28rem",
              margin: 0,
              color: muted,
              fontSize: "0.9rem",
            }}
          >
            <div>
              {home.questionCount} question{home.questionCount > 1 ? "s" : ""}
            </div>
            <div>Mode : {home.playModeLabel}</div>
            {home.durationSec ? <div>Durée par question : {formatDuration(home.durationSec)}</div> : null}
            <div>Points max : {home.maxPoints}</div>
            <div>Identification : {home.identityModeLabel}</div>
            <div>
              Tentatives autorisées par participant : {home.attemptsUsed} / {home.attemptsMax}
              {home.allowTrainingAttempts ? " (entraînement possible)" : ""}
            </div>
            {typeof home.lastScore === "number" ? <div>Score : {home.lastScore}</div> : null}
          </dl>
          {home.identityMode === "CHOSEN_PSEUDO" && home.canStart ? (
            <label style={{ display: "grid", gap: "0.35rem", margin: "0.75rem 0 0" }}>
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
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", marginTop: "0.85rem" }}>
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
              style={{ margin: "0.75rem 0 0", fontWeight: 750, color: quizAccent }}
            >
              {home.participationMessage ||
                (home.participationPaused || home.catalogStatus === "PAUSED"
                  ? "Les participations sont temporairement suspendues."
                  : "Les participations à ce quiz sont terminées.")}
            </p>
          ) : home.participationMessage && !home.canStart && !home.canResume ? (
            <p
              data-testid="advanced-quiz-closed-message"
              style={{ margin: "0.75rem 0 0", fontWeight: 750, color: quizAccent }}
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
            padding: "1rem",
            borderRadius: "14px",
            border: `1px solid ${cardBorder}`,
            background: cardBg,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "0.5rem",
              flexWrap: "wrap",
              marginBottom: "0.55rem",
            }}
          >
            <p style={{ margin: 0, color: muted, fontWeight: 800 }}>{play.progressLabel}</p>
            {play.question?.timerSec ? (
              <p data-testid="advanced-quiz-timer" style={{ margin: 0, fontWeight: 800, color: quizAccent }}>
                {Math.ceil((remainingMs ?? play.question.remainingMs ?? 0) / 1000)} s
              </p>
            ) : null}
          </div>
          {showScore ? (
            <p style={{ margin: "0 0 0.45rem", fontWeight: 700 }}>
              Score : {play.score}
              {play.maxPoints != null ? ` / ${play.maxPoints}` : ""}
            </p>
          ) : null}
          <h2 style={{ fontSize: "1.15rem", margin: "0 0 0.4rem" }}>{play.question?.question}</h2>
          {play.question?.description ? (
            <p style={{ color: muted, margin: "0 0 0.55rem" }}>{play.question.description}</p>
          ) : null}
          <div style={{ display: "grid", gap: "0.5rem" }}>
            {(play.question?.options || []).map((option) => {
              const active = selected.includes(option.id);
              const chosen = (play.question?.review?.optionIds || []).includes(option.id);
              const revealed = Array.isArray(play.question?.correctOptionIds);
              const correct = revealed && play.question.correctOptionIds.includes(option.id);
              const wrongChosen = revealed && chosen && !correct;
              const image = resolveApiAssetUrlNullable(option.imageUrl);
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={Boolean(play.question?.locked) || busy}
                  onClick={() => toggleOption(option.id)}
                  style={{
                    textAlign: "left",
                    minHeight: "44px",
                    padding: "0.7rem 0.85rem",
                    borderRadius: "10px",
                    border: `1px solid ${
                      correct ? "#86efac" : wrongChosen ? "#fecaca" : active || chosen ? quizAccent : cardBorder
                    }`,
                    background: correct
                      ? "#dcfce7"
                      : wrongChosen
                        ? "#fee2e2"
                        : active || chosen
                          ? (isDark ? "rgba(124, 58, 237, 0.28)" : "#ede9fe")
                          : isDark
                            ? "rgba(15, 23, 42, 0.45)"
                            : "#fff",
                    color: fg,
                    cursor: play.question?.locked ? "default" : "pointer",
                  }}
                >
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
                  {option.label}
                </button>
              );
            })}
          </div>
          {play.question?.review && play.question?.locked && Array.isArray(play.question?.correctOptionIds) ? (
            <p
              style={{
                margin: "0.7rem 0 0",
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
            <p style={{ marginTop: "0.55rem" }}>{play.question.explanation}</p>
          ) : null}
          <div style={{ marginTop: "0.9rem", display: "flex", gap: "0.55rem" }}>
            {!play.question?.locked ? (
              <button
                type="button"
                disabled={busy || selected.length < 1}
                onClick={() => void submit()}
                style={primaryBtn}
              >
                Valider
              </button>
            ) : play.awaitingContinue ? (
              <button type="button" disabled={busy} onClick={() => void continuePlay()} style={primaryBtn}>
                Question suivante
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {play?.finished ? (
        <section
          data-testid="advanced-quiz-result"
          style={{
            padding: "1rem",
            borderRadius: "14px",
            border: `1px solid ${cardBorder}`,
            background: cardBg,
          }}
        >
          <h2 style={{ marginTop: 0 }}>{play.endMessage || "Quiz terminé"}</h2>
          <p style={{ margin: "0 0 0.45rem", fontWeight: 800, color: quizAccent }}>
            {play.training ? "Tentative d’entraînement" : "Tentative officielle"}
          </p>
          {play.correctionDeferred ? <p>{play.correctionMessage}</p> : null}
          {showScore ? (
            <div
              style={{
                margin: "0.4rem 0 0.7rem",
                padding: "0.75rem 0.85rem",
                borderRadius: "12px",
                background: isDark ? "rgba(15, 23, 42, 0.4)" : "#fff",
                border: `1px solid ${cardBorder}`,
              }}
            >
              <p style={{ margin: 0, fontSize: "1.35rem", fontWeight: 800 }}>
                {play.score}
                {play.maxPoints != null ? ` / ${play.maxPoints}` : ""}
              </p>
              {typeof play.correctCount === "number" ? (
                <p style={{ margin: "0.25rem 0 0", color: muted }}>
                  {play.correctCount} bonne{play.correctCount > 1 ? "s" : ""} réponse
                  {play.correctCount > 1 ? "s" : ""}
                </p>
              ) : null}
              {typeof play.basePoints === "number" ? (
                <p style={{ margin: "0.2rem 0 0", color: muted }}>
                  Points de base : {play.basePoints}
                  {typeof play.bonusPoints === "number" && play.bonusPoints > 0
                    ? ` · Bonus rapidité : ${play.bonusPoints}`
                    : ""}
                </p>
              ) : null}
            </div>
          ) : null}
          {Array.isArray(play.corrections) ? play.corrections.map((row) => renderCorrection(row)) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", marginTop: "0.9rem" }}>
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
