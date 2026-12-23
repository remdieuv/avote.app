"use client";

import { useMemo, useState } from "react";
import { AdvancedQuizMemberQuestionModal } from "@/components/admin/AdvancedQuizMemberQuestionModal";
import { QuestionParticipantPreview } from "@/components/question-editor/QuestionParticipantPreview";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrl } from "@/lib/assetUrl";
import {
  ADVANCED_QUIZ_CORRECTION_POLICIES,
  ADVANCED_QUIZ_IDENTITY_MODES,
  ADVANCED_QUIZ_PLAY_MODES,
  ADVANCED_QUIZ_RANKING_PUBLISH,
  ADVANCED_QUIZ_RANKING_VISIBILITY,
  ADVANCED_QUIZ_TIMER_PRESETS,
  advancedQuizStatusLabel,
} from "@/lib/advancedQuiz";
import {
  LANDING_PHOTO_TOO_HEAVY_MESSAGE,
  prepareLandingPhotoForUpload,
} from "@/lib/compressLandingPhoto";
import {
  LANDING_ADMIN_PURPLE,
  landingAdminCardStyle,
} from "@/lib/landingAdminTheme";
import "./advanced-quiz-editor.css";
import "@/components/question-editor/question-editor.css";
import "./landing-questions.css";

function readApiError(body, status) {
  if (body && typeof body === "object" && typeof body.error === "string") {
    return body.error;
  }
  return `Erreur ${status}`;
}

function previewQuestionFromMember(question, index) {
  const options = (question.options || []).map((option) =>
    option && typeof option === "object" ? String(option.label ?? "") : String(option ?? ""),
  );
  const quizCorrectOrders = (question.options || [])
    .map((option, optionIndex) => (option?.isCorrect ? optionIndex : -1))
    .filter((optionIndex) => optionIndex >= 0);
  return {
    id: question.id || `preview-${index}`,
    question: question.question || "",
    description: question.description || "",
    type: "QUIZ",
    options,
    quizCorrectOrder: quizCorrectOrders[0] ?? 0,
    quizCorrectOrders,
    quizMultiCorrect: true,
  };
}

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
  const [memberOpen, setMemberOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [config, setConfig] = useState(() => ({ ...quiz }));
  const locked = Boolean(quiz?.locked);
  const questions = Array.isArray(quiz?.questions) ? quiz.questions : [];
  const count = Number(quiz?.questionCount ?? questions.length) || 0;
  const timed = String(config.playMode || quiz?.playMode || "KNOWLEDGE") !== "KNOWLEDGE";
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
      if (body?.quiz) setConfig({ ...body.quiz });
      return body;
    } catch (e) {
      setError(e?.message || "Action impossible.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function saveMember(payload) {
    const body = editingQuestion?.id
      ? await call(`/questions/${encodeURIComponent(editingQuestion.id)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        })
      : await call("/questions", {
          method: "POST",
          body: JSON.stringify(payload),
        });
    return Boolean(body);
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
        defaultTimerSec: timed ? config.defaultTimerSec || null : null,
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

  async function uploadCover(file) {
    if (!file || locked) return;
    setBusy(true);
    setError(null);
    try {
      const prepared = await prepareLandingPhotoForUpload(file);
      const fd = new FormData();
      fd.append("file", prepared);
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/landing/messages/upload-image`,
        { method: "POST", body: fd },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(readApiError(data, res.status));
      const stored =
        typeof data.imageUrl === "string" && data.imageUrl.trim()
          ? data.imageUrl.trim()
          : typeof data.url === "string"
            ? data.url.trim()
            : "";
      if (!stored) throw new Error("Réponse serveur invalide.");
      setConfig((prev) => ({ ...prev, coverUrl: stored }));
      await call("", {
        method: "PATCH",
        body: JSON.stringify({ coverUrl: stored }),
      });
    } catch (e) {
      setError(e?.message || LANDING_PHOTO_TOO_HEAVY_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  function moveQuestion(questionId, direction) {
    const ids = questions.map((row) => row.id);
    const from = ids.indexOf(questionId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return;
    const next = ids.slice();
    const swap = next[to];
    next[to] = next[from];
    next[from] = swap;
    void call("/questions/reorder", {
      method: "POST",
      body: JSON.stringify({ questionIds: next }),
    });
  }

  const coverSrc = resolveApiAssetUrl(config.coverUrl || quiz.coverUrl || "");
  const previewCoverSrc = resolveApiAssetUrl(quiz.coverUrl || config.coverUrl || "");

  return (
    <div className="aq-editor" data-testid="advanced-quiz-editor">
      <div className="aq-editor-head">
        <div>
          <button
            type="button"
            className="landing-questions-reset"
            data-testid="advanced-quiz-back"
            onClick={onClose}
          >
            Retour à Gestion des questions
          </button>
          <p className="aq-editor-kicker">Quiz avancé</p>
          <h2 className="aq-editor-title">{quiz.title}</h2>
          <div className="aq-editor-meta">
            <span className="aq-badge">{advancedQuizStatusLabel(quiz)}</span>
            <span className="aq-badge">
              {count} question{count > 1 ? "s" : ""}
            </span>
            {locked ? <span className="aq-badge">Paramètres verrouillés</span> : null}
          </div>
        </div>
        <div className="aq-editor-actions">
          {quiz.status === "DRAFT" ? (
            <button
              type="button"
              className="landing-questions-add"
              disabled={busy}
              onClick={() =>
                void call("/transition", {
                  method: "POST",
                  body: JSON.stringify({ action: "READY" }),
                })
              }
            >
              Marquer prêt
            </button>
          ) : null}
          {quiz.status === "READY" ? (
            <>
              <button
                type="button"
                className="landing-questions-create-quiz"
                disabled={busy}
                onClick={() =>
                  void call("/transition", {
                    method: "POST",
                    body: JSON.stringify({ action: "DRAFT" }),
                  })
                }
              >
                Revenir en brouillon
              </button>
              <button
                type="button"
                className="landing-questions-add"
                disabled={busy}
                onClick={() =>
                  void call("/transition", {
                    method: "POST",
                    body: JSON.stringify({ action: "LAUNCH" }),
                  })
                }
              >
                Lancer
              </button>
            </>
          ) : null}
          {quiz.status === "RUNNING" ? (
            <button
              type="button"
              className="landing-questions-create-quiz"
              disabled={busy}
              onClick={() =>
                void call("/transition", {
                  method: "POST",
                  body: JSON.stringify({ action: "STOP" }),
                })
              }
            >
              Arrêt anticipé
            </button>
          ) : null}
        </div>
      </div>

      <div className="aq-tabs" role="tablist" aria-label="Éditeur du quiz">
        {[
          ["questions", "Questions"],
          ["config", "Configuration"],
          ["preview", "Aperçu"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`aq-tab${tab === id ? " is-selected" : ""}`}
            data-testid={`advanced-quiz-tab-${id}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="aq-alert" role="alert">
          {error}
        </p>
      ) : null}

      {tab === "questions" ? (
        <section className="aq-section" data-testid="advanced-quiz-questions">
          <div className="aq-editor-head">
            <h3 className="aq-section-title">Questions du quiz</h3>
            {!locked ? (
              <button
                type="button"
                className="landing-questions-add"
                data-testid="advanced-quiz-add-question"
                disabled={busy}
                onClick={() => {
                  setEditingQuestion(null);
                  setMemberOpen(true);
                }}
              >
                Ajouter une question
              </button>
            ) : null}
          </div>

          {questions.length === 0 ? (
            <p className="aq-empty" data-testid="advanced-quiz-questions-empty">
              Aucune question dans ce quiz. Ajoutez une question pour commencer.
            </p>
          ) : (
            <ol className="aq-question-list">
              {questions.map((question, index) => (
                <li key={question.id}>
                  <article
                    className="landing-question-card"
                    style={{ ...landingAdminCardStyle, padding: "0.9rem 1rem" }}
                    data-testid="advanced-quiz-question-card"
                  >
                    <div className="landing-question-card-head">
                      <span
                        style={{
                          minWidth: "1.8rem",
                          height: "1.8rem",
                          borderRadius: 999,
                          display: "inline-grid",
                          placeItems: "center",
                          background: "#f3e8ff",
                          color: LANDING_ADMIN_PURPLE,
                          fontSize: "0.78rem",
                          fontWeight: 800,
                        }}
                      >
                        {index + 1}
                      </span>
                      <span
                        style={{
                          color: LANDING_ADMIN_PURPLE,
                          fontSize: "0.78rem",
                          fontWeight: 750,
                        }}
                      >
                        Quiz
                      </span>
                    </div>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: "1rem",
                        fontWeight: 750,
                        color: "#0f172a",
                      }}
                    >
                      {question.question || "Question"}
                    </h3>
                    <p className="aq-help">
                      {(question.options || []).length} réponse
                      {(question.options || []).length > 1 ? "s" : ""}
                      {" · "}
                      {(question.options || []).filter((option) => option.isCorrect).length}{" "}
                      bonne
                      {(question.options || []).filter((option) => option.isCorrect).length > 1
                        ? "s"
                        : ""}{" "}
                      réponse
                      {(question.options || []).filter((option) => option.isCorrect).length > 1
                        ? "s"
                        : ""}
                    </p>
                    <div className="aq-card-actions">
                      <button
                        type="button"
                        className="landing-question-action"
                        disabled={busy || locked}
                        onClick={() => {
                          setEditingQuestion(question);
                          setMemberOpen(true);
                        }}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        className="landing-question-action"
                        disabled={busy || locked || index === 0}
                        onClick={() => moveQuestion(question.id, -1)}
                      >
                        Monter
                      </button>
                      <button
                        type="button"
                        className="landing-question-action"
                        disabled={busy || locked || index === questions.length - 1}
                        onClick={() => moveQuestion(question.id, 1)}
                      >
                        Descendre
                      </button>
                      <button
                        type="button"
                        className="landing-question-action"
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
                        className="landing-question-action"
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
                  </article>
                </li>
              ))}
            </ol>
          )}

          {!locked && independent.length > 0 ? (
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-copy-independent">
                Copier une question Quiz existante
              </label>
              <select
                id="advanced-quiz-copy-independent"
                className="aq-select"
                defaultValue=""
                disabled={busy}
                onChange={(event) => {
                  const pollId = event.target.value;
                  if (!pollId) return;
                  void call("/questions/copy-independent", {
                    method: "POST",
                    body: JSON.stringify({ pollId }),
                  });
                  event.target.value = "";
                }}
              >
                <option value="">Choisir…</option>
                {independent.map((poll) => (
                  <option key={poll.id} value={poll.id}>
                    {poll.question || poll.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {locked ? (
            <p className="aq-help">Les questions sont verrouillées depuis le lancement.</p>
          ) : null}
        </section>
      ) : null}

      {tab === "config" ? (
        <div className="aq-section" data-testid="advanced-quiz-config">
          <section className="aq-section" style={landingAdminCardStyle}>
            <h3 className="aq-section-title">Informations générales</h3>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-title">
                Titre
              </label>
              <input
                id="advanced-quiz-title"
                className="aq-input"
                value={config.title || ""}
                disabled={locked}
                onChange={(event) => setConfig({ ...config, title: event.target.value })}
              />
            </div>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-description">
                Description
              </label>
              <textarea
                id="advanced-quiz-description"
                className="aq-textarea"
                value={config.description || ""}
                disabled={locked}
                onChange={(event) =>
                  setConfig({ ...config, description: event.target.value })
                }
              />
            </div>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-cover-file">
                Image de couverture
              </label>
              <input
                id="advanced-quiz-cover-file"
                className="aq-input"
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                disabled={locked || busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void uploadCover(file);
                }}
              />
              <label className="aq-label" htmlFor="advanced-quiz-cover-url">
                Ou coller une URL d’image
              </label>
              <input
                id="advanced-quiz-cover-url"
                className="aq-input"
                value={config.coverUrl || ""}
                disabled={locked}
                onChange={(event) => setConfig({ ...config, coverUrl: event.target.value })}
              />
              {coverSrc ? (
                <img className="aq-cover-preview" src={coverSrc} alt="Couverture du quiz" />
              ) : (
                <p className="aq-help">Aucune image de couverture pour le moment.</p>
              )}
            </div>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-intro">
                Message d’introduction
              </label>
              <textarea
                id="advanced-quiz-intro"
                className="aq-textarea"
                value={config.introMessage || ""}
                disabled={locked}
                onChange={(event) =>
                  setConfig({ ...config, introMessage: event.target.value })
                }
              />
            </div>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-end">
                Message de fin
              </label>
              <textarea
                id="advanced-quiz-end"
                className="aq-textarea"
                value={config.endMessage || ""}
                disabled={locked}
                onChange={(event) =>
                  setConfig({ ...config, endMessage: event.target.value })
                }
              />
            </div>
          </section>

          <section className="aq-section" style={landingAdminCardStyle}>
            <h3 className="aq-section-title">Règles de jeu</h3>
            <div className="aq-mode-grid" role="radiogroup" aria-label="Règles de jeu">
              {ADVANCED_QUIZ_PLAY_MODES.map((mode) => {
                const selected = config.playMode === mode.id;
                return (
                  <label
                    key={mode.id}
                    className={`aq-mode-card${selected ? " is-selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="advanced-quiz-play-mode"
                      checked={selected}
                      disabled={locked}
                      onChange={() =>
                        setConfig({
                          ...config,
                          playMode: mode.id,
                          defaultTimerSec:
                            mode.id === "KNOWLEDGE" ? null : config.defaultTimerSec,
                        })
                      }
                    />
                    <strong>{mode.label}</strong>
                    <span>{mode.help}</span>
                  </label>
                );
              })}
            </div>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-points">
                Points par bonne réponse
              </label>
              <input
                id="advanced-quiz-points"
                className="aq-input"
                type="number"
                min={1}
                value={config.defaultPoints ?? 100}
                disabled={locked}
                onChange={(event) =>
                  setConfig({ ...config, defaultPoints: event.target.value })
                }
              />
              <p className="aq-help">
                Valeur par défaut du quiz. Chaque question peut ensuite préciser ses points.
              </p>
            </div>
            {timed ? (
              <>
                <div className="aq-field">
                  <label className="aq-label" htmlFor="advanced-quiz-timer">
                    Durée du chronomètre
                  </label>
                  <select
                    id="advanced-quiz-timer"
                    className="aq-select"
                    value={config.defaultTimerSec || ""}
                    disabled={locked}
                    onChange={(event) =>
                      setConfig({
                        ...config,
                        defaultTimerSec: event.target.value
                          ? Number(event.target.value)
                          : null,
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
                </div>
                <div className="aq-field">
                  <label className="aq-label" htmlFor="advanced-quiz-timer-custom">
                    Durée personnalisée (secondes)
                  </label>
                  <input
                    id="advanced-quiz-timer-custom"
                    className="aq-input"
                    type="number"
                    min={5}
                    max={600}
                    disabled={locked}
                    value={config.defaultTimerSec || ""}
                    onChange={(event) =>
                      setConfig({
                        ...config,
                        defaultTimerSec: event.target.value
                          ? Number(event.target.value)
                          : null,
                      })
                    }
                  />
                </div>
              </>
            ) : (
              <p className="aq-help">Le mode Connaissances n’utilise pas de chronomètre.</p>
            )}
          </section>

          <section className="aq-section" style={landingAdminCardStyle}>
            <h3 className="aq-section-title">Progression et corrections</h3>
            <label className="aq-check">
              <input
                type="checkbox"
                disabled={locked}
                checked={Boolean(config.shuffleAnswers)}
                onChange={(event) =>
                  setConfig({ ...config, shuffleAnswers: event.target.checked })
                }
              />
              <span>Mélanger les réponses</span>
            </label>
            <label className="aq-check">
              <input
                type="checkbox"
                disabled={locked}
                checked={Boolean(config.shuffleQuestions)}
                onChange={(event) =>
                  setConfig({ ...config, shuffleQuestions: event.target.checked })
                }
              />
              <span>Mélanger les questions en Libre-service</span>
            </label>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-correction">
                Politique de correction
              </label>
              <select
                id="advanced-quiz-correction"
                className="aq-select"
                value={config.correctionPolicy || "AFTER_EACH_QUESTION"}
                disabled={locked}
                onChange={(event) =>
                  setConfig({ ...config, correctionPolicy: event.target.value })
                }
              >
                {ADVANCED_QUIZ_CORRECTION_POLICIES.map((policy) => (
                  <option key={policy.id} value={policy.id}>
                    {policy.label}
                  </option>
                ))}
              </select>
              <p className="aq-help">
                Les nouveaux quiz corrigent après chaque question. Une configuration déjà
                enregistrée reste inchangée tant que vous ne la modifiez pas.
              </p>
            </div>
          </section>

          <section className="aq-section" style={landingAdminCardStyle}>
            <h3 className="aq-section-title">Participation et classement</h3>
            <p className="aq-help" data-testid="advanced-quiz-future-params">
              Ces paramètres sont enregistrés pour les lots suivants. L’identification, les
              tentatives, le Libre-service avancé et le classement ne sont pas encore
              opérationnels côté participants.
            </p>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-identity">
                Identification
              </label>
              <select
                id="advanced-quiz-identity"
                className="aq-select"
                value={config.identityMode || "GENERATED_PSEUDO"}
                disabled={locked}
                onChange={(event) =>
                  setConfig({ ...config, identityMode: event.target.value })
                }
              >
                {ADVANCED_QUIZ_IDENTITY_MODES.map((mode) => (
                  <option key={mode.id} value={mode.id}>
                    {mode.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-attempts">
                Nombre de tentatives
              </label>
              <input
                id="advanced-quiz-attempts"
                className="aq-input"
                type="number"
                min={1}
                max={20}
                value={config.maxAttempts ?? 1}
                disabled={locked}
                onChange={(event) =>
                  setConfig({ ...config, maxAttempts: event.target.value })
                }
              />
            </div>
            <label className="aq-check">
              <input
                type="checkbox"
                disabled={locked}
                checked={Boolean(config.allowTrainingAttempts)}
                onChange={(event) =>
                  setConfig({
                    ...config,
                    allowTrainingAttempts: event.target.checked,
                  })
                }
              />
              <span>Tentatives d’entraînement en Libre-service</span>
            </label>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-ranking-visibility">
                Visibilité du classement
              </label>
              <select
                id="advanced-quiz-ranking-visibility"
                className="aq-select"
                value={config.rankingVisibility || "PRIVATE"}
                disabled={locked}
                onChange={(event) =>
                  setConfig({ ...config, rankingVisibility: event.target.value })
                }
              >
                {ADVANCED_QUIZ_RANKING_VISIBILITY.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="aq-field">
              <label className="aq-label" htmlFor="advanced-quiz-ranking-publish">
                Publication du classement
              </label>
              <select
                id="advanced-quiz-ranking-publish"
                className="aq-select"
                value={config.rankingPublishMode || "MANUAL"}
                disabled={locked}
                onChange={(event) =>
                  setConfig({ ...config, rankingPublishMode: event.target.value })
                }
              >
                {ADVANCED_QUIZ_RANKING_PUBLISH.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {!locked ? (
            <div className="aq-config-actions">
              <button
                type="button"
                className="landing-questions-add"
                disabled={busy}
                onClick={() => void saveConfig()}
                data-testid="advanced-quiz-save-config"
              >
                Enregistrer la configuration
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "preview" ? (
        <section className="aq-section" data-testid="advanced-quiz-preview">
          <p className="aq-help">
            Aperçu organisateur. Aucune participation, aucune réponse et aucune
            capacité participant ne sont enregistrées.
          </p>
          <article style={landingAdminCardStyle}>
            {previewCoverSrc ? (
              <img className="aq-preview-cover" src={previewCoverSrc} alt="" />
            ) : null}
            <h3 className="aq-section-title">{quiz.title}</h3>
            {quiz.description ? <p className="aq-help">{quiz.description}</p> : null}
            {quiz.introMessage ? <p>{quiz.introMessage}</p> : null}
            <p className="aq-help">
              {count} question{count > 1 ? "s" : ""}
            </p>
          </article>
          {questions.length === 0 ? (
            <p className="aq-empty" data-testid="advanced-quiz-preview-empty">
              Aucune question à prévisualiser. Ajoutez une question dans l’onglet Questions.
            </p>
          ) : (
            questions.map((question, index) => (
              <QuestionParticipantPreview
                key={question.id}
                question={previewQuestionFromMember(question, index)}
              />
            ))
          )}
          {quiz.endMessage ? <p>{quiz.endMessage}</p> : null}
        </section>
      ) : null}

      <AdvancedQuizMemberQuestionModal
        open={memberOpen}
        busy={busy}
        locked={locked}
        playMode={quiz.playMode}
        defaultPoints={quiz.defaultPoints}
        initialQuestion={editingQuestion}
        error={error}
        onClose={() => {
          setMemberOpen(false);
          setEditingQuestion(null);
        }}
        onSave={saveMember}
      />
    </div>
  );
}
