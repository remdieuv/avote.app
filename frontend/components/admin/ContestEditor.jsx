"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ContestQuestionEditor } from "@/components/admin/ContestQuestionEditor";
import { FormBuilderPanel } from "@/components/admin/FormBuilderPanel";
import { ContextualHelp } from "@/components/help/ContextualHelp";
import { QuestionEditorCloseConfirm } from "@/components/question-editor/QuestionEditorCloseConfirm";
import { QuestionEditorDialog } from "@/components/question-editor/QuestionEditorDialog";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrl } from "@/lib/assetUrl";
import {
  datetimeLocalToIso,
  isoToDatetimeLocal,
} from "@/lib/eventDiscoverMeta";
import {
  CONTEST_HELP,
} from "@/lib/contestHelp";
import {
  CONTEST_QUESTION_MODES,
  CONTEST_RULES_DISCLAIMER,
  CONTEST_SELECTION_MODES,
  contestConfigPayload,
  contestStatusLabel,
  emptyContestDraft,
  emptyPrizeDraft,
  emptyQuestionDraft,
  isContestConfigDirty,
  CONTEST_BULK_QUESTIONS_HELP,
  contestMinScoreChoices,
  nextPrizeAttributionOrder,
  prizeDraftFromServer,
  snapshotContestConfig,
  summarizeContestPrizes,
} from "@/lib/contestModule";
import {
  LANDING_PHOTO_TOO_HEAVY_MESSAGE,
  prepareLandingPhotoForUpload,
} from "@/lib/compressLandingPhoto";
import "./advanced-quiz-editor.css";
import "./contest-editor.css";
import "@/components/question-editor/question-editor.css";

const TABS = [
  { id: "config", label: "Concours" },
  { id: "prizes", label: "Lots" },
  { id: "questions", label: "Questions" },
  { id: "form", label: "Formulaire" },
  { id: "rules", label: "Règlement" },
  { id: "preview", label: "Aperçu" },
];

function readApiError(body, status) {
  if (body && typeof body === "object" && typeof body.error === "string") {
    return body.error;
  }
  return `Erreur ${status}`;
}

function contestBaseUrl(eventId, contestId) {
  return `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/contests/${encodeURIComponent(contestId)}`;
}

function seedFromContest(contest) {
  const base = contest?.id ? contest : emptyContestDraft();
  return {
    ...emptyContestDraft(),
    ...base,
    minScore: base.minScore ?? "",
    eligibilityMinAge: base.eligibilityMinAge ?? "",
    scheduledOpenAt: isoToDatetimeLocal(base.scheduledOpenAt),
    scheduledCloseAt: isoToDatetimeLocal(base.scheduledCloseAt),
    prizes: (Array.isArray(base.prizes) ? base.prizes : []).map(prizeDraftFromServer),
    questions: Array.isArray(base.questions) ? base.questions : [],
  };
}

function HelpLabel({ htmlFor, label, help, helpLabel }) {
  return (
    <div className="aq-label-row">
      <label className="aq-label" htmlFor={htmlFor}>
        {label}
      </label>
      <ContextualHelp text={help} label={helpLabel || label} />
    </div>
  );
}

export function ContestEditor({
  open,
  eventId,
  contest = null,
  creating = false,
  consultationMode = "LIVE",
  onClose,
  onChanged,
  onCreated,
  onNotice,
}) {
  const [tab, setTab] = useState("config");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [config, setConfig] = useState(() => seedFromContest(contest));
  const [baseline, setBaseline] = useState(() => snapshotContestConfig(seedFromContest(contest)));
  const [persisted, setPersisted] = useState(contest?.id ? contest : null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [questionDraft, setQuestionDraft] = useState(null);
  const [bulkQuestionsText, setBulkQuestionsText] = useState("");
  const [focusField, setFocusField] = useState(null);
  const wasOpenRef = useRef(false);
  const saveLockRef = useRef(false);

  const live = persisted?.id ? persisted : contest?.id ? contest : null;
  const saved = Boolean(live?.id);
  const locked = Boolean(live?.locked);
  const dirty = isContestConfigDirty(baseline, config);
  const summary = summarizeContestPrizes(config.prizes);
  const withQuestions = config.questionMode === "WITH_QUESTIONS";
  const dialogTitle = saved
    ? locked
      ? "Consulter le concours"
      : "Modifier le concours"
    : "Créer un concours";

  useLayoutEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    const seeded = seedFromContest(contest);
    setTab("config");
    setBusy(false);
    setSaving(false);
    setError(null);
    setConfig(seeded);
    setBaseline(snapshotContestConfig(seeded));
    setPersisted(contest?.id ? contest : null);
    setConfirmClose(false);
    setQuestionDraft(null);
    saveLockRef.current = false;
  }, [open, contest]);

  useEffect(() => {
    if (!open || !contest?.id) return;
    setPersisted(contest);
  }, [open, contest]);

  useEffect(() => {
    if (config.questionMode !== "WITH_QUESTIONS" && tab === "questions") {
      setTab("config");
    }
  }, [config.questionMode, tab]);

  useEffect(() => {
    if (!focusField) return undefined;
    const node =
      document.getElementById(focusField) ||
      document.querySelector(`[data-testid="${focusField}"]`);
    if (node && typeof node.focus === "function") node.focus();
    if (node && typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ block: "center" });
    }
    return undefined;
  }, [focusField, tab]);

  useEffect(() => {
    if (!open || !contest?.id || !eventId) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(contestBaseUrl(eventId, contest.id), {
          cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || cancelled || !body?.contest) return;
        applyContest(body.contest);
      } catch {
        /* L’éditeur conserve le brouillon déjà chargé. */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, contest?.id, eventId]);

  const requestClose = useCallback(() => {
    if (busy || saving) return;
    if (confirmClose) {
      setConfirmClose(false);
      return;
    }
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onClose();
  }, [busy, confirmClose, dirty, onClose, saving]);

  function applyContest(next) {
    if (!next?.id) return;
    const seeded = seedFromContest(next);
    setPersisted(next);
    setConfig(seeded);
    setBaseline(snapshotContestConfig(seeded));
  }

  async function persistConfig({ notifySuccess = false } = {}) {
    if (saveLockRef.current || saving || locked) return null;
    const payload = contestConfigPayload(config);
    if (!payload.title) {
      setError("Le titre du concours est obligatoire.");
      setTab("config");
      return null;
    }
    if (payload.scheduleMode === "SCHEDULED") {
      payload.scheduledOpenAt = datetimeLocalToIso(config.scheduledOpenAt);
      payload.scheduledCloseAt = datetimeLocalToIso(config.scheduledCloseAt);
      if (payload.scheduledOpenAt === undefined || payload.scheduledCloseAt === undefined) {
        setError("Les dates d’ouverture ou de clôture sont invalides.");
        setTab("config");
        return null;
      }
    }
    saveLockRef.current = true;
    setSaving(true);
    setError(null);
    try {
      let next = live;
      if (!next?.id) {
        const createdRes = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/contests`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: payload.title, description: payload.description }),
          },
        );
        const createdBody = await createdRes.json().catch(() => ({}));
        if (!createdRes.ok) throw new Error(readApiError(createdBody, createdRes.status));
        next = createdBody.contest;
        onCreated?.(next);
      }
      const res = await adminFetch(contestBaseUrl(eventId, next.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(readApiError(body, res.status));
      applyContest(body.contest);
      await onChanged?.();
      if (notifySuccess) onNotice?.("Configuration enregistrée");
      return body.contest;
    } catch (e) {
      setError(e?.message || "Enregistrement impossible.");
      return null;
    } finally {
      saveLockRef.current = false;
      setSaving(false);
    }
  }

  async function call(path, options = {}) {
    let contestId = live?.id || persisted?.id;
    if (!contestId) {
      const created = await persistConfig();
      contestId = created?.id;
    }
    if (!contestId) {
      setError("Enregistrez d’abord le concours.");
      return null;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch(`${contestBaseUrl(eventId, contestId)}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(readApiError(body, res.status));
      if (body?.contest) applyContest(body.contest);
      await onChanged?.();
      return body;
    } catch (e) {
      setError(e?.message || "Action impossible.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function uploadPrizeImage(index, file) {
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
      const stored = data.url || data.imageUrl || data.path;
      if (!stored) throw new Error(LANDING_PHOTO_TOO_HEAVY_MESSAGE);
      setConfig((prev) => {
        const prizes = prev.prizes.slice();
        prizes[index] = { ...prizes[index], imageUrl: stored };
        return { ...prev, prizes };
      });
    } catch (e) {
      setError(e?.message || "Téléversement impossible.");
    } finally {
      setBusy(false);
    }
  }

  function updatePrize(index, patch) {
    setConfig((prev) => {
      const prizes = prev.prizes.slice();
      prizes[index] = { ...prizes[index], ...patch };
      return { ...prev, prizes };
    });
  }

  const scheduleHint =
    String(consultationMode || "").toUpperCase() === "SELF_SERVICE"
      ? "En Libre-service, une ouverture programmée pourra être appliquée automatiquement."
      : "En Live animé, l’ouverture et la clôture restent pilotées manuellement depuis la régie.";

  return (
    <>
      <QuestionEditorDialog
        open={open}
        title={dialogTitle}
        onClose={requestClose}
        busy={busy || saving}
        className="contest-editor-dialog aq-editor-dialog"
        testId="contest-editor"
        footer={
          <div className="qe-actions">
            <button
              type="button"
              className="qe-btn qe-btn-secondary"
              disabled={busy || saving}
              onClick={requestClose}
              data-testid="contest-editor-close"
            >
              Fermer
            </button>
            {!locked ? (
              <button
                type="button"
                className="qe-btn qe-btn-primary"
                disabled={busy || saving}
                onClick={() => void persistConfig({ notifySuccess: true })}
                data-testid="contest-save-config"
              >
                {saving || busy ? "Enregistrement…" : "Enregistrer le brouillon"}
              </button>
            ) : null}
          </div>
        }
      >
        <div className="contest-editor aq-editor">
          <div className="aq-editor-head">
            <div>
              <p className="aq-editor-kicker">Concours</p>
              <h3 className="aq-editor-title">
                {config.title || "Nouveau concours"}
              </h3>
              <div className="aq-editor-meta">
                <span className="aq-badge">
                  {saved ? contestStatusLabel(live) : "Nouveau brouillon"}
                </span>
                <ContextualHelp
                  text={
                    live?.ready ? CONTEST_HELP.statusReady : CONTEST_HELP.statusIncomplete
                  }
                  label="État du concours"
                />
              </div>
            </div>
          </div>

          <div className="aq-tabs" role="tablist">
            {TABS.filter(
              (item) => item.id !== "questions" || config.questionMode === "WITH_QUESTIONS",
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                className={`aq-tab${tab === item.id ? " is-selected" : ""}`}
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                data-testid={`contest-tab-${item.id}`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {error ? (
            <p className="qe-error" role="alert">
              {error}
            </p>
          ) : null}

          {live?.status === "READY" ? (
            <p className="contest-ready-ok" data-testid="contest-ready-banner">
              Votre concours est prêt
            </p>
          ) : null}
          {live?.rulesValidated ? (
            <p className="contest-ready-ok" data-testid="contest-rules-validated">
              Règlement validé
            </p>
          ) : null}

          <div data-testid="contest-readiness">
            <p className="aq-label">Pour finaliser le concours</p>
            <ul className="contest-checklist">
              {(Array.isArray(live?.readinessItems) ? live.readinessItems : []).map(
                (item) => (
                  <li key={`${item.tab}-${item.field}-${item.message}`}>
                    <button
                      type="button"
                      className={item.ok ? "is-ok" : "is-missing"}
                      onClick={() => {
                        setTab(item.tab || "config");
                        setFocusField(item.field || null);
                      }}
                    >
                      {item.ok ? "Validé" : "À compléter"} — {item.message}
                    </button>
                  </li>
                ),
              )}
            </ul>
            {!live?.id ? (
              <p className="qe-help">
                Enregistrez le brouillon pour voir les éléments validés et ceux qui manquent.
              </p>
            ) : null}
          </div>

          <div className="contest-editor-scroll aq-editor-scroll">
            {tab === "config" ? (
              <div className="contest-grid">
                <div className="aq-field">
                  <label className="aq-label" htmlFor="contest-title">
                    Titre du concours
                  </label>
                  <input
                    id="contest-title"
                    className="aq-input"
                    value={config.title}
                    disabled={locked}
                    onChange={(e) => setConfig({ ...config, title: e.target.value })}
                    data-testid="contest-title"
                  />
                </div>
                <div className="aq-field">
                  <label className="aq-label" htmlFor="contest-description">
                    Description
                  </label>
                  <textarea
                    id="contest-description"
                    className="aq-input"
                    rows={3}
                    value={config.description || ""}
                    disabled={locked}
                    onChange={(e) =>
                      setConfig({ ...config, description: e.target.value })
                    }
                  />
                </div>

                <div>
                  <HelpLabel
                    label="Type de concours"
                    help={
                      withQuestions
                        ? CONTEST_HELP.questionWith
                        : CONTEST_HELP.questionNone
                    }
                  />
                  <div className="contest-mode-grid">
                    {CONTEST_QUESTION_MODES.map((mode) => (
                      <label
                        key={mode.id}
                        className={`contest-mode-card${
                          config.questionMode === mode.id ? " is-selected" : ""
                        }`}
                      >
                        <input
                          type="radio"
                          name="contest-question-mode"
                          checked={config.questionMode === mode.id}
                          disabled={locked}
                          onChange={() =>
                            setConfig({
                              ...config,
                              questionMode: mode.id,
                              selectionMode:
                                mode.id === "NONE" ? "FULL_DRAW" : config.selectionMode,
                            })
                          }
                        />
                        <span className="contest-mode-card-title">
                          <strong>{mode.label}</strong>
                          <ContextualHelp
                            text={CONTEST_HELP[mode.helpKey]}
                            label={mode.label}
                          />
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <HelpLabel
                    label="Sélection des gagnants"
                    help={CONTEST_HELP.selectionFullDraw}
                  />
                  <div className="contest-mode-grid">
                    {CONTEST_SELECTION_MODES.map((mode) => {
                      const disabled =
                        locked ||
                        (config.questionMode === "NONE" && mode.id !== "FULL_DRAW");
                      return (
                        <label
                          key={mode.id}
                          className={`contest-mode-card${
                            config.selectionMode === mode.id ? " is-selected" : ""
                          }`}
                        >
                          <input
                            type="radio"
                            name="contest-selection-mode"
                            checked={config.selectionMode === mode.id}
                            disabled={disabled}
                            onChange={() =>
                              setConfig({ ...config, selectionMode: mode.id })
                            }
                          />
                          <span className="contest-mode-card-title">
                            <strong>{mode.label}</strong>
                            <ContextualHelp
                              text={CONTEST_HELP[mode.helpKey]}
                              label={mode.label}
                            />
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {config.selectionMode === "MIN_SCORE" ? (
                    <div className="aq-field" style={{ marginTop: "0.6rem" }}>
                      <HelpLabel
                        htmlFor="contest-min-score"
                        label="Score minimum"
                        help={CONTEST_HELP.selectionMinScore}
                      />
                      <select
                        id="contest-min-score"
                        className="aq-input"
                        value={config.minScore === "" || config.minScore == null ? "" : String(config.minScore)}
                        disabled={locked}
                        onChange={(e) =>
                          setConfig({ ...config, minScore: e.target.value })
                        }
                      >
                        <option value="">Choisir le seuil</option>
                        {(live?.minScoreChoices?.length
                          ? live.minScoreChoices
                          : contestMinScoreChoices(live?.questions || [])
                        ).map((choice) => (
                          <option key={choice.score} value={choice.score}>
                            {choice.label}
                          </option>
                        ))}
                        {config.minScore &&
                        !(live?.minScoreChoices || contestMinScoreChoices(live?.questions || [])).some(
                          (choice) => String(choice.score) === String(config.minScore),
                        ) ? (
                          <option value={config.minScore}>
                            Seuil enregistré : {config.minScore}
                          </option>
                        ) : null}
                      </select>
                      {!((live?.questions || []).length) ? (
                        <p className="qe-help">
                          Ajoutez d’abord les questions pour choisir un seuil adapté.
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <p className="qe-help">
                  Participation gratuite, sans compte obligatoire.{" "}
                  <ContextualHelp
                    text={CONTEST_HELP.freeParticipation}
                    label="Participation gratuite"
                  />
                </p>

                <div className="contest-mode-grid">
                  <label
                    className={`contest-mode-card${
                      config.participationMode === "SINGLE" ? " is-selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="contest-participation-mode"
                      checked={config.participationMode === "SINGLE"}
                      disabled={locked}
                      onChange={() =>
                        setConfig({
                          ...config,
                          participationMode: "SINGLE",
                          maxParticipations: 1,
                        })
                      }
                    />
                    <span className="contest-mode-card-title">
                      <strong>Participation unique</strong>
                      <ContextualHelp
                        text={CONTEST_HELP.participationSingle}
                        label="Participation unique"
                      />
                    </span>
                  </label>
                  <label
                    className={`contest-mode-card${
                      config.participationMode === "MULTIPLE" ? " is-selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="contest-participation-mode"
                      checked={config.participationMode === "MULTIPLE"}
                      disabled={locked}
                      onChange={() =>
                        setConfig({
                          ...config,
                          participationMode: "MULTIPLE",
                          maxParticipations:
                            Number(config.maxParticipations) > 1
                              ? config.maxParticipations
                              : 2,
                        })
                      }
                    />
                    <span className="contest-mode-card-title">
                      <strong>Participation multiple</strong>
                      <ContextualHelp
                        text={CONTEST_HELP.participationMultiple}
                        label="Participation multiple"
                      />
                    </span>
                  </label>
                </div>
                {config.participationMode === "MULTIPLE" ? (
                  <div className="aq-field">
                    <label className="aq-label" htmlFor="contest-max-participations">
                      Nombre maximum de participations
                    </label>
                    <input
                      id="contest-max-participations"
                      className="aq-input"
                      type="number"
                      min={2}
                      max={50}
                      value={config.maxParticipations}
                      disabled={locked}
                      onChange={(e) =>
                        setConfig({ ...config, maxParticipations: e.target.value })
                      }
                    />
                  </div>
                ) : null}

                <div className="contest-mode-grid">
                  <label
                    className={`contest-mode-card${
                      config.identityMode === "NOMINATIVE" ? " is-selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="contest-identity-mode"
                      checked={config.identityMode === "NOMINATIVE"}
                      disabled={locked}
                      onChange={() =>
                        setConfig({
                          ...config,
                          identityMode: "NOMINATIVE",
                          collectContacts: true,
                        })
                      }
                    />
                    <span className="contest-mode-card-title">
                      <strong>Nominative</strong>
                      <ContextualHelp
                        text={CONTEST_HELP.identityNominative}
                        label="Participation nominative"
                      />
                    </span>
                  </label>
                  <label
                    className={`contest-mode-card${
                      config.identityMode === "ANONYMOUS" ? " is-selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="contest-identity-mode"
                      checked={config.identityMode === "ANONYMOUS"}
                      disabled={locked}
                      onChange={() =>
                        setConfig({ ...config, identityMode: "ANONYMOUS" })
                      }
                    />
                    <span className="contest-mode-card-title">
                      <strong>Anonyme</strong>
                      <ContextualHelp
                        text={CONTEST_HELP.identityAnonymous}
                        label="Participation anonyme"
                      />
                    </span>
                  </label>
                </div>

                <div className="contest-mode-grid">
                  <label
                    className={`contest-mode-card${
                      config.scheduleMode === "MANUAL" ? " is-selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="contest-schedule-mode"
                      checked={config.scheduleMode === "MANUAL"}
                      disabled={locked}
                      onChange={() =>
                        setConfig({ ...config, scheduleMode: "MANUAL" })
                      }
                    />
                    <span className="contest-mode-card-title">
                      <strong>Ouverture manuelle</strong>
                      <ContextualHelp
                        text={CONTEST_HELP.scheduleManual}
                        label="Ouverture manuelle"
                      />
                    </span>
                    <span className="qe-help">{scheduleHint}</span>
                  </label>
                  <label
                    className={`contest-mode-card${
                      config.scheduleMode === "SCHEDULED" ? " is-selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="contest-schedule-mode"
                      checked={config.scheduleMode === "SCHEDULED"}
                      disabled={locked}
                      onChange={() =>
                        setConfig({ ...config, scheduleMode: "SCHEDULED" })
                      }
                    />
                    <span className="contest-mode-card-title">
                      <strong>Ouverture programmée</strong>
                      <ContextualHelp
                        text={CONTEST_HELP.scheduleScheduled}
                        label="Ouverture programmée"
                      />
                    </span>
                  </label>
                </div>
                {config.scheduleMode === "SCHEDULED" ? (
                  <div className="contest-inline-fields">
                    <div className="aq-field">
                      <label className="aq-label" htmlFor="contest-open-at">
                        Ouverture
                      </label>
                      <input
                        id="contest-open-at"
                        className="aq-input"
                        type="datetime-local"
                        value={config.scheduledOpenAt || ""}
                        disabled={locked}
                        onChange={(e) =>
                          setConfig({ ...config, scheduledOpenAt: e.target.value })
                        }
                      />
                    </div>
                    <div className="aq-field">
                      <label className="aq-label" htmlFor="contest-close-at">
                        Clôture
                      </label>
                      <input
                        id="contest-close-at"
                        className="aq-input"
                        type="datetime-local"
                        value={config.scheduledCloseAt || ""}
                        disabled={locked}
                        onChange={(e) =>
                          setConfig({ ...config, scheduledCloseAt: e.target.value })
                        }
                      />
                    </div>
                  </div>
                ) : null}

                <div className="aq-field">
                  <HelpLabel
                    htmlFor="contest-eligibility"
                    label="Conditions d’éligibilité"
                    help={CONTEST_HELP.eligibility}
                  />
                  <textarea
                    id="contest-eligibility"
                    className="aq-input"
                    rows={3}
                    value={config.eligibilityText || ""}
                    disabled={locked}
                    onChange={(e) =>
                      setConfig({ ...config, eligibilityText: e.target.value })
                    }
                  />
                </div>
                <div className="aq-field">
                  <label className="aq-label" htmlFor="contest-min-age">
                    Âge minimum (facultatif)
                  </label>
                  <input
                    id="contest-min-age"
                    className="aq-input"
                    type="number"
                    min={1}
                    max={120}
                    value={config.eligibilityMinAge}
                    disabled={locked}
                    onChange={(e) =>
                      setConfig({ ...config, eligibilityMinAge: e.target.value })
                    }
                  />
                </div>
              </div>
            ) : null}

            {tab === "prizes" ? (
              <div className="contest-grid">
                <HelpLabel label="Lots" help={CONTEST_HELP.prizes} />
                <div className="contest-summary" data-testid="contest-prize-summary">
                  <span className="aq-badge">
                    {summary.prizeLotCount} lot{summary.prizeLotCount > 1 ? "s" : ""}
                  </span>
                  <span className="aq-badge">
                    {summary.prizeCount} exemplaire{summary.prizeCount > 1 ? "s" : ""}
                  </span>
                  <span className="aq-badge">
                    {summary.totalValueComplete
                      ? `Valeur totale ${summary.totalValueEuros.toLocaleString("fr-FR", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })} €`
                      : "Valeur totale : renseignez toutes les valeurs"}
                  </span>
                </div>
                <label className="aq-check">
                  <input
                    type="checkbox"
                    checked={config.onePrizePerWinner !== false}
                    disabled={locked}
                    onChange={(e) =>
                      setConfig({ ...config, onePrizePerWinner: e.target.checked })
                    }
                  />
                  Un seul lot par gagnant
                  <ContextualHelp
                    text={CONTEST_HELP.onePrizePerWinner}
                    label="Un seul lot par gagnant"
                  />
                </label>
                {(config.prizes || []).map((prize, index) => (
                  <div className="contest-prize-card" key={prize.id || `prize-${index}`}>
                    <h4 className="contest-prize-head">Lot n°{index + 1}</h4>
                    <div className="contest-prize-row">
                      <div className="aq-field">
                        <label className="aq-label">Nom du lot</label>
                        <input
                          className="aq-input"
                          value={prize.name}
                          disabled={locked}
                          onChange={(e) => updatePrize(index, { name: e.target.value })}
                          data-testid={`contest-prize-name-${index}`}
                        />
                      </div>
                      <div className="aq-field">
                        <label className="aq-label">Quantité</label>
                        <input
                          className="aq-input"
                          type="number"
                          min={1}
                          value={prize.quantity}
                          disabled={locked}
                          onChange={(e) =>
                            updatePrize(index, { quantity: e.target.value })
                          }
                        />
                      </div>
                      <div className="aq-field">
                        <HelpLabel
                          label="Valeur unitaire (€)"
                          help={CONTEST_HELP.prizeValue}
                        />
                        <input
                          className="aq-input"
                          inputMode="decimal"
                          value={prize.valueEuros}
                          disabled={locked}
                          onChange={(e) =>
                            updatePrize(index, { valueEuros: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="aq-field">
                      <label className="aq-label">Description</label>
                      <textarea
                        className="aq-input"
                        rows={2}
                        value={prize.description}
                        disabled={locked}
                        onChange={(e) =>
                          updatePrize(index, { description: e.target.value })
                        }
                      />
                    </div>
                    <div className="contest-prize-row">
                      <div className="aq-field">
                        <HelpLabel
                          label="Ordre d’attribution"
                          help={CONTEST_HELP.attributionOrder}
                        />
                        <input
                          className="aq-input"
                          type="number"
                          min={0}
                          value={prize.attributionOrder}
                          disabled={locked}
                          onChange={(e) =>
                            updatePrize(index, { attributionOrder: e.target.value })
                          }
                        />
                      </div>
                      <div className="aq-field">
                        <HelpLabel
                          label="Suppléants"
                          help={CONTEST_HELP.substitutes}
                        />
                        <input
                          className="aq-input"
                          type="number"
                          min={0}
                          value={prize.substituteCount}
                          disabled={locked}
                          onChange={(e) =>
                            updatePrize(index, { substituteCount: e.target.value })
                          }
                        />
                      </div>
                      <div className="aq-field">
                        <label className="aq-label">Illustration</label>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/gif,image/webp"
                          disabled={locked || busy}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void uploadPrizeImage(index, file);
                          }}
                        />
                        {prize.imageUrl ? (
                          <img
                            src={resolveApiAssetUrl(prize.imageUrl)}
                            alt=""
                            style={{ maxWidth: 120, borderRadius: 8, marginTop: 6 }}
                          />
                        ) : null}
                      </div>
                    </div>
                    {!locked ? (
                      <button
                        type="button"
                        className="contest-remove-prize"
                        onClick={() =>
                          setConfig({
                            ...config,
                            prizes: config.prizes.filter((_, i) => i !== index),
                          })
                        }
                      >
                        Retirer ce lot
                      </button>
                    ) : null}
                  </div>
                ))}
                {!locked ? (
                  <button
                    type="button"
                    className="contest-add-prize"
                    data-testid="contest-add-prize"
                    onClick={() =>
                      setConfig({
                        ...config,
                        prizes: [
                          ...config.prizes,
                          {
                            ...emptyPrizeDraft(),
                            attributionOrder: nextPrizeAttributionOrder(config.prizes),
                          },
                        ],
                      })
                    }
                  >
                    + Ajouter un lot
                  </button>
                ) : null}
              </div>
            ) : null}

            {tab === "questions" ? (
              <div className="contest-grid">
                {!withQuestions ? (
                  <p className="qe-help">
                    Ce concours est sans question. Passez en « Avec questions »
                    dans l’onglet Concours pour en ajouter.
                  </p>
                ) : (
                  <>
                    {(live?.questions || []).map((question) => (
                      <div className="contest-question-card" key={question.id}>
                        <strong>{question.question}</strong>
                        <span className="qe-help">
                          {question.points} point{question.points > 1 ? "s" : ""}
                        </span>
                        {!locked ? (
                          <div className="aq-card-actions">
                            <button
                              type="button"
                              className="qe-btn qe-btn-secondary"
                              onClick={() =>
                                setQuestionDraft({
                                  id: question.id,
                                  question: question.question,
                                  description: question.description || "",
                                  points: question.points,
                                  options: question.options,
                                })
                              }
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              className="qe-btn qe-btn-secondary"
                              onClick={() =>
                                void call(
                                  `/questions/${encodeURIComponent(question.id)}`,
                                  { method: "DELETE" },
                                )
                              }
                            >
                              Supprimer
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                    {!locked ? (
                      <div className="qe-option-actions">
                        <button
                          type="button"
                          className="qe-add-btn"
                          data-testid="contest-add-question"
                          onClick={() => setQuestionDraft(emptyQuestionDraft())}
                        >
                          Ajouter une question
                        </button>
                      </div>
                    ) : null}
                    {!locked ? (
                      <div className="aq-field">
                        <div className="aq-label-row">
                          <label className="aq-label" htmlFor="contest-bulk-questions">
                            Ajouter des questions en masse
                          </label>
                          <ContextualHelp
                            text={CONTEST_BULK_QUESTIONS_HELP}
                            label="Questions en masse"
                          />
                        </div>
                        <textarea
                          id="contest-bulk-questions"
                          className="aq-input"
                          rows={6}
                          value={bulkQuestionsText}
                          onChange={(e) => setBulkQuestionsText(e.target.value)}
                          data-testid="contest-bulk-questions"
                        />
                        <button
                          type="button"
                          className="qe-add-btn qe-bulk-btn"
                          data-testid="contest-import-questions"
                          onClick={async () => {
                            const savedContest = live?.id
                              ? live
                              : await persistConfig();
                            if (!savedContest?.id) return;
                            const body = await call("/questions/bulk", {
                              method: "POST",
                              body: JSON.stringify({ text: bulkQuestionsText }),
                            });
                            if (body) setBulkQuestionsText("");
                          }}
                        >
                          Importer les questions
                        </button>
                      </div>
                    ) : null}
                    {questionDraft ? (
                      <ContestQuestionEditor
                        draft={questionDraft}
                        disabled={locked || busy}
                        onChange={setQuestionDraft}
                        onCancel={() => setQuestionDraft(null)}
                        onSave={async () => {
                          const savedContest = live?.id
                            ? live
                            : await persistConfig();
                          if (!savedContest?.id) return;
                          const path = questionDraft.id
                            ? `/questions/${encodeURIComponent(questionDraft.id)}`
                            : "/questions";
                          const body = await call(path, {
                            method: questionDraft.id ? "PATCH" : "POST",
                            body: JSON.stringify(questionDraft),
                          });
                          if (body) setQuestionDraft(null);
                        }}
                      />
                    ) : null}
                  </>
                )}
              </div>
            ) : null}

            {tab === "form" ? (
              <div className="contest-grid">
                <HelpLabel label="Formulaire de participation" help={CONTEST_HELP.form} />
                {config.identityMode === "ANONYMOUS" ? (
                  <label className="aq-check">
                    <input
                      type="checkbox"
                      checked={Boolean(config.collectContacts)}
                      disabled={locked}
                      onChange={(e) =>
                        setConfig({ ...config, collectContacts: e.target.checked })
                      }
                    />
                    Collecter des coordonnées
                    <ContextualHelp
                      text={CONTEST_HELP.collectContacts}
                      label="Collecte des coordonnées"
                    />
                  </label>
                ) : (
                  <p className="qe-help">
                    Participation nominative : les coordonnées sont collectées.
                  </p>
                )}
                {config.identityMode === "NOMINATIVE" || config.collectContacts ? (
                  <FormBuilderPanel
                    pollKind="CONTEST_ENTRY"
                    formTemplateKey={config.formTemplateKey}
                    formDefinition={config.formDefinition}
                    disabled={locked}
                    helpText="Modèle prêt à l’emploi, puis personnalisez les champs du formulaire de participation."
                    onChange={(next) =>
                      setConfig({
                        ...config,
                        formTemplateKey: next.formTemplateKey,
                        formDefinition: next.formDefinition,
                      })
                    }
                  />
                ) : (
                  <p className="qe-help">Aucun formulaire ne sera demandé.</p>
                )}
                <p className="qe-help">
                  Consentement commercial distinct, facultatif, décoché par défaut.{" "}
                  <ContextualHelp
                    text={CONTEST_HELP.marketingConsent}
                    label="Consentement commercial"
                  />
                </p>
              </div>
            ) : null}

            {tab === "rules" ? (
              <div className="contest-grid">
                <p className="contest-disclaimer" data-testid="contest-rules-disclaimer">
                  {CONTEST_RULES_DISCLAIMER}
                </p>
                <div className="contest-mode-grid">
                  <label
                    className={`contest-mode-card${
                      config.rulesSource === "GENERATED" ? " is-selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="contest-rules-source"
                      checked={config.rulesSource === "GENERATED"}
                      disabled={locked}
                      onChange={() =>
                        setConfig({ ...config, rulesSource: "GENERATED" })
                      }
                    />
                    <span className="contest-mode-card-title">
                      <strong>Modèle généré</strong>
                      <ContextualHelp
                        text={CONTEST_HELP.rulesGenerated}
                        label="Modèle généré"
                      />
                    </span>
                  </label>
                  <label
                    className={`contest-mode-card${
                      config.rulesSource === "CUSTOM" ? " is-selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="contest-rules-source"
                      checked={config.rulesSource === "CUSTOM"}
                      disabled={locked}
                      onChange={() => setConfig({ ...config, rulesSource: "CUSTOM" })}
                    />
                    <span className="contest-mode-card-title">
                      <strong>Mon propre règlement</strong>
                      <ContextualHelp
                        text={CONTEST_HELP.rulesCustom}
                        label="Règlement personnalisé"
                      />
                    </span>
                  </label>
                </div>
                {!locked ? (
                  <button
                    type="button"
                    className="qe-btn qe-btn-secondary"
                    data-testid="contest-generate-rules"
                    onClick={async () => {
                      const currentText = String(config.rulesText || "").trim();
                      if (
                        config.rulesSource === "CUSTOM" &&
                        currentText &&
                        !window.confirm(
                          "Régénérer le règlement remplacera le texte personnalisé. Continuer ?",
                        )
                      ) {
                        return;
                      }
                      const savedContest = await persistConfig();
                      if (!savedContest?.id) return;
                      await call("/rules/generate", { method: "POST" });
                    }}
                  >
                    {String(config.rulesText || "").trim()
                      ? "Régénérer le règlement"
                      : "Générer le règlement"}
                  </button>
                ) : null}
                <textarea
                  className="aq-input"
                  rows={14}
                  value={config.rulesText || ""}
                  disabled={locked}
                  onChange={(e) =>
                    setConfig({ ...config, rulesText: e.target.value })
                  }
                  data-testid="contest-rules-text"
                />
                <div className="aq-field">
                  <HelpLabel
                    htmlFor="contest-retention"
                    label="Durée de conservation (jours après clôture)"
                    help={CONTEST_HELP.retention}
                  />
                  <input
                    id="contest-retention"
                    className="aq-input"
                    type="number"
                    min={1}
                    value={config.retentionDays}
                    disabled={locked}
                    onChange={(e) =>
                      setConfig({ ...config, retentionDays: e.target.value })
                    }
                  />
                </div>
                <p className="qe-help">
                  L’acceptation du règlement sera obligatoire.{" "}
                  <ContextualHelp
                    text={CONTEST_HELP.rulesAcceptance}
                    label="Acceptation du règlement"
                  />
                </p>
                {!locked ? (
                  <div className="aq-card-actions">
                    <button
                      type="button"
                      className="qe-btn qe-btn-primary"
                      data-testid="contest-validate-rules"
                      disabled={Boolean(live?.rulesValidated) && !dirty}
                      onClick={async () => {
                        const savedContest = await persistConfig();
                        if (!savedContest?.id) return;
                        const body = await call("/rules/validate", {
                          method: "POST",
                          body: JSON.stringify({ rulesText: config.rulesText }),
                        });
                        if (body) onNotice?.("Règlement validé");
                      }}
                    >
                      {live?.rulesValidated && !dirty
                        ? "Règlement validé"
                        : "Valider le règlement"}
                    </button>
                    <button
                      type="button"
                      className="qe-btn qe-btn-secondary"
                      data-testid="contest-mark-ready"
                      disabled={live?.status === "READY" && !dirty}
                      onClick={async () => {
                        const savedContest = await persistConfig();
                        if (!savedContest?.id) return;
                        const body = await call("/ready", { method: "POST" });
                        if (body) onNotice?.("Votre concours est prêt");
                      }}
                    >
                      {live?.status === "READY" ? "Concours prêt" : "Passer au statut Prêt"}
                    </button>
                  </div>
                ) : null}
                {live?.organizerComplete === false ? (
                  <p className="qe-help">
                    Complétez l’identité et les coordonnées de l’organisateur dans le profil organisateur pour les reprendre dans le règlement.
                  </p>
                ) : null}
                {!live?.rulesValidated ? (
                  <p className="qe-help">
                    Validez le règlement avant de passer le concours au statut Prêt.{" "}
                    <ContextualHelp
                      text={CONTEST_HELP.rulesValidate}
                      label="Validation du règlement"
                    />
                  </p>
                ) : null}
              </div>
            ) : null}

            {tab === "preview" ? (
              <div className="contest-preview-phone" data-testid="contest-preview">
                <p className="aq-editor-kicker">Aperçu organisateur</p>
                <h3 className="aq-editor-title">{config.title || "Concours"}</h3>
                {config.description ? <p>{config.description}</p> : null}
                <div className="contest-preview-card">
                  <strong>Lots</strong>
                  {(config.prizes || []).length ? (
                    config.prizes.map((prize, index) => (
                      <p key={prize.id || index}>
                        {prize.name || "Lot"} × {prize.quantity}
                      </p>
                    ))
                  ) : (
                    <p className="qe-help">Aucun lot pour le moment.</p>
                  )}
                </div>
                {withQuestions ? (
                  <div className="contest-preview-card">
                    <strong>Questions</strong>
                    {(live?.questions || []).map((question) => (
                      <p key={question.id}>{question.question}</p>
                    ))}
                  </div>
                ) : (
                  <p className="qe-help">Concours sans question.</p>
                )}
                <div className="contest-preview-card">
                  <strong>Règlement</strong>
                  <pre
                    style={{
                      whiteSpace: "pre-wrap",
                      font: "inherit",
                      margin: 0,
                      fontSize: "0.82rem",
                    }}
                  >
                    {config.rulesText || "Règlement non rédigé."}
                  </pre>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </QuestionEditorDialog>
      <QuestionEditorCloseConfirm
        open={confirmClose}
        onContinue={() => setConfirmClose(false)}
        onDiscard={() => {
          setConfirmClose(false);
          onClose();
        }}
      />
    </>
  );
}
