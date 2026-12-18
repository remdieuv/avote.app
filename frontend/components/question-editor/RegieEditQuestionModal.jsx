"use client";

import { QuestionEditorDialog } from "./QuestionEditorDialog";
import { QuestionEditorFields } from "./QuestionEditorFields";
import { POLL_OPTIONS_MAX } from "@/lib/pollOptionsForm";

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
  onOptionRemove,
  onLeadTriggerOrderChange,
  onQuizCorrectOrderChange,
  onContestPrizeChange,
  onContestWinnerCountChange,
  onFormChange,
}) {
  if (!open) return null;
  const maxOptions = Math.max(
    POLL_OPTIONS_MAX,
    Number(historicalOptionCount) || 0,
  );
  const title = eventLocked ? "Consulter la question" : "Modifier la question";

  return (
    <QuestionEditorDialog
      open={open}
      title={title}
      onClose={onClose}
      busy={busy}
      footer={
        <div className="qe-actions">
          <button
            type="button"
            className="qe-btn qe-btn-secondary"
            disabled={busy}
            onClick={onClose}
          >
            {eventLocked ? "Fermer" : "Annuler"}
          </button>
          {guard?.canEditSoftFields ? (
            <button
              type="button"
              className="qe-btn qe-btn-primary"
              disabled={busy}
              onClick={() => void onSave()}
            >
              {busy ? "Enregistrement…" : "Enregistrer"}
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
        onOptionRemove={onOptionRemove}
        onLeadTriggerOrderChange={onLeadTriggerOrderChange}
        onQuizCorrectOrderChange={onQuizCorrectOrderChange}
        onContestPrizeChange={onContestPrizeChange}
        onContestWinnerCountChange={onContestWinnerCountChange}
        onFormChange={onFormChange}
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
            {error ? (
              <p className="qe-error" role="alert">
                {error}
              </p>
            ) : null}
          </>
        }
      />
    </QuestionEditorDialog>
  );
}
