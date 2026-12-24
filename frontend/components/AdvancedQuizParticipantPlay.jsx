"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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

/**
 * Parcours participant du Quiz avancé, dans la salle Libre-service existante.
 */
export function AdvancedQuizParticipantPlay({
  slug,
  quizId,
  rehearsalToken = null,
  accent = "#2563eb",
  isDark = false,
  palette = null,
  onBack,
}) {
  const fg = palette?.fg || (isDark ? "#f8fafc" : "#0f172a");
  const muted = palette?.muted || (isDark ? "#94a3b8" : "#64748b");
  const cardBg = palette?.cardBg || (isDark ? "rgba(15, 23, 42, 0.72)" : "#fff");
  const cardBorder = palette?.cardBorder || (isDark ? "rgba(148, 163, 184, 0.22)" : "#e2e8f0");

  const [home, setHome] = useState(null);
  const [play, setPlay] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [chosenPseudo, setChosenPseudo] = useState("");
  const [selected, setSelected] = useState([]);
  const [remainingMs, setRemainingMs] = useState(null);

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
    } finally {
      setBusy(false);
    }
  }, [api]);

  useEffect(() => {
    void loadHome();
  }, [loadHome]);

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
      <button
        type="button"
        onClick={onBack}
        style={{
          marginBottom: "0.75rem",
          padding: "0.45rem 0.75rem",
          borderRadius: "10px",
          border: `1px solid ${cardBorder}`,
          background: cardBg,
          color: fg,
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        ← Retour à l’événement
      </button>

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
          {cover ? (
            <img
              src={cover}
              alt=""
              style={{
                width: "100%",
                maxHeight: "12rem",
                objectFit: "cover",
                borderRadius: "10px",
                marginBottom: "0.75rem",
              }}
            />
          ) : null}
          <h2 style={{ margin: "0 0 0.4rem", fontSize: "1.35rem" }}>{home.title}</h2>
          {home.description ? <p style={{ color: muted }}>{home.description}</p> : null}
          {home.introMessage ? <p>{home.introMessage}</p> : null}
          <ul style={{ paddingLeft: "1.1rem", color: muted, lineHeight: 1.5 }}>
            <li>{home.questionCount} question{home.questionCount > 1 ? "s" : ""}</li>
            <li>Mode : {home.playModeLabel}</li>
            {home.durationSec ? <li>Durée par question : {formatDuration(home.durationSec)}</li> : null}
            <li>Points max : {home.maxPoints}</li>
            <li>Identification : {home.identityModeLabel}</li>
            <li>
              Tentatives : {home.attemptsUsed} / {home.attemptsMax}
              {home.allowTrainingAttempts ? " (entraînement possible)" : ""}
            </li>
          </ul>
          {home.identityMode === "CHOSEN_PSEUDO" && home.canStart ? (
            <label style={{ display: "grid", gap: "0.35rem", margin: "0.75rem 0" }}>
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
              <button type="button" disabled={busy} onClick={() => void start("resume")}>
                Reprendre
              </button>
            ) : null}
            {home.canStart ? (
              <button type="button" disabled={busy} onClick={() => void start("start")}>
                Commencer
              </button>
            ) : null}
            {home.canReplay ? (
              <button type="button" disabled={busy} onClick={() => void start("replay")}>
                Rejouer
              </button>
            ) : null}
          </div>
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
          <p style={{ margin: 0, color: muted, fontWeight: 700 }}>{play.progressLabel}</p>
          {play.question?.timerSec ? (
            <p data-testid="advanced-quiz-timer" style={{ fontWeight: 800 }}>
              {Math.ceil((remainingMs ?? play.question.remainingMs ?? 0) / 1000)} s
            </p>
          ) : null}
          {showScore ? (
            <p>
              Score : {play.score}
              {play.maxPoints != null ? ` / ${play.maxPoints}` : ""}
            </p>
          ) : null}
          <h2 style={{ fontSize: "1.15rem" }}>{play.question?.question}</h2>
          {play.question?.description ? (
            <p style={{ color: muted }}>{play.question.description}</p>
          ) : null}
          <div style={{ display: "grid", gap: "0.5rem" }}>
            {(play.question?.options || []).map((option) => {
              const active = selected.includes(option.id);
              const chosen = (play.question?.review?.optionIds || []).includes(option.id);
              const correct = (play.question?.correctOptionIds || []).includes(option.id);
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
                    border: `1px solid ${active || chosen ? accent : cardBorder}`,
                    background: correct ? "#dcfce7" : active || chosen ? `${accent}22` : cardBg,
                    color: fg,
                    cursor: play.question?.locked ? "default" : "pointer",
                  }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          {play.question?.explanation ? (
            <p style={{ marginTop: "0.75rem" }}>{play.question.explanation}</p>
          ) : null}
          <div style={{ marginTop: "0.9rem", display: "flex", gap: "0.55rem" }}>
            {!play.question?.locked ? (
              <button type="button" disabled={busy || selected.length < 1} onClick={() => void submit()}>
                Valider
              </button>
            ) : play.awaitingContinue ? (
              <button type="button" disabled={busy} onClick={() => void continuePlay()}>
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
          {play.correctionDeferred ? <p>{play.correctionMessage}</p> : null}
          {showScore ? (
            <p>
              Score : {play.score} / {play.maxPoints}
              {typeof play.correctCount === "number"
                ? ` · ${play.correctCount} bonne${play.correctCount > 1 ? "s" : ""} réponse${play.correctCount > 1 ? "s" : ""}`
                : ""}
            </p>
          ) : null}
          {Array.isArray(play.corrections)
            ? play.corrections.map((row) => (
                <article key={row.id} style={{ marginTop: "0.75rem" }}>
                  <strong>{row.question}</strong>
                  {row.explanation ? <p>{row.explanation}</p> : null}
                </article>
              ))
            : null}
          <div style={{ display: "flex", gap: "0.55rem", marginTop: "0.9rem" }}>
            <button type="button" onClick={onBack}>
              Retour à l’événement
            </button>
            {home?.canReplay ? (
              <button type="button" disabled={busy} onClick={() => void start("replay")}>
                Rejouer
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
