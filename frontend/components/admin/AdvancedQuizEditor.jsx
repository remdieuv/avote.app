"use client";

import { useMemo, useState } from "react";
import { QuestionOptionsEditor } from "@/components/question-editor/QuestionOptionsEditor";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  ADVANCED_QUIZ_PLAY_MODES,
  ADVANCED_QUIZ_TIMER_PRESETS,
  advancedQuizStatusLabel,
} from "@/lib/advancedQuiz";
import { landingAdminCardStyle } from "@/lib/landingAdminTheme";

function readApiError(body, status) {
  if (body && typeof body === "object" && typeof body.error === "string") {
    return body.error;
  }
  return `Erreur ${status}`;
}

const emptyQuestion = () => ({
  question: "",
  description: "",
  explanation: "",
  options: ["", ""],
  correctOrders: [0],
  points: "",
  timerSec: "",
});

/**
 * Éditeur dédié : Questions / Configuration / Aperçu.
 */
export function AdvancedQuizEditor({
  eventId,
  quiz,
  independentQuizzes,
  onClose,
  onChanged,
}) {
  const [tab, setTab] = useState("questions");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState(emptyQuestion);
  const [editingId, setEditingId] = useState(null);
  const [config, setConfig] = useState(() => ({ ...quiz }));
  const locked = Boolean(quiz?.locked);
  const base = `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/advanced-quizzes/${encodeURIComponent(quiz.id)}`;

  const independent = useMemo(
    () => (Array.isArray(independentQuizzes) ? independentQuizzes : []),
    [independentQuizzes],
  );

  async function call(path, options = {}) {
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch(`${base}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(readApiError(body, res.status));
      await onChanged?.();
      return body;
    } catch (e) {
      setError(e?.message || "Action impossible.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  function startEdit(question) {
    const options = (question.options || []).map((option) => option.label);
    const correctOrders = (question.options || [])
      .map((option, index) => (option.isCorrect ? index : -1))
      .filter((index) => index >= 0);
    setEditingId(question.id);
    setDraft({
      question: question.question || "",
      description: question.description || "",
      explanation: question.explanation || "",
      options: options.length ? options : ["", ""],
      correctOrders: correctOrders.length ? correctOrders : [0],
      points: question.points ?? "",
      timerSec: question.timerSec ?? "",
    });
  }

  async function saveQuestion() {
    const payload = {
      question: draft.question,
      description: draft.description,
      explanation: draft.explanation,
      options: draft.options,
      correctOrders: draft.correctOrders,
      points: draft.points === "" ? null : Number(draft.points),
      timerSec: draft.timerSec === "" ? null : Number(draft.timerSec),
    };
    const body = editingId
      ? await call(`/questions/${encodeURIComponent(editingId)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        })
      : await call("/questions", {
          method: "POST",
          body: JSON.stringify(payload),
        });
    if (body) {
      setEditingId(null);
      setDraft(emptyQuestion());
    }
  }

  async function saveConfig() {
    await call("", {
      method: "PATCH",
      body: JSON.stringify({
        title: config.title,
        description: config.description,
        coverUrl: config.coverUrl,
        introMessage: config.introMessage,
        endMessage: config.endMessage,
        playMode: config.playMode,
        defaultPoints: Number(config.defaultPoints) || 100,
        defaultTimerSec: config.defaultTimerSec || null,
        shuffleAnswers: Boolean(config.shuffleAnswers),
        shuffleQuestions: Boolean(config.shuffleQuestions),
        correctionPolicy: config.correctionPolicy,
        identityMode: config.identityMode,
        maxAttempts: Number(config.maxAttempts) || 1,
        allowTrainingAttempts: Boolean(config.allowTrainingAttempts),
        rankingVisibility: config.rankingVisibility,
        rankingPublishMode: config.rankingPublishMode,
      }),
    });
  }

  return (
    <div
      data-testid="advanced-quiz-editor"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15,23,42,0.45)",
        zIndex: 40,
        overflow: "auto",
        padding: "1.25rem",
      }}
    >
      <div style={{ ...landingAdminCardStyle, maxWidth: 860, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem" }}>
          <div>
            <p style={{ margin: 0, color: "#64748b", fontSize: "0.82rem" }}>
              {advancedQuizStatusLabel(quiz)}
              {locked ? " · paramètres verrouillés" : ""}
            </p>
            <h2 style={{ margin: "0.2rem 0 0" }}>{quiz.title}</h2>
          </div>
          <button type="button" onClick={onClose}>
            Fermer
          </button>
        </div>

        <div style={{ display: "flex", gap: "0.4rem", margin: "1rem 0" }}>
          {[
            ["questions", "Questions"],
            ["config", "Configuration"],
            ["preview", "Aperçu"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`advanced-quiz-tab-${id}`}
              onClick={() => setTab(id)}
              style={{
                fontWeight: tab === id ? 800 : 600,
                borderBottom: tab === id ? "2px solid #6d28d9" : "2px solid transparent",
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {error ? (
          <p role="alert" style={{ color: "#b91c1c" }}>
            {error}
          </p>
        ) : null}

        {tab === "questions" ? (
          <div>
            <ol style={{ paddingLeft: "1.1rem" }}>
              {(quiz.questions || []).map((question) => (
                <li key={question.id} style={{ marginBottom: "0.55rem" }}>
                  <strong>{question.question}</strong>
                  <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", marginTop: "0.3rem" }}>
                    <button type="button" disabled={busy || locked} onClick={() => startEdit(question)}>
                      Modifier
                    </button>
                    <button
                      type="button"
                      disabled={busy || locked}
                      onClick={() => {
                        const ids = (quiz.questions || []).map((row) => row.id);
                        const from = ids.indexOf(question.id);
                        if (from <= 0) return;
                        const next = ids.slice();
                        const swap = next[from - 1];
                        next[from - 1] = next[from];
                        next[from] = swap;
                        void call("/questions/reorder", {
                          method: "POST",
                          body: JSON.stringify({ questionIds: next }),
                        });
                      }}
                    >
                      Monter
                    </button>
                    <button
                      type="button"
                      disabled={busy || locked}
                      onClick={() =>
                        void call(`/questions/${encodeURIComponent(question.id)}/duplicate`, {
                          method: "POST",
                          body: "{}",
                        })
                      }
                    >
                      Dupliquer
                    </button>
                    <button
                      type="button"
                      disabled={busy || locked}
                      onClick={() =>
                        void call(`/questions/${encodeURIComponent(question.id)}`, {
                          method: "DELETE",
                        })
                      }
                    >
                      Supprimer
                    </button>
                  </div>
                </li>
              ))}
            </ol>

            {!locked ? (
              <div style={{ display: "grid", gap: "0.7rem", marginTop: "1rem" }}>
                <label>
                  Question
                  <input
                    value={draft.question}
                    onChange={(e) => setDraft({ ...draft, question: e.target.value })}
                    style={{ width: "100%", minHeight: 44 }}
                  />
                </label>
                <label>
                  Précisions avant réponse
                  <textarea
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    style={{ width: "100%" }}
                  />
                </label>
                <label>
                  Explication après correction
                  <textarea
                    value={draft.explanation}
                    onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
                    style={{ width: "100%" }}
                  />
                </label>
                <QuestionOptionsEditor
                  idPrefix="advanced-quiz-question"
                  options={draft.options}
                  quizCorrect
                  quizMultiCorrect
                  quizCorrectOrders={draft.correctOrders}
                  onChange={(options) => setDraft({ ...draft, options })}
                  onQuizCorrectOrdersChange={(correctOrders) =>
                    setDraft({ ...draft, correctOrders })
                  }
                />
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button type="button" disabled={busy} onClick={() => void saveQuestion()}>
                    {editingId ? "Enregistrer la question" : "Ajouter la question"}
                  </button>
                  {editingId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setDraft(emptyQuestion());
                      }}
                    >
                      Annuler
                    </button>
                  ) : null}
                </div>
                {independent.length > 0 ? (
                  <label>
                    Copier une question Quiz existante
                    <select
                      defaultValue=""
                      disabled={busy}
                      onChange={(e) => {
                        const pollId = e.target.value;
                        if (!pollId) return;
                        void call("/questions/copy-independent", {
                          method: "POST",
                          body: JSON.stringify({ pollId }),
                        });
                        e.target.value = "";
                      }}
                    >
                      <option value="">Choisir…</option>
                      {independent.map((poll) => (
                        <option key={poll.id} value={poll.id}>
                          {poll.question || poll.title}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>
            ) : (
              <p>Les questions sont verrouillées depuis le lancement.</p>
            )}
          </div>
        ) : null}

        {tab === "config" ? (
          <div style={{ display: "grid", gap: "0.7rem" }}>
            <label>
              Titre
              <input
                value={config.title || ""}
                disabled={locked}
                onChange={(e) => setConfig({ ...config, title: e.target.value })}
                style={{ width: "100%", minHeight: 44 }}
              />
            </label>
            <label>
              Description
              <textarea
                value={config.description || ""}
                disabled={locked}
                onChange={(e) => setConfig({ ...config, description: e.target.value })}
              />
            </label>
            <label>
              Image de couverture (URL)
              <input
                value={config.coverUrl || ""}
                disabled={locked}
                onChange={(e) => setConfig({ ...config, coverUrl: e.target.value })}
                style={{ width: "100%", minHeight: 44 }}
              />
            </label>
            <label>
              Message d’introduction
              <textarea
                value={config.introMessage || ""}
                disabled={locked}
                onChange={(e) => setConfig({ ...config, introMessage: e.target.value })}
              />
            </label>
            <label>
              Message de fin
              <textarea
                value={config.endMessage || ""}
                disabled={locked}
                onChange={(e) => setConfig({ ...config, endMessage: e.target.value })}
              />
            </label>
            <fieldset disabled={locked}>
              <legend>Règles de jeu</legend>
              {ADVANCED_QUIZ_PLAY_MODES.map((mode) => (
                <label key={mode.id} style={{ display: "block" }}>
                  <input
                    type="radio"
                    name="advanced-quiz-play-mode"
                    checked={config.playMode === mode.id}
                    onChange={() => setConfig({ ...config, playMode: mode.id })}
                  />{" "}
                  {mode.label} — {mode.help}
                </label>
              ))}
            </fieldset>
            <label>
              Points par bonne réponse
              <input
                type="number"
                min={1}
                value={config.defaultPoints ?? 100}
                disabled={locked}
                onChange={(e) => setConfig({ ...config, defaultPoints: e.target.value })}
              />
            </label>
            <label>
              Durée du chronomètre
              <select
                value={config.defaultTimerSec || ""}
                disabled={locked || config.playMode === "KNOWLEDGE"}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    defaultTimerSec: e.target.value ? Number(e.target.value) : null,
                  })
                }
              >
                <option value="">Non définie</option>
                {ADVANCED_QUIZ_TIMER_PRESETS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec} s
                  </option>
                ))}
              </select>
            </label>
            <label>
              Durée personnalisée (secondes)
              <input
                type="number"
                min={5}
                max={600}
                disabled={locked || config.playMode === "KNOWLEDGE"}
                value={config.defaultTimerSec || ""}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    defaultTimerSec: e.target.value ? Number(e.target.value) : null,
                  })
                }
              />
            </label>
            <label>
              <input
                type="checkbox"
                disabled={locked}
                checked={Boolean(config.shuffleAnswers)}
                onChange={(e) => setConfig({ ...config, shuffleAnswers: e.target.checked })}
              />{" "}
              Mélanger les réponses
            </label>
            <label>
              <input
                type="checkbox"
                disabled={locked}
                checked={Boolean(config.shuffleQuestions)}
                onChange={(e) => setConfig({ ...config, shuffleQuestions: e.target.checked })}
              />{" "}
              Mélanger les questions en Libre-service
            </label>
            <label>
              Correction
              <select
                value={config.correctionPolicy || "AFTER_QUIZ"}
                disabled={locked}
                onChange={(e) => setConfig({ ...config, correctionPolicy: e.target.value })}
              >
                <option value="AFTER_EACH_QUESTION">Après chaque question</option>
                <option value="AFTER_QUIZ">À la fin du quiz</option>
                <option value="AFTER_SS_CLOSE">Après la clôture Libre-service</option>
                <option value="NEVER">Jamais</option>
              </select>
            </label>
            <p style={{ margin: 0, color: "#64748b", fontSize: "0.88rem" }}>
              Identification, tentatives d’entraînement et classement sont enregistrés
              pour les lots suivants. Ils ne sont pas encore opérationnels côté participants.
            </p>
            <label>
              Identification
              <select
                value={config.identityMode || "GENERATED_PSEUDO"}
                disabled={locked}
                onChange={(e) => setConfig({ ...config, identityMode: e.target.value })}
              >
                <option value="GENERATED_PSEUDO">Pseudo généré</option>
                <option value="CHOSEN_PSEUDO">Pseudo choisi</option>
                <option value="VERIFIED_ACCOUNT">Compte e-mail vérifié</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                disabled={locked}
                checked={Boolean(config.allowTrainingAttempts)}
                onChange={(e) =>
                  setConfig({ ...config, allowTrainingAttempts: e.target.checked })
                }
              />{" "}
              Tentatives d’entraînement en Libre-service
            </label>
            {!locked ? (
              <button type="button" disabled={busy} onClick={() => void saveConfig()}>
                Enregistrer la configuration
              </button>
            ) : null}
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
              {quiz.status === "DRAFT" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void call("/transition", { method: "POST", body: JSON.stringify({ action: "READY" }) })}
                >
                  Marquer prêt
                </button>
              ) : null}
              {quiz.status === "READY" ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void call("/transition", { method: "POST", body: JSON.stringify({ action: "DRAFT" }) })}
                  >
                    Revenir en brouillon
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void call("/transition", { method: "POST", body: JSON.stringify({ action: "LAUNCH" }) })}
                  >
                    Lancer
                  </button>
                </>
              ) : null}
              {quiz.status === "RUNNING" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void call("/transition", { method: "POST", body: JSON.stringify({ action: "STOP" }) })}
                >
                  Arrêt anticipé
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {tab === "preview" ? (
          <div data-testid="advanced-quiz-preview">
            <p style={{ color: "#64748b" }}>
              Aperçu organisateur. Aucune participation, aucune réponse et aucune
              capacité participant ne sont enregistrées.
            </p>
            {quiz.introMessage ? <p>{quiz.introMessage}</p> : null}
            <ol>
              {(quiz.questions || []).map((question) => (
                <li key={question.id} style={{ marginBottom: "0.8rem" }}>
                  <strong>{question.question}</strong>
                  {question.description ? <p>{question.description}</p> : null}
                  <ul>
                    {(question.options || []).map((option) => (
                      <li key={option.id}>
                        {option.label}
                        {option.isCorrect ? " · bonne réponse" : ""}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
            {quiz.endMessage ? <p>{quiz.endMessage}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
