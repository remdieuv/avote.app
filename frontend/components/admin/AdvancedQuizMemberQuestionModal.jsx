"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QuestionEditorCloseConfirm } from "@/components/question-editor/QuestionEditorCloseConfirm";
import { QuestionEditorDialog } from "@/components/question-editor/QuestionEditorDialog";
import { QuestionEditorFields } from "@/components/question-editor/QuestionEditorFields";
import { prepareAdvancedQuizMemberPayload } from "@/lib/advancedQuiz";
import { snapshotQuestionEditorDraft } from "@/lib/questionEditorCloseGuard";
import "@/components/question-editor/question-editor.css";

const emptyMemberDraft = () => ({
  question: "",
  description: "",
  explanation: "",
  type: "QUIZ",
  options: ["", ""],
  quizCorrectOrder: 0,
  correctOrders: [0],
  points: "",
  timerSec: "",
  leadTriggerOrder: 0,
  contestPrize: "",
  contestWinnerCount: 1,
  formTemplateKey: null,
  formDefinition: null,
});

function snapshotMemberDraft(draft) {
  return JSON.stringify({
    ...snapshotQuestionEditorDraft(draft),
    explanation: String(draft?.explanation ?? ""),
    points: String(draft?.points ?? ""),
    timerSec: String(draft?.timerSec ?? ""),
    correctOrders: Array.isArray(draft?.correctOrders)
      ? draft.correctOrders.map((order) => Number(order) || 0)
      : [],
  });
}

export function memberQuestionToDraft(question) {
  const options = (question?.options || []).map((option) =>
    option && typeof option === "object" ? String(option.label ?? "") : String(option ?? ""),
  );
  const correctOrders = (question?.options || [])
    .map((option, index) => (option?.isCorrect ? index : -1))
    .filter((index) => index >= 0);
  return {
    ...emptyMemberDraft(),
    question: question?.question || "",
    description: question?.description || "",
    explanation: question?.explanation || "",
    options: options.length ? options : ["", ""],
    quizCorrectOrder: correctOrders[0] ?? 0,
    correctOrders: correctOrders.length ? correctOrders : [0],
    points: question?.points ?? "",
    timerSec: question?.timerSec ?? "",
  };
}

/**
 * Éditeur GQ mutualisé pour une question membre du Quiz avancé.
 */
export function AdvancedQuizMemberQuestionModal({
  open,
  busy = false,
  locked = false,
  playMode = "KNOWLEDGE",
  defaultPoints = 100,
  initialQuestion = null,
  error = null,
  onClose,
  onSave,
}) {
  const [draft, setDraft] = useState(emptyMemberDraft);
  const [baseline, setBaseline] = useState(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [localError, setLocalError] = useState(null);
  const submitLock = useRef(false);
  const editing = Boolean(initialQuestion?.id);
  const timerVisible = String(playMode || "").toUpperCase() !== "KNOWLEDGE";

  useEffect(() => {
    if (!open) {
      setBaseline(null);
      setConfirmClose(false);
      return;
    }
    const next = initialQuestion
      ? memberQuestionToDraft(initialQuestion)
      : emptyMemberDraft();
    setDraft(next);
    setBaseline(snapshotMemberDraft(next));
    setConfirmClose(false);
    setLocalError(null);
    submitLock.current = false;
  }, [open, initialQuestion]);

  const dirty = baseline != null && baseline !== snapshotMemberDraft(draft);

  const requestClose = useCallback(() => {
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
  }, [busy, confirmClose, dirty, onClose]);

  const patch = useCallback((partial) => {
    setDraft((prev) => ({ ...prev, ...partial }));
  }, []);

  async function submit() {
    if (locked || submitLock.current) return;
    const prepared = prepareAdvancedQuizMemberPayload(draft);
    if (!prepared.ok) {
      setLocalError(prepared.error);
      return;
    }
    submitLock.current = true;
    setLocalError(null);
    try {
      const saved = await onSave?.(prepared.payload);
      if (saved) onClose();
    } finally {
      submitLock.current = false;
    }
  }

  return (
    <>
      <QuestionEditorDialog
        open={open}
        title={editing ? "Modifier la question" : "Ajouter une question"}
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
              Annuler
            </button>
            {locked ? null : (
              <button
                type="button"
                className="qe-btn qe-btn-primary"
                disabled={busy}
                onClick={() => void submit()}
                data-testid="advanced-quiz-member-save"
              >
                {busy ? "Enregistrement…" : editing ? "Enregistrer" : "Ajouter la question"}
              </button>
            )}
          </div>
        }
      >
        <QuestionEditorFields
          idPrefix="advanced-quiz-member"
          typeName="advanced-quiz-member-type"
          draft={draft}
          onQuestionChange={(question) => patch({ question })}
          onDescriptionChange={(description) => patch({ description })}
          onTypeChange={() => {}}
          onOptionsChange={(options) => patch({ options })}
          onOptionBindingsChange={(next) => patch({ options: next.options })}
          onLeadTriggerOrderChange={() => {}}
          onQuizCorrectOrderChange={() => {}}
          onContestPrizeChange={() => {}}
          onContestWinnerCountChange={() => {}}
          onFormChange={() => {}}
          disabled={busy || locked}
          hideTypeSelector
          quizMultiCorrect
          quizCorrectOrders={draft.correctOrders}
          onQuizCorrectOrdersChange={(correctOrders) =>
            patch({
              correctOrders,
              quizCorrectOrder: correctOrders[0] ?? 0,
            })
          }
          showPreview
          previewCollapsible
          notices={
            localError || error ? (
              <p className="qe-error" role="alert">
                {localError || error}
              </p>
            ) : (
              <p className="qe-help">
                Question de quiz avancé. Plusieurs bonnes réponses sont possibles.
              </p>
            )
          }
          quizExtra={
            <div className="qe-params">
              <label className="qe-label" htmlFor="advanced-quiz-member-explanation">
                Explication après correction
              </label>
              <textarea
                id="advanced-quiz-member-explanation"
                className="qe-textarea"
                value={draft.explanation}
                disabled={busy || locked}
                onChange={(event) => patch({ explanation: event.target.value })}
              />
              <p className="qe-help">Facultative. Affichée selon la politique de correction.</p>
              <label className="qe-label" htmlFor="advanced-quiz-member-points">
                Points de la question
              </label>
              <input
                id="advanced-quiz-member-points"
                className="qe-input"
                type="number"
                min={1}
                value={draft.points}
                disabled={busy || locked}
                placeholder={String(defaultPoints || 100)}
                onChange={(event) => patch({ points: event.target.value })}
              />
              <p className="qe-help">
                Laissez vide pour reprendre les points par défaut du quiz ({defaultPoints || 100}).
              </p>
              {timerVisible ? (
                <>
                  <label className="qe-label" htmlFor="advanced-quiz-member-timer">
                    Chronomètre de la question (secondes)
                  </label>
                  <input
                    id="advanced-quiz-member-timer"
                    className="qe-input"
                    type="number"
                    min={5}
                    max={600}
                    value={draft.timerSec}
                    disabled={busy || locked}
                    onChange={(event) => patch({ timerSec: event.target.value })}
                  />
                  <p className="qe-help">
                    Facultatif. Laissez vide pour reprendre le chronomètre du quiz.
                  </p>
                </>
              ) : null}
            </div>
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
