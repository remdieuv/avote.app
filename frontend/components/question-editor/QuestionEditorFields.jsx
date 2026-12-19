"use client";

import { PollDescriptionField } from "@/components/admin/PollDescriptionField";
import { isContestEntryQuestion } from "@/lib/createEventForm";
import { POLL_OPTIONS_MAX } from "@/lib/pollOptionsForm";
import { QuestionOptionsEditor } from "./QuestionOptionsEditor";
import { QuestionParticipantPreview } from "./QuestionParticipantPreview";
import { QuestionTextField } from "./QuestionTextField";
import { QuestionTypeParams } from "./QuestionTypeParams";
import { QuestionTypeSelector } from "./QuestionTypeSelector";
import "./question-editor.css";

/**
 * Corps d’édition commun. Le parent conserve l’état et les règles de contexte.
 *
 * @param {{
 *   idPrefix: string;
 *   typeName: string;
 *   draft: {
 *     question: string;
 *     description: string;
 *     type: string;
 *     options: string[];
 *     leadTriggerOrder: number;
 *     quizCorrectOrder: number;
 *     contestPrize: string;
 *     contestWinnerCount: number | string;
 *     formTemplateKey: string | null;
 *     formDefinition: object | null;
 *   };
 *   onQuestionChange: (value: string) => void;
 *   onDescriptionChange: (value: string) => void;
 *   onTypeChange: (type: string) => void;
 *   onOptionsChange: (options: string[]) => void;
 *   onOptionBindingsChange?: (next: {
 *     options: string[];
 *     quizCorrectOrder: number;
 *     leadTriggerOrder: number;
 *   }) => void;
 *   onOptionRemove?: (index: number) => void;
 *   onLeadTriggerOrderChange: (value: number) => void;
 *   onQuizCorrectOrderChange: (value: number) => void;
 *   onContestPrizeChange: (value: string) => void;
 *   onContestWinnerCountChange: (value: string) => void;
 *   onFormChange: (next: { formTemplateKey: string, formDefinition: object }) => void;
 *   disabled?: boolean;
 *   typeLocked?: boolean;
 *   typeLockedReason?: string | null;
 *   canEditDescription?: boolean;
 *   descriptionBlockedReason?: string | null;
 *   canEditOptions?: boolean;
 *   canEditTrigger?: boolean;
 *   canEditQuizCorrect?: boolean;
 *   formDisabled?: boolean;
 *   optionsBlockedReason?: string | null;
 *   maxOptions?: number;
 *   errors?: Record<string, string | undefined>;
 *   showPreview?: boolean;
 *   previewCollapsible?: boolean;
 *   quizExtra?: import("react").ReactNode;
 *   notices?: import("react").ReactNode;
 *   usedFieldIds?: Iterable<string> | null;
 *   usedOptionIdsByField?: Record<string, Iterable<string>> | null;
 *   formTestId?: string;
 * }} props
 */
export function QuestionEditorFields({
  idPrefix,
  typeName,
  draft,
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
  disabled = false,
  typeLocked = false,
  typeLockedReason = null,
  canEditDescription = true,
  descriptionBlockedReason = null,
  canEditOptions = true,
  canEditTrigger = true,
  canEditQuizCorrect = true,
  formDisabled = false,
  optionsBlockedReason = null,
  maxOptions = POLL_OPTIONS_MAX,
  errors = {},
  showPreview = true,
  previewCollapsible = false,
  quizExtra = null,
  notices = null,
  usedFieldIds = null,
  usedOptionIdsByField = null,
  formTestId,
}) {
  const contest = isContestEntryQuestion(draft.type);
  const quiz = draft.type === "QUIZ";
  const previewQuestion = {
    id: idPrefix,
    question: draft.question,
    description: draft.description,
    type: draft.type,
    options: draft.options,
    leadTriggerOrder: draft.leadTriggerOrder,
    quizCorrectOrder: draft.quizCorrectOrder,
    formDefinition: draft.formDefinition,
    formTemplateKey: draft.formTemplateKey,
  };

  return (
    <div className="qe-editor">
      <QuestionTypeSelector
        name={typeName}
        value={draft.type}
        onChange={onTypeChange}
        disabled={disabled}
        locked={typeLocked}
        lockedReason={typeLockedReason}
      />
      {notices}
      <div className={showPreview ? "qe-editor-split" : undefined}>
        <div className="qe-editor-main">
          {showPreview ? <p className="qe-column-title">Édition</p> : null}
          <QuestionTextField
            id={`${idPrefix}-question`}
            value={draft.question}
            onChange={onQuestionChange}
            disabled={disabled}
            error={errors.question || null}
          />
          <PollDescriptionField
            id={`${idPrefix}-description`}
            value={draft.description}
            onChange={onDescriptionChange}
            disabled={disabled || !canEditDescription}
            error={errors.description || null}
            blockedReason={descriptionBlockedReason}
          />
          <QuestionOptionsEditor
            idPrefix={idPrefix}
            options={draft.options}
            onChange={onOptionsChange}
            onRemove={onOptionRemove}
            onBindingsChange={
              onOptionBindingsChange ||
              ((next) => {
                onOptionsChange(next.options);
                onQuizCorrectOrderChange(next.quizCorrectOrder);
                onLeadTriggerOrderChange(next.leadTriggerOrder);
              })
            }
            disabled={disabled}
            locked={!canEditOptions}
            error={errors.options || null}
            maxOptions={maxOptions}
            fixedContest={contest}
            quizCorrect={quiz}
            quizCorrectOrder={draft.quizCorrectOrder}
            quizCorrectDisabled={!canEditQuizCorrect}
            leadTriggerOrder={draft.leadTriggerOrder}
            onQuizCorrectOrderChange={onQuizCorrectOrderChange}
            onLeadTriggerOrderChange={onLeadTriggerOrderChange}
          />
          {optionsBlockedReason ? (
            <p className="qe-warn" role="status">
              {optionsBlockedReason}
            </p>
          ) : null}
          <QuestionTypeParams
            idPrefix={idPrefix}
            type={draft.type}
            options={draft.options}
            contestPrize={draft.contestPrize}
            contestWinnerCount={draft.contestWinnerCount}
            leadTriggerOrder={draft.leadTriggerOrder}
            quizCorrectOrder={draft.quizCorrectOrder}
            formTemplateKey={draft.formTemplateKey}
            formDefinition={draft.formDefinition}
            onContestPrizeChange={onContestPrizeChange}
            onContestWinnerCountChange={onContestWinnerCountChange}
            onLeadTriggerOrderChange={onLeadTriggerOrderChange}
            onQuizCorrectOrderChange={onQuizCorrectOrderChange}
            onFormChange={onFormChange}
            disabled={disabled}
            canEditTrigger={canEditTrigger}
            canEditQuizCorrect={canEditQuizCorrect}
            formDisabled={formDisabled}
            errors={errors}
            usedFieldIds={usedFieldIds}
            usedOptionIdsByField={usedOptionIdsByField}
            quizExtra={quizExtra}
            formTestId={formTestId}
          />
        </div>
        {showPreview ? (
          <>
            <div className="qe-preview-desktop">
              <QuestionParticipantPreview question={previewQuestion} />
            </div>
            <div className="qe-preview-mobile">
              <QuestionParticipantPreview
                question={previewQuestion}
                collapsible={previewCollapsible}
              />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
