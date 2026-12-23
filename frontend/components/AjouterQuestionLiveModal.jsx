"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QuestionEditorCloseConfirm } from "@/components/question-editor/QuestionEditorCloseConfirm";
import { QuestionEditorDialog } from "@/components/question-editor/QuestionEditorDialog";
import { QuestionEditorFields } from "@/components/question-editor/QuestionEditorFields";
import { adminFetch } from "@/lib/config";
import { isSelfServiceCatalogType, normalizeConsultationModeUi } from "@/lib/consultationMode";
import {
  CONTEST_WINNER_COUNT_DEFAULT,
  applyQuestionType,
  buildContestQuestion,
  createBlankQuestion,
  isContestEntryQuestion,
  normalizeContestWinnerCount,
} from "@/lib/createEventForm";
import { buildQuestionWritePayload } from "@/lib/questionEditor";
import { lotATypeChangeWarning } from "@/lib/questionTypeTransition";
import {
  isQuestionEditorDraftDirty,
  snapshotQuestionEditorDraft,
} from "@/lib/questionEditorCloseGuard";

/**
 * @param {{
 *   open: boolean;
 *   onClose: () => void;
 *   apiBase: string;
 *   eventId: string | null;
 *   consultationMode?: unknown;
 *   onSuccess: (payload: { pollId: string }) => void | Promise<void>;
 *   title?: string;
 *   submitLabel?: string;
 *   allowLaunchNow?: boolean;
 *   initialDraft?: Record<string, unknown> | null;
 *   idPrefix?: string;
 * }} props
 */
export function AjouterQuestionLiveModal({
  open,
  onClose,
  apiBase,
  eventId,
  consultationMode,
  onSuccess,
  title = "Nouvelle question",
  submitLabel = "Ajouter à la file",
  allowLaunchNow = true,
  initialDraft = null,
  idPrefix = "live-add",
}) {
  const [draft, setDraft] = useState(() => createBlankQuestion("live-add"));
  const [baseline, setBaseline] = useState(/** @type {ReturnType<typeof snapshotQuestionEditorDraft> | null} */ (null));
  const [confirmClose, setConfirmClose] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [erreur, setErreur] = useState(/** @type {string | null} */ (null));
  const submitLock = useRef(false);
  const selfService =
    normalizeConsultationModeUi(consultationMode) === "self_service";
  const canLaunchNow =
    !selfService || isSelfServiceCatalogType(draft.type);

  useEffect(() => {
    if (!open) {
      setBaseline(null);
      setConfirmClose(false);
      return;
    }
    const blank = initialDraft
      ? { ...createBlankQuestion(idPrefix), ...initialDraft }
      : createBlankQuestion(idPrefix);
    setDraft(blank);
    setBaseline(snapshotQuestionEditorDraft(blank));
    setConfirmClose(false);
    setErreur(null);
    setSubmitting(false);
    submitLock.current = false;
  }, [open, eventId, initialDraft, idPrefix]);

  const dirty = isQuestionEditorDraftDirty(baseline, draft);

  const requestClose = useCallback(() => {
    if (submitting) return;
    if (confirmClose) {
      setConfirmClose(false);
      return;
    }
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onClose();
  }, [submitting, confirmClose, dirty, onClose]);

  const patch = useCallback((partial) => {
    setDraft((prev) => ({ ...prev, ...partial }));
  }, []);

  const onQuestionChange = useCallback((value) => {
    setDraft((prev) => {
      if (!isContestEntryQuestion(prev.type)) {
        return { ...prev, question: value };
      }
      return {
        ...prev,
        question: value,
        contestQuestionCustomized:
          value.trim() !== buildContestQuestion(prev.contestPrize),
      };
    });
  }, []);

  const onContestPrizeChange = useCallback((value) => {
    setDraft((prev) => {
      if (!isContestEntryQuestion(prev.type)) {
        return { ...prev, contestPrize: value };
      }
      const prevAuto = buildContestQuestion(prev.contestPrize);
      const nextAuto = buildContestQuestion(value);
      const questionTrim = String(prev.question || "").trim();
      const shouldAutoSync =
        !prev.contestQuestionCustomized ||
        !questionTrim ||
        questionTrim === prevAuto;
      return {
        ...prev,
        contestPrize: value,
        question: shouldAutoSync ? nextAuto : prev.question,
      };
    });
  }, []);

  const onTypeChange = useCallback((type) => {
    setDraft((prev) => {
      const warning = lotATypeChangeWarning(prev, type);
      if (warning && !window.confirm(warning)) return prev;
      return applyQuestionType(prev, type);
    });
  }, []);

  const onOptionRemove = useCallback((index) => {
    setDraft((prev) => {
      if (prev.type === "CONTEST_ENTRY" || prev.options.length <= 2) return prev;
      const options = prev.options.filter((_, i) => i !== index);
      const shift = (order) => {
        const n = Number(order) || 0;
        if (n === index) return 0;
        if (n > index) return n - 1;
        return Math.min(n, Math.max(0, options.length - 1));
      };
      return {
        ...prev,
        options,
        quizCorrectOrder: shift(prev.quizCorrectOrder),
        leadTriggerOrder: shift(prev.leadTriggerOrder),
      };
    });
  }, []);

  const soumettre = useCallback(
    async (launchNow) => {
      if (!eventId || submitLock.current) return;
      const built = buildQuestionWritePayload(draft);
      if (!built.ok || !built.payload) {
        setErreur(built.error || "Question invalide.");
        return;
      }
      if (
        launchNow &&
        allowLaunchNow &&
        selfService &&
        !isSelfServiceCatalogType(draft.type)
      ) {
        setErreur(
          "Ce type de question n’est pas disponible en libre-service.",
        );
        return;
      }
      submitLock.current = true;
      setSubmitting(true);
      setErreur(null);
      try {
        const res = await adminFetch(
          `${apiBase}/events/${encodeURIComponent(eventId)}/polls/live`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...built.payload,
              launchNow: allowLaunchNow ? Boolean(launchNow) : false,
            }),
          },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body.error || `Erreur ${res.status}`);
        }
        const pollId = body.pollId;
        if (typeof pollId !== "string" || !pollId) {
          throw new Error("Réponse API inattendue.");
        }
        await onSuccess({ pollId });
        onClose();
      } catch (e) {
        setErreur(e?.message || "Échec de l’ajout.");
      } finally {
        submitLock.current = false;
        setSubmitting(false);
      }
    },
    [eventId, apiBase, draft, onSuccess, onClose, selfService, allowLaunchNow],
  );

  return (
    <>
    <QuestionEditorDialog
      open={open}
      title={title}
      onClose={requestClose}
      busy={submitting}
      footer={
        <div className="qe-actions">
          <button
            type="button"
            className="qe-btn qe-btn-ghost"
            disabled={submitting}
            onClick={requestClose}
          >
            Annuler
          </button>
          <button
            type="button"
            className={allowLaunchNow ? "qe-btn qe-btn-secondary" : "qe-btn qe-btn-primary"}
            disabled={submitting}
            onClick={() => void soumettre(false)}
          >
            {submitting ? "Ajout…" : submitLabel}
          </button>
          {allowLaunchNow && canLaunchNow ? (
            <button
              type="button"
              className="qe-btn qe-btn-primary"
              disabled={submitting}
              onClick={() => void soumettre(true)}
            >
              {submitting ? "Ajout…" : "Ajouter et lancer"}
            </button>
          ) : null}
        </div>
      }
    >
      <QuestionEditorFields
        idPrefix={idPrefix}
        typeName={idPrefix === "live-add" ? "pollTypeAjout" : `${idPrefix}-poll-type`}
        draft={{
          question: draft.question,
          description: typeof draft.description === "string" ? draft.description : "",
          type: draft.type,
          options: draft.options,
          leadTriggerOrder: draft.leadTriggerOrder,
          quizCorrectOrder: draft.quizCorrectOrder,
          contestPrize: draft.contestPrize || "",
          contestWinnerCount: draft.contestWinnerCount ?? CONTEST_WINNER_COUNT_DEFAULT,
          formTemplateKey: draft.formTemplateKey,
          formDefinition: draft.formDefinition,
          ratingScale: draft.ratingScale || "1_5",
          ratingMinLabel: draft.ratingMinLabel || "",
          ratingMaxLabel: draft.ratingMaxLabel || "",
          rankingShuffle: draft.rankingShuffle !== false,
          openTextPublic: draft.openTextPublic === true,
        }}
        onRatingChange={(next) => patch(next)}
        onQuestionChange={onQuestionChange}
        onDescriptionChange={(description) => patch({ description })}
        onTypeChange={onTypeChange}
        onOptionsChange={(options) => {
          if (draft.type === "CONTEST_ENTRY") return;
          patch({ options });
        }}
        onOptionBindingsChange={(next) => {
          if (draft.type === "CONTEST_ENTRY") return;
          patch({
            options: next.options,
            quizCorrectOrder: next.quizCorrectOrder,
            leadTriggerOrder: next.leadTriggerOrder,
          });
        }}
        onOptionRemove={onOptionRemove}
        onLeadTriggerOrderChange={(leadTriggerOrder) => patch({ leadTriggerOrder })}
        onQuizCorrectOrderChange={(quizCorrectOrder) => patch({ quizCorrectOrder })}
        onContestPrizeChange={onContestPrizeChange}
        onContestWinnerCountChange={(value) =>
          patch({ contestWinnerCount: normalizeContestWinnerCount(value) })
        }
        onFormChange={(next) =>
          patch({
            formTemplateKey: next.formTemplateKey,
            formDefinition: next.formDefinition,
          })
        }
        disabled={submitting}
        showPreview
        previewCollapsible
        formTestId={
          idPrefix === "live-add"
            ? "regie-add-form-builder"
            : `${idPrefix}-form-builder`
        }
        notices={
          erreur ? (
            <p className="qe-error" role="alert">
              {erreur}
            </p>
          ) : null
        }
      />
    </QuestionEditorDialog>
    <QuestionEditorCloseConfirm
      open={open && confirmClose}
      onContinue={() => setConfirmClose(false)}
      onDiscard={() => {
        setConfirmClose(false);
        onClose();
      }}
    />
    </>
  );
}
