"use client";

import { useRef, useState } from "react";
import { QuestionEditorCloseConfirm } from "./QuestionEditorCloseConfirm";
import { QuestionEditorDialog } from "./QuestionEditorDialog";
import { QuestionEditorFields } from "./QuestionEditorFields";
import { POLL_OPTIONS_MAX } from "@/lib/pollOptionsForm";
import {
  isQuestionEditorDraftDirty,
  snapshotQuestionEditorDraft,
} from "@/lib/questionEditorCloseGuard";

/**
 * Modification / consultation d’une question depuis la régie.
 */
export function RegieEditQuestionModal({
  open,
  busy,
  eventLocked,
  draft,
  guard,
  error,
  quizExtra,
  historicalOptionCount,
  canEditTrigger,
  usedFieldIds,
  usedOptionIdsByField,
  onClose,
  onSave,
  onQuestionChange,
  onDescriptionChange,
  onTypeChange,
  onOptionsChange,
  onOptionBindingsChange,
  onOptionRemove,
  onLeadTriggerOrderChange,
  onQuizCorrectOrderChange,
  onContestPrizeChange,
  onContestWinnerCountChange,
  onFormChange,
  onRatingChange,
  saveLabel = "Enregistrer",
  notice = null,
  saveBlocked = false,
  noticeActionLabel = null,
  onNoticeAction,
}) {
  const baselineRef = useRef(/** @type {ReturnType<typeof snapshotQuestionEditorDraft> | null} */ (null));
  const [confirmClose, setConfirmClose] = useState(false);
  if (!open) {
    baselineRef.current = null;
    return null;
  }
  if (!baselineRef.current) {
    baselineRef.current = snapshotQuestionEditorDraft(draft);
  }
  const dirty = isQuestionEditorDraftDirty(baselineRef.current, draft);
  const requestClose = () => {
    if (busy) return;
    if (confirmClose) {
      setConfirmClose(false);
      return;
    }
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onClose();
  };
  const maxOptions = Math.max(
    POLL_OPTIONS_MAX,
    Number(historicalOptionCount) || 0,
  );
  const title = eventLocked ? "Consulter la question" : "Modifier la question";

  return (
    <>
    <QuestionEditorDialog
      open={open}
      title={title}
      onClose={requestClose}
      busy={busy}
      footer={
        <div className="qe-actions">
          <button
            type="button"
            className="qe-btn qe-btn-secondary"
            disabled={busy}
            onClick={requestClose}
          >
            {eventLocked ? "Fermer" : "Annuler"}
          </button>
          {guard?.canEditSoftFields ? (
            <button
              type="button"
              className="qe-btn qe-btn-primary"
              disabled={busy || saveBlocked}
              onClick={() => void onSave()}
            >
              {busy ? "Enregistrement…" : saveLabel}
            </button>
          ) : null}
        </div>
      }
    >
      <QuestionEditorFields
        idPrefix="regie-edit"
        typeName="regie-edit-poll-type"
        draft={draft}
        onQuestionChange={onQuestionChange}
        onDescriptionChange={onDescriptionChange}
        onTypeChange={onTypeChange}
        onOptionsChange={onOptionsChange}
        onOptionBindingsChange={onOptionBindingsChange}
        onOptionRemove={onOptionRemove}
        onLeadTriggerOrderChange={onLeadTriggerOrderChange}
        onQuizCorrectOrderChange={onQuizCorrectOrderChange}
        onContestPrizeChange={onContestPrizeChange}
        onContestWinnerCountChange={onContestWinnerCountChange}
        onFormChange={onFormChange}
        onRatingChange={onRatingChange}
        disabled={busy || !guard?.canEditSoftFields}
        typeLocked={!guard?.canChangeType}
        typeLockedReason={guard?.typeChangeBlockedReason || guard?.lockedReason}
        canEditDescription={Boolean(guard?.canEditDescription)}
        descriptionBlockedReason={guard?.descriptionBlockedReason}
        canEditOptions={Boolean(guard?.canEditOptions)}
        canEditTrigger={Boolean(canEditTrigger)}
        canEditQuizCorrect={Boolean(guard?.canEditQuizCorrect)}
        formDisabled={!guard?.canEditSoftFields}
        optionsBlockedReason={guard?.optionsBlockedReason}
        maxOptions={maxOptions}
        showPreview
        previewCollapsible
        quizExtra={quizExtra}
        usedFieldIds={usedFieldIds}
        usedOptionIdsByField={usedOptionIdsByField}
        formTestId="regie-edit-form-builder"
        notices={
          <>
            {guard?.lockedReason ? (
              <p className="qe-error" role="status">
                {guard.lockedReason}
              </p>
            ) : null}
            {guard?.softWarning ? (
              <p className="qe-warn" role="status">
                {guard.softWarning}
              </p>
            ) : null}
            {notice ? (
              <p className="qe-warn" role="status" data-testid="landing-question-edit-notice">
                {notice}
              </p>
            ) : null}
            {notice && noticeActionLabel ? (
              <button
                type="button"
                className="qe-btn qe-btn-secondary"
                data-testid="landing-question-edit-notice-ack"
                onClick={() => onNoticeAction?.()}
              >
                {noticeActionLabel}
              </button>
            ) : null}
            {error ? (
              <p className="qe-error" role="alert">
                {error}
              </p>
            ) : null}
          </>
        }
      />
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
