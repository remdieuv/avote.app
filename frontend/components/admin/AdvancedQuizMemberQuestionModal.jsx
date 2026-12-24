"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ContextualHelp } from "@/components/help/ContextualHelp";
import { QuestionEditorFields } from "@/components/question-editor/QuestionEditorFields";
import { ADVANCED_QUIZ_HELP } from "@/lib/advancedQuizHelp";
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
 * Éditeur GQ mutualisé d’une question membre, intégré au parcours du quiz.
 */
export const AdvancedQuizMemberQuestionModal = forwardRef(
  function AdvancedQuizMemberQuestionModal(
    {
      open,
      busy = false,
      locked = false,
      playMode = "KNOWLEDGE",
      defaultPoints = 100,
      initialQuestion = null,
      error = null,
      onClose,
      onSaved,
      onSave,
      onDirtyChange,
    },
    ref,
  ) {
    const [draft, setDraft] = useState(emptyMemberDraft);
    const [baseline, setBaseline] = useState(null);
    const [localError, setLocalError] = useState(null);
    const submitLock = useRef(false);
    const timerVisible = String(playMode || "").toUpperCase() !== "KNOWLEDGE";

    useEffect(() => {
      if (!open) {
        setBaseline(null);
        onDirtyChange?.(false);
        return;
      }
      const next = initialQuestion
        ? memberQuestionToDraft(initialQuestion)
        : emptyMemberDraft();
      setDraft(next);
      setBaseline(snapshotMemberDraft(next));
      setLocalError(null);
      submitLock.current = false;
    }, [open, initialQuestion, onDirtyChange]);

    const dirty = baseline != null && baseline !== snapshotMemberDraft(draft);

    useEffect(() => {
      onDirtyChange?.(Boolean(open && dirty));
    }, [dirty, onDirtyChange, open]);

    const patch = useCallback((partial) => {
      setDraft((prev) => ({ ...prev, ...partial }));
    }, []);

    const submit = useCallback(async () => {
      if (locked || busy || submitLock.current) return false;
      const prepared = prepareAdvancedQuizMemberPayload(draft);
      if (!prepared.ok) {
        setLocalError(prepared.error);
        return false;
      }
      submitLock.current = true;
      setLocalError(null);
      try {
        const saved = await onSave?.(prepared.payload);
        if (saved) {
          onDirtyChange?.(false);
          if (typeof onSaved === "function") onSaved();
          else onClose();
          return true;
        }
        return false;
      } finally {
        submitLock.current = false;
      }
    }, [busy, draft, locked, onClose, onDirtyChange, onSave, onSaved]);

    useImperativeHandle(ref, () => ({ submit }), [submit]);

    if (!open) return null;

    return (
      <div className="aq-member-editor" data-testid="advanced-quiz-member-editor">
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
          previewLabel="Aperçu organisateur — avec correction"
          descriptionHelp={
            <ContextualHelp
              text={ADVANCED_QUIZ_HELP.description}
              label="Description facultative"
            />
          }
          quizCorrectHelp={
            <ContextualHelp
              text={ADVANCED_QUIZ_HELP.correctAnswer}
              label="Bonne réponse"
            />
          }
          bulkOptionsHelp={
            <ContextualHelp
              text={ADVANCED_QUIZ_HELP.bulkOptions}
              label="Ajouter en masse"
            />
          }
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
              <div className="qe-label-row">
                <label className="qe-label" htmlFor="advanced-quiz-member-explanation">
                  Explication après correction
                </label>
                <ContextualHelp
                  text={ADVANCED_QUIZ_HELP.explanation}
                  label="Explication après correction"
                />
              </div>
              <textarea
                id="advanced-quiz-member-explanation"
                className="qe-textarea"
                value={draft.explanation}
                disabled={busy || locked}
                onChange={(event) => patch({ explanation: event.target.value })}
              />
              <p className="qe-help">Facultative. Affichée selon la politique de correction.</p>
              <div className="qe-label-row">
                <label className="qe-label" htmlFor="advanced-quiz-member-points">
                  Points de la question
                </label>
                <ContextualHelp
                  text={ADVANCED_QUIZ_HELP.questionPoints}
                  label="Points de la question"
                />
              </div>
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
                  <div className="qe-label-row">
                    <label className="qe-label" htmlFor="advanced-quiz-member-timer">
                      Chronomètre de la question (secondes)
                    </label>
                    <ContextualHelp
                      text={ADVANCED_QUIZ_HELP.questionTimer}
                      label="Chronomètre de la question"
                    />
                  </div>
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
      </div>
    );
  },
);
