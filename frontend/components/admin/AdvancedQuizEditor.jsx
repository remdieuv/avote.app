"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AdvancedQuizMemberQuestionModal } from "@/components/admin/AdvancedQuizMemberQuestionModal";
import { ContextualHelp } from "@/components/help/ContextualHelp";
import { QuestionEditorCloseConfirm } from "@/components/question-editor/QuestionEditorCloseConfirm";
import { QuestionEditorDialog } from "@/components/question-editor/QuestionEditorDialog";
import { QuestionParticipantPreview } from "@/components/question-editor/QuestionParticipantPreview";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrl } from "@/lib/assetUrl";
import { isoToDatetimeLocal } from "@/lib/eventDiscoverMeta";
import {
  ADVANCED_QUIZ_CORRECTION_POLICIES,
  ADVANCED_QUIZ_IDENTITY_MODES,
  ADVANCED_QUIZ_PLAY_MODES,
  ADVANCED_QUIZ_RANKING_PUBLISH,
  ADVANCED_QUIZ_RANKING_VISIBILITY,
  ADVANCED_QUIZ_TIMER_PRESETS,
  ADVANCED_QUIZ_TITLE_REQUIRED,
  advancedQuizConfigPayload,
  advancedQuizDefaultTab,
  advancedQuizStatusLabel,
  advancedQuizTimerSelectValue,
  emptyAdvancedQuizDraft,
  isAdvancedQuizConfigDirty,
  isAdvancedQuizCustomTimer,
  isAdvancedQuizTimerPreset,
  snapshotAdvancedQuizConfig,
} from "@/lib/advancedQuiz";
import {
  ADVANCED_QUIZ_HELP,
  ADVANCED_QUIZ_PLAY_MODE_HELP,
} from "@/lib/advancedQuizHelp";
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

const ORGANIZER_PREVIEW_LABEL = "Aperçu organisateur — avec correction";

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

function quizBaseUrl(eventId, quizId) {
  return `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/advanced-quizzes/${encodeURIComponent(quizId)}`;
}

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
 * Éditeur unique du Quiz avancé : création et modification dans la même modale.
 */
export function AdvancedQuizEditor({
  open,
  eventId,
  quiz = null,
  creating = false,
  independentQuizzes,
  onClose,
  onChanged,
  onCreated,
  onNotice,
}) {
  const seed = quiz?.id ? quiz : emptyAdvancedQuizDraft();
  const [tab, setTab] = useState(() => advancedQuizDefaultTab(creating || !quiz?.id));
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [memberOpen, setMemberOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [memberDirty, setMemberDirty] = useState(false);
  const [config, setConfig] = useState(() => ({ ...seed }));
  const [baseline, setBaseline] = useState(() => snapshotAdvancedQuizConfig(seed));
  const [persistedQuiz, setPersistedQuiz] = useState(quiz?.id ? quiz : null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [timerCustom, setTimerCustom] = useState(() =>
    isAdvancedQuizCustomTimer(seed.defaultTimerSec),
  );
  const wasOpenRef = useRef(false);
  const saveLockRef = useRef(false);
  const memberEditorRef = useRef(null);

  const liveQuiz = persistedQuiz?.id ? persistedQuiz : quiz?.id ? quiz : null;
  const persisted = Boolean(liveQuiz?.id);
  const locked = Boolean(liveQuiz?.locked);
  const questions = Array.isArray(liveQuiz?.questions) ? liveQuiz.questions : [];
  const count = Number(liveQuiz?.questionCount ?? questions.length) || 0;
  const timed = String(config.playMode || liveQuiz?.playMode || "KNOWLEDGE") !== "KNOWLEDGE";
  const configDirty = isAdvancedQuizConfigDirty(baseline, config);
  const unsaved = memberOpen ? memberDirty : configDirty;
  const playEnabled = Boolean(liveQuiz?.playEnabled);
  const selfServicePlayEnabled = Boolean(liveQuiz?.selfServicePlayEnabled);
  const dialogTitle = memberOpen
    ? editingQuestion?.id
      ? "Modifier la question"
      : "Ajouter une question"
    : persisted
      ? locked
        ? "Consulter le quiz"
        : "Modifier le quiz"
      : "Créer un quiz";

  const independent = useMemo(
    () => (Array.isArray(independentQuizzes) ? independentQuizzes : []),
    [independentQuizzes],
  );

  useLayoutEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    const nextSeed = quiz?.id ? quiz : emptyAdvancedQuizDraft();
    setTab(advancedQuizDefaultTab(creating || !quiz?.id));
    setBusy(false);
    setSaving(false);
    setError(null);
    setMemberOpen(false);
    setEditingQuestion(null);
    setMemberDirty(false);
    const seeded = {
      ...nextSeed,
      scheduledOpenAt: isoToDatetimeLocal(nextSeed.scheduledOpenAt),
      scheduledCloseAt: isoToDatetimeLocal(nextSeed.scheduledCloseAt),
    };
    setConfig(seeded);
    setBaseline(snapshotAdvancedQuizConfig(seeded));
    setPersistedQuiz(quiz?.id ? quiz : null);
    setConfirmClose(false);
    setConfirmTarget(null);
    setTimerCustom(isAdvancedQuizCustomTimer(nextSeed.defaultTimerSec));
    saveLockRef.current = false;
  }, [open, creating, quiz]);

  useEffect(() => {
    if (!open || !quiz?.id) return;
    setPersistedQuiz(quiz);
  }, [open, quiz]);

  const handleMemberDirty = useCallback((dirty) => {
    setMemberDirty(Boolean(dirty));
  }, []);

  const requestClose = useCallback(() => {
    if (busy || saving) return;
    if (confirmClose) {
      setConfirmClose(false);
      setConfirmTarget(null);
      return;
    }
    if (unsaved) {
      setConfirmTarget(memberOpen ? "member" : "editor");
      setConfirmClose(true);
      return;
    }
    if (memberOpen) {
      setMemberOpen(false);
      setEditingQuestion(null);
      return;
    }
    onClose();
  }, [busy, confirmClose, memberOpen, onClose, saving, unsaved]);

  const requestMemberBack = useCallback(() => {
    if (busy || saving) return;
    if (memberDirty) {
      setConfirmTarget("member");
      setConfirmClose(true);
      return;
    }
    setMemberOpen(false);
    setEditingQuestion(null);
    setMemberDirty(false);
  }, [busy, memberDirty, saving]);

  async function persistConfig({ notifySuccess = false } = {}) {
    if (saveLockRef.current || saving) return null;
    const payload = advancedQuizConfigPayload(config);
    if (!payload.title) {
      setError(ADVANCED_QUIZ_TITLE_REQUIRED);
      setTab("config");
      return null;
    }
    saveLockRef.current = true;
    setSaving(true);
    setBusy(true);
    setError(null);
    let nextQuiz = liveQuiz;
    const creatingNow = !nextQuiz?.id;
    try {
      if (creatingNow) {
        const createdRes = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/advanced-quizzes`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: payload.title,
              description: payload.description || null,
            }),
          },
        );
        const createdBody = await createdRes.json().catch(() => ({}));
        if (!createdRes.ok) throw new Error(readApiError(createdBody, createdRes.status));
        nextQuiz = createdBody?.quiz;
        if (!nextQuiz?.id) throw new Error("Création du quiz impossible.");
        setPersistedQuiz(nextQuiz);
      }
      const res = await adminFetch(quizBaseUrl(eventId, nextQuiz.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(readApiError(body, res.status));
      const saved = body?.quiz || nextQuiz;
      setPersistedQuiz(saved);
      setConfig({ ...saved });
      setBaseline(snapshotAdvancedQuizConfig(saved));
      setTimerCustom(isAdvancedQuizCustomTimer(saved.defaultTimerSec));
      if (creatingNow) onCreated?.(saved);
      await onChanged?.();
      if (notifySuccess && typeof onNotice === "function") {
        onNotice("Configuration enregistrée");
      }
      return saved;
    } catch (e) {
      if (creatingNow && nextQuiz?.id) {
        onCreated?.(nextQuiz);
        await onChanged?.();
      }
      setError(e?.message || "Enregistrement impossible.");
      return null;
    } finally {
      saveLockRef.current = false;
      setSaving(false);
      setBusy(false);
    }
  }

  async function call(path, options = {}) {
    if (!liveQuiz?.id) {
      setError("Enregistrez d’abord le titre du quiz dans Configuration.");
      setTab("config");
      return null;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch(`${quizBaseUrl(eventId, liveQuiz.id)}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(readApiError(body, res.status));
      await onChanged?.();
      if (body?.quiz) {
        setPersistedQuiz(body.quiz);
        if (path === "" || path === "/transition") {
          setConfig((prev) => ({ ...prev, ...body.quiz }));
          if (path === "") setBaseline(snapshotAdvancedQuizConfig(body.quiz));
        }
      }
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
      if (liveQuiz?.id) {
        const patched = await adminFetch(quizBaseUrl(eventId, liveQuiz.id), {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ coverUrl: stored }),
        });
        const patchedBody = await patched.json().catch(() => ({}));
        if (!patched.ok) throw new Error(readApiError(patchedBody, patched.status));
        if (patchedBody?.quiz) {
          setPersistedQuiz(patchedBody.quiz);
          setBaseline((prev) => ({ ...prev, coverUrl: stored }));
        }
        await onChanged?.();
      }
    } catch (e) {
      setError(e?.message || LANDING_PHOTO_TOO_HEAVY_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  async function openMemberEditor(question) {
    if (!persisted || configDirty) {
      const saved = await persistConfig();
      if (!saved?.id) return;
    }
    setEditingQuestion(question);
    setMemberOpen(true);
    setTab("questions");
  }

  async function markReady() {
    if (configDirty) {
      const saved = await persistConfig();
      if (!saved?.id) return;
    }
    await call("/transition", {
      method: "POST",
      body: JSON.stringify({ action: "READY" }),
    });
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

  function applyTimerSelect(value) {
    if (value === "custom") {
      setTimerCustom(true);
      return;
    }
    setTimerCustom(false);
    setConfig({
      ...config,
      defaultTimerSec: value ? Number(value) : null,
    });
  }

  function applyCustomTimer(raw) {
    if (raw === "" || raw == null) {
      setTimerCustom(true);
      setConfig({ ...config, defaultTimerSec: null });
      return;
    }
    const n = Number(raw);
    if (isAdvancedQuizTimerPreset(n)) {
      setTimerCustom(false);
      setConfig({ ...config, defaultTimerSec: n });
      return;
    }
    setTimerCustom(true);
    setConfig({ ...config, defaultTimerSec: n });
  }

  const coverSrc = resolveApiAssetUrl(config.coverUrl || liveQuiz?.coverUrl || "");
  const previewCoverSrc = resolveApiAssetUrl(liveQuiz?.coverUrl || config.coverUrl || "");
  const previewTitle = config.title || liveQuiz?.title || "Quiz sans titre";
  const timerSelectValue = advancedQuizTimerSelectValue(config.defaultTimerSec, timerCustom);
  const showCustomTimer = timed && timerSelectValue === "custom";

  return (
    <>
      <QuestionEditorDialog
        open={open}
        title={dialogTitle}
        onClose={requestClose}
        busy={busy || saving}
        className={`aq-editor-dialog${memberOpen ? " is-member-editing" : ""}`}
        testId="advanced-quiz-editor"
        footer={
          memberOpen ? (
            <div className="qe-actions">
              <button
                type="button"
                className="qe-btn qe-btn-secondary"
                disabled={busy || saving}
                onClick={requestMemberBack}
                data-testid="advanced-quiz-member-back"
              >
                Retour aux questions
              </button>
              {locked ? null : (
                <button
                  type="button"
                  className="qe-btn qe-btn-primary"
                  disabled={busy || saving}
                  onClick={() => void memberEditorRef.current?.submit()}
                  data-testid="advanced-quiz-member-save"
                >
                  {busy
                    ? "Enregistrement…"
                    : editingQuestion?.id
                      ? "Enregistrer"
                      : "Ajouter la question"}
                </button>
              )}
            </div>
          ) : (
            <div className="qe-actions">
              <button
                type="button"
                className="qe-btn qe-btn-secondary"
                disabled={busy || saving}
                onClick={requestClose}
                data-testid="advanced-quiz-back"
              >
                Fermer
              </button>
              {!locked && tab === "config" ? (
                <button
                  type="button"
                  className="qe-btn qe-btn-primary"
                  disabled={busy || saving}
                  onClick={() => void persistConfig({ notifySuccess: true })}
                  data-testid="advanced-quiz-save-config"
                >
                  {saving || busy
                    ? "Enregistrement…"
                    : persisted
                      ? "Enregistrer la configuration"
                      : "Enregistrer le brouillon"}
                </button>
              ) : null}
            </div>
          )
        }
      >
        <div className="aq-editor">
          {memberOpen ? null : (
            <>
              <div className="aq-editor-head">
                <div>
                  <p className="aq-editor-kicker">Quiz avancé</p>
                  <h3 className="aq-editor-title">{previewTitle}</h3>
                  <div className="aq-editor-meta">
                    <span className="aq-status-help">
                      <span className="aq-badge">
                        {persisted ? advancedQuizStatusLabel(liveQuiz) : "Nouveau brouillon"}
                      </span>
                      {!persisted || liveQuiz.status === "DRAFT" ? (
                        <ContextualHelp
                          text={ADVANCED_QUIZ_HELP.statusDraft}
                          label="Brouillon"
                        />
                      ) : null}
                      {liveQuiz?.status === "READY" ? (
                        <ContextualHelp
                          text={ADVANCED_QUIZ_HELP.statusReady}
                          label="Prêt"
                        />
                      ) : null}
                    </span>
                    <span className="aq-badge">
                      {count} question{count > 1 ? "s" : ""}
                    </span>
                    {locked ? <span className="aq-badge">Paramètres verrouillés</span> : null}
                  </div>
                </div>
                {persisted ? (
                  <div className="aq-editor-actions">
                    {liveQuiz.status === "DRAFT" ? (
                      <span className="aq-action-help">
                        <button
                          type="button"
                          className="qe-btn qe-btn-primary"
                          disabled={busy || saving}
                          onClick={() => void markReady()}
                        >
                          Marquer prêt
                        </button>
                        <ContextualHelp
                          text={ADVANCED_QUIZ_HELP.markReady}
                          label="Marquer prêt"
                        />
                      </span>
                    ) : null}
                    {liveQuiz.status === "READY" ? (
                      <>
                        <span className="aq-action-help">
                          <button
                            type="button"
                            className="qe-btn qe-btn-secondary"
                            disabled={busy || saving}
                            onClick={() =>
                              void call("/transition", {
                                method: "POST",
                                body: JSON.stringify({ action: "DRAFT" }),
                              })
                            }
                          >
                            Revenir en brouillon
                          </button>
                          <ContextualHelp
                            text={ADVANCED_QUIZ_HELP.backToDraft}
                            label="Revenir en brouillon"
                          />
                        </span>
                        {playEnabled ? (
                          <button
                            type="button"
                            className="qe-btn qe-btn-primary"
                            disabled={busy || saving}
                            onClick={() =>
                              void call("/transition", {
                                method: "POST",
                                body: JSON.stringify({ action: "LAUNCH" }),
                              })
                            }
                          >
                            Lancer
                          </button>
                        ) : selfServicePlayEnabled ? (
                          <span className="aq-action-help">
                            <button
                              type="button"
                              className="qe-btn qe-btn-primary"
                              disabled={busy || saving}
                              onClick={() =>
                                void call("/self-service/open", {
                                  method: "POST",
                                  body: "{}",
                                })
                              }
                            >
                              Ouvrir en Libre-service
                            </button>
                            <ContextualHelp
                              text={ADVANCED_QUIZ_HELP.selfServiceOpen}
                              label="Ouvrir en Libre-service"
                            />
                          </span>
                        ) : (
                          <p className="aq-help" data-testid="advanced-quiz-launch-disabled">
                            Le lancement n’est pas encore disponible.
                          </p>
                        )}
                      </>
                    ) : null}
                    {liveQuiz.status === "RUNNING" ? (
                      <>
                        <button
                          type="button"
                          className="qe-btn qe-btn-secondary"
                          disabled={busy || saving}
                          onClick={() =>
                            void call("/transition", {
                              method: "POST",
                              body: JSON.stringify({ action: "STOP" }),
                            })
                          }
                        >
                          Arrêt anticipé
                        </button>
                        {selfServicePlayEnabled ? (
                          <>
                            {liveQuiz.participationOpen ? (
                              <span className="aq-action-help">
                                <button
                                  type="button"
                                  className="qe-btn qe-btn-secondary"
                                  disabled={busy || saving}
                                  onClick={() =>
                                    void call("/self-service/close", {
                                      method: "POST",
                                      body: "{}",
                                    })
                                  }
                                >
                                  Fermer les participations
                                </button>
                                <ContextualHelp
                                  text={ADVANCED_QUIZ_HELP.selfServiceClose}
                                  label="Fermer les participations"
                                />
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="qe-btn qe-btn-primary"
                                disabled={busy || saving || Boolean(liveQuiz.participationClosedAt)}
                                onClick={() =>
                                  void call("/self-service/open", {
                                    method: "POST",
                                    body: "{}",
                                  })
                                }
                              >
                                Ouvrir les participations
                              </button>
                            )}
                            <p className="aq-help" data-testid="advanced-quiz-ss-counts">
                              {Number(liveQuiz.startedAttempts || 0)} commencée
                              {Number(liveQuiz.startedAttempts || 0) > 1 ? "s" : ""}
                              {" · "}
                              {Number(liveQuiz.completedAttempts || 0)} terminée
                              {Number(liveQuiz.completedAttempts || 0) > 1 ? "s" : ""}
                            </p>
                          </>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                ) : null}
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
            </>
          )}

          {error ? (
            <p className="aq-alert" role="alert">
              {error}
            </p>
          ) : null}

          {memberOpen ? (
            <AdvancedQuizMemberQuestionModal
              ref={memberEditorRef}
              open={memberOpen}
              busy={busy}
              locked={locked}
              playMode={config.playMode || liveQuiz?.playMode}
              defaultPoints={config.defaultPoints || liveQuiz?.defaultPoints}
              initialQuestion={editingQuestion}
              error={error}
              onDirtyChange={handleMemberDirty}
              onClose={requestMemberBack}
              onSaved={() => {
                setMemberOpen(false);
                setEditingQuestion(null);
                setMemberDirty(false);
              }}
              onSave={saveMember}
            />
          ) : null}

          {!memberOpen && tab === "questions" ? (
            <section className="aq-section aq-editor-scroll" data-testid="advanced-quiz-questions">
              <div className="aq-editor-head">
                <h3 className="aq-section-title">Questions du quiz</h3>
                {!locked ? (
                  <button
                    type="button"
                    className="qe-btn qe-btn-primary"
                    data-testid="advanced-quiz-add-question"
                    disabled={busy || saving}
                    onClick={() => void openMemberEditor(null)}
                  >
                    Ajouter une question
                  </button>
                ) : null}
              </div>

              {!persisted ? (
                <p className="aq-empty" data-testid="advanced-quiz-questions-empty">
                  Enregistrez d’abord le titre dans Configuration. Aucun quiz n’est créé à
                  l’ouverture.
                </p>
              ) : questions.length === 0 ? (
                <p className="aq-empty" data-testid="advanced-quiz-questions-empty">
                  Aucune question dans ce quiz. Ajoutez une question pour commencer.
                </p>
              ) : (
                <ol className="aq-question-list">
                  {questions.map((question, index) => (
                    <li key={question.id}>
                      <article
                        className="landing-question-card"
                        style={{
                          ...landingAdminCardStyle,
                          padding: "0.9rem 1rem",
                          minWidth: 0,
                        }}
                        data-testid="advanced-quiz-question-card"
                      >
                        <div className="landing-question-card-head">
                          <span
                            style={{
                              flex: "0 0 auto",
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
                              display: "inline-flex",
                              alignItems: "center",
                              minWidth: 0,
                              flex: "1 1 auto",
                              color: LANDING_ADMIN_PURPLE,
                              fontSize: "0.78rem",
                              fontWeight: 750,
                            }}
                          >
                            Quiz
                          </span>
                          {!locked ? (
                            <div className="landing-question-card-moves">
                              <div className="landing-question-reorder">
                                <button
                                  type="button"
                                  className="landing-question-move"
                                  disabled={busy || saving || index === 0}
                                  aria-label="Monter la question"
                                  title="Monter la question"
                                  onClick={() => moveQuestion(question.id, -1)}
                                >
                                  <ArrowUpIcon />
                                </button>
                                <button
                                  type="button"
                                  className="landing-question-move"
                                  disabled={busy || saving || index === questions.length - 1}
                                  aria-label="Descendre la question"
                                  title="Descendre la question"
                                  onClick={() => moveQuestion(question.id, 1)}
                                >
                                  <ArrowDownIcon />
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                        <h3
                          style={{
                            margin: 0,
                            fontSize: "1rem",
                            fontWeight: 750,
                            color: "#0f172a",
                            lineHeight: 1.4,
                            overflowWrap: "anywhere",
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
                        <div className="landing-question-actions-block">
                          <div className="landing-question-actions">
                            <button
                              type="button"
                              className="landing-question-action"
                              disabled={busy || saving || locked}
                              aria-label="Modifier la question"
                              title="Modifier la question"
                              onClick={() => void openMemberEditor(question)}
                            >
                              <PencilIcon />
                              <span>Modifier</span>
                            </button>
                            <button
                              type="button"
                              className="landing-question-action"
                              disabled={busy || saving || locked}
                              aria-label="Dupliquer la question"
                              title="Dupliquer la question"
                              onClick={() =>
                                void call(`/questions/${encodeURIComponent(question.id)}/duplicate`, {
                                  method: "POST",
                                  body: "{}",
                                })
                              }
                            >
                              <DuplicateIcon />
                              <span>Dupliquer</span>
                            </button>
                            <button
                              type="button"
                              className={
                                busy || saving || locked
                                  ? "landing-question-delete"
                                  : "landing-question-delete landing-question-delete--active"
                              }
                              disabled={busy || saving || locked}
                              aria-label="Supprimer la question"
                              title="Supprimer la question"
                              onClick={() =>
                                void call(`/questions/${encodeURIComponent(question.id)}`, {
                                  method: "DELETE",
                                })
                              }
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        </div>
                      </article>
                    </li>
                  ))}
                </ol>
              )}

              {!locked && persisted && independent.length > 0 ? (
                <div className="aq-field">
                  <label className="aq-label" htmlFor="advanced-quiz-copy-independent">
                    Copier une question Quiz existante
                  </label>
                  <select
                    id="advanced-quiz-copy-independent"
                    className="aq-select"
                    defaultValue=""
                    disabled={busy || saving}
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

          {!memberOpen && tab === "config" ? (
            <div className="aq-section aq-editor-scroll" data-testid="advanced-quiz-config">
              <section className="aq-section" style={landingAdminCardStyle}>
                <h3 className="aq-section-title">Informations générales</h3>
                <div className="aq-field">
                  <label className="aq-label" htmlFor="advanced-quiz-title">
                    Titre
                  </label>
                  <input
                    id="advanced-quiz-title"
                    className="aq-input"
                    data-testid="advanced-quiz-title"
                    value={config.title || ""}
                    disabled={locked}
                    maxLength={160}
                    onChange={(event) => setConfig({ ...config, title: event.target.value })}
                  />
                  {persisted ? (
                    <p className="aq-help">Obligatoire.</p>
                  ) : (
                    <p className="aq-help">Obligatoire. Le brouillon n’est créé qu’après enregistrement.</p>
                  )}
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
                    disabled={locked || busy || saving}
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
                          onChange={() => {
                            setTimerCustom(
                              mode.id === "KNOWLEDGE"
                                ? false
                                : isAdvancedQuizCustomTimer(config.defaultTimerSec),
                            );
                            setConfig({
                              ...config,
                              playMode: mode.id,
                              defaultTimerSec:
                                mode.id === "KNOWLEDGE" ? null : config.defaultTimerSec,
                            });
                          }}
                        />
                        <span className="aq-mode-card-title">
                          <strong>{mode.label}</strong>
                          <ContextualHelp
                            text={ADVANCED_QUIZ_PLAY_MODE_HELP[mode.id]}
                            label={mode.label}
                          />
                        </span>
                        <span>{mode.help}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="aq-field">
                  <div className="aq-label-row">
                    <label className="aq-label" htmlFor="advanced-quiz-points">
                      Points par bonne réponse
                    </label>
                    <ContextualHelp
                      text={ADVANCED_QUIZ_HELP.defaultPoints}
                      label="Points par bonne réponse"
                    />
                  </div>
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
                      <div className="aq-label-row">
                        <label className="aq-label" htmlFor="advanced-quiz-timer">
                          Durée du chronomètre
                        </label>
                        <ContextualHelp
                          text={ADVANCED_QUIZ_HELP.timerDuration}
                          label="Durée du chronomètre"
                        />
                      </div>
                      <select
                        id="advanced-quiz-timer"
                        className="aq-select"
                        data-testid="advanced-quiz-timer"
                        value={timerSelectValue}
                        disabled={locked}
                        onChange={(event) => applyTimerSelect(event.target.value)}
                      >
                        <option value="">Non définie</option>
                        {ADVANCED_QUIZ_TIMER_PRESETS.map((sec) => (
                          <option key={sec} value={sec}>
                            {sec} s
                          </option>
                        ))}
                        <option value="custom">Durée personnalisée</option>
                      </select>
                    </div>
                    {showCustomTimer ? (
                      <div className="aq-field">
                        <div className="aq-label-row">
                          <label className="aq-label" htmlFor="advanced-quiz-timer-custom">
                            Durée personnalisée (secondes)
                          </label>
                          <ContextualHelp
                            text={ADVANCED_QUIZ_HELP.timerCustom}
                            label="Durée personnalisée"
                          />
                        </div>
                        <input
                          id="advanced-quiz-timer-custom"
                          className="aq-input"
                          data-testid="advanced-quiz-timer-custom"
                          type="number"
                          min={5}
                          max={600}
                          disabled={locked}
                          value={config.defaultTimerSec || ""}
                          onChange={(event) => applyCustomTimer(event.target.value)}
                        />
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p className="aq-help">Le mode Connaissances n’utilise pas de chronomètre.</p>
                )}
              </section>

              <section className="aq-section" style={landingAdminCardStyle}>
                <h3 className="aq-section-title">Progression et corrections</h3>
                <div className="aq-check-row">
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
                  <ContextualHelp
                    text={ADVANCED_QUIZ_HELP.shuffleAnswers}
                    label="Mélanger les réponses"
                  />
                </div>
                <div className="aq-check-row">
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
                  <ContextualHelp
                    text={ADVANCED_QUIZ_HELP.shuffleQuestions}
                    label="Mélanger les questions en Libre-service"
                  />
                </div>
                <div className="aq-field">
                  <div className="aq-label-row">
                    <label className="aq-label" htmlFor="advanced-quiz-correction">
                      Politique de correction
                    </label>
                    <ContextualHelp
                      text={ADVANCED_QUIZ_HELP.correctionPolicy}
                      label="Politique de correction"
                    />
                  </div>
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
                  L’identification et le nombre de tentatives s’appliquent au Libre-service.
                  Le classement n’est pas affiché aux participants pour le moment.
                </p>
                <div className="aq-field">
                  <div className="aq-label-row">
                    <label className="aq-label" htmlFor="advanced-quiz-identity">
                      Identification
                    </label>
                    <ContextualHelp
                      text={ADVANCED_QUIZ_HELP.identityMode}
                      label="Identification"
                    />
                  </div>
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
                  <div className="aq-label-row">
                    <label className="aq-label" htmlFor="advanced-quiz-attempts">
                      Nombre de tentatives
                    </label>
                    <ContextualHelp
                      text={ADVANCED_QUIZ_HELP.maxAttempts}
                      label="Nombre de tentatives"
                    />
                  </div>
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
                <div className="aq-check-row">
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
                  <ContextualHelp
                    text={ADVANCED_QUIZ_HELP.trainingAttempts}
                    label="Tentatives d’entraînement"
                  />
                </div>
                <div className="aq-field">
                  <div className="aq-label-row">
                    <label className="aq-label" htmlFor="advanced-quiz-ranking-visibility">
                      Visibilité du classement
                    </label>
                    <ContextualHelp
                      text={ADVANCED_QUIZ_HELP.rankingVisibility}
                      label="Visibilité du classement"
                    />
                  </div>
                  <select
                    id="advanced-quiz-ranking-visibility"
                    className="aq-select"
                    value={config.rankingVisibility || "PARTICIPANTS"}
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
                  <div className="aq-label-row">
                    <label className="aq-label" htmlFor="advanced-quiz-ranking-publish">
                      Publication du classement
                    </label>
                    <ContextualHelp
                      text={ADVANCED_QUIZ_HELP.rankingPublish}
                      label="Publication du classement"
                    />
                  </div>
                  <select
                    id="advanced-quiz-ranking-publish"
                    className="aq-select"
                    value={config.rankingPublishMode || "AUTO"}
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
                <div className="aq-field">
                  <div className="aq-label-row">
                    <label className="aq-label" htmlFor="advanced-quiz-scheduled-open">
                      Ouverture programmée
                    </label>
                    <ContextualHelp
                      text={ADVANCED_QUIZ_HELP.scheduledOpen}
                      label="Ouverture programmée"
                    />
                  </div>
                  <input
                    id="advanced-quiz-scheduled-open"
                    className="aq-input"
                    type="datetime-local"
                    disabled={locked}
                    value={config.scheduledOpenAt || ""}
                    onChange={(event) =>
                      setConfig({ ...config, scheduledOpenAt: event.target.value })
                    }
                  />
                </div>
                <div className="aq-field">
                  <div className="aq-label-row">
                    <label className="aq-label" htmlFor="advanced-quiz-scheduled-close">
                      Fermeture programmée
                    </label>
                    <ContextualHelp
                      text={ADVANCED_QUIZ_HELP.scheduledClose}
                      label="Fermeture programmée"
                    />
                  </div>
                  <input
                    id="advanced-quiz-scheduled-close"
                    className="aq-input"
                    type="datetime-local"
                    disabled={locked}
                    value={config.scheduledCloseAt || ""}
                    onChange={(event) =>
                      setConfig({ ...config, scheduledCloseAt: event.target.value })
                    }
                  />
                </div>
              </section>
            </div>
          ) : null}

          {!memberOpen && tab === "preview" ? (
            <section className="aq-section aq-editor-scroll" data-testid="advanced-quiz-preview">
              <p className="aq-help">
                Aperçu organisateur — avec correction. Aucune participation, aucune réponse et
                aucune capacité participant ne sont enregistrées.
              </p>
              <article className="aq-preview-card" style={landingAdminCardStyle}>
                {previewCoverSrc ? (
                  <img className="aq-preview-cover" src={previewCoverSrc} alt="" />
                ) : null}
                <h3 className="aq-section-title">{previewTitle}</h3>
                {config.description || liveQuiz?.description ? (
                  <p className="aq-help">{config.description || liveQuiz.description}</p>
                ) : null}
                {config.introMessage || liveQuiz?.introMessage ? (
                  <p>{config.introMessage || liveQuiz.introMessage}</p>
                ) : null}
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
                    label={ORGANIZER_PREVIEW_LABEL}
                  />
                ))
              )}
              {config.endMessage || liveQuiz?.endMessage ? (
                <p>{config.endMessage || liveQuiz.endMessage}</p>
              ) : null}
            </section>
          ) : null}
        </div>
      </QuestionEditorDialog>
      <QuestionEditorCloseConfirm
        open={open && confirmClose}
        onContinue={() => {
          setConfirmClose(false);
          setConfirmTarget(null);
        }}
        onDiscard={() => {
          const target = confirmTarget;
          setConfirmClose(false);
          setConfirmTarget(null);
          if (target === "member") {
            setMemberOpen(false);
            setEditingQuestion(null);
            setMemberDirty(false);
            return;
          }
          onClose();
        }}
      />
    </>
  );
}
