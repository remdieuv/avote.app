"use client";

import { PollDescriptionField } from "@/components/admin/PollDescriptionField";
import { isContestEntryQuestion } from "@/lib/createEventForm";
import { POLL_OPTIONS_MAX } from "@/lib/pollOptionsForm";
import { QuestionOptionsEditor } from "./QuestionOptionsEditor";
import { QuestionParticipantPreview } from "./QuestionParticipantPreview";
import { QuestionTextField } from "./QuestionTextField";
import { QuestionTypeParams } from "./QuestionTypeParams";
import { QuestionTypeSelector } from "./QuestionTypeSelector";
import {
  RATING_LABEL_PRESETS,
  RATING_SCALE_OPTIONS,
  matchRatingLabelPreset,
  ratingScaleLabels,
} from "@/lib/ratingRanking";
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
 *   previewLabel?: string;
 *   quizExtra?: import("react").ReactNode;
 *   notices?: import("react").ReactNode;
 *   usedFieldIds?: Iterable<string> | null;
 *   usedOptionIdsByField?: Record<string, Iterable<string>> | null;
 *   formTestId?: string;
 *   hideTypeSelector?: boolean;
 *   quizMultiCorrect?: boolean;
 *   quizCorrectOrders?: number[] | null;
 *   onQuizCorrectOrdersChange?: (orders: number[]) => void;
 *   descriptionHelp?: import("react").ReactNode;
 *   quizCorrectHelp?: import("react").ReactNode;
 *   bulkOptionsHelp?: import("react").ReactNode;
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
  onRatingChange,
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
  previewLabel,
  quizExtra = null,
  notices = null,
  usedFieldIds = null,
  usedOptionIdsByField = null,
  formTestId,
  hideTypeSelector = false,
  quizMultiCorrect = false,
  quizCorrectOrders = null,
  onQuizCorrectOrdersChange,
  descriptionHelp = null,
  quizCorrectHelp = null,
  bulkOptionsHelp = null,
}) {
  const contest = isContestEntryQuestion(draft.type);
  const quiz = draft.type === "QUIZ";
  const rating = draft.type === "RATING";
  const ranking = draft.type === "RANKING";
  const openText = draft.type === "OPEN_TEXT";
  const wordCloud = draft.type === "WORD_CLOUD";
  const contribution = openText || wordCloud;
  const previewQuestion = {
    id: idPrefix,
    question: draft.question,
    description: draft.description,
    type: draft.type,
    options: draft.options,
    leadTriggerOrder: draft.leadTriggerOrder,
    quizCorrectOrder: draft.quizCorrectOrder,
    ...(quizMultiCorrect
      ? {
          quizCorrectOrders: Array.isArray(quizCorrectOrders)
            ? quizCorrectOrders
            : [Number(draft.quizCorrectOrder) || 0],
          quizMultiCorrect: true,
        }
      : {}),
    formDefinition: draft.formDefinition,
    formTemplateKey: draft.formTemplateKey,
    ratingScale: draft.ratingScale,
    ratingMinLabel: draft.ratingMinLabel,
    ratingMaxLabel: draft.ratingMaxLabel,
    rankingShuffle: draft.rankingShuffle,
    openTextPublic: draft.openTextPublic === true,
  };

  return (
    <div className="qe-editor">
      {hideTypeSelector ? null : (
        <QuestionTypeSelector
          name={typeName}
          value={draft.type}
          onChange={onTypeChange}
          disabled={disabled}
          locked={typeLocked}
          lockedReason={typeLockedReason}
        />
      )}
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
            helpTip={descriptionHelp}
          />
          {rating || contribution ? null : (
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
            maxOptions={ranking ? 10 : maxOptions}
            fixedContest={contest}
            quizCorrect={quiz}
            quizCorrectOrder={draft.quizCorrectOrder}
            quizMultiCorrect={Boolean(quiz && quizMultiCorrect)}
            quizCorrectOrders={quizMultiCorrect ? quizCorrectOrders : null}
            onQuizCorrectOrdersChange={
              quizMultiCorrect ? onQuizCorrectOrdersChange : undefined
            }
            quizCorrectHelp={quizCorrectHelp}
            bulkHelp={bulkOptionsHelp}
            quizCorrectDisabled={!canEditQuizCorrect}
            leadTriggerOrder={draft.leadTriggerOrder}
            onQuizCorrectOrderChange={onQuizCorrectOrderChange}
            onLeadTriggerOrderChange={onLeadTriggerOrderChange}
          />
          )}
          {rating ? (
            <div className="qe-params">
              <p className="qe-label" id={`${idPrefix}-rating-scale`}>
                Échelle
              </p>
              {!draft.ratingScale ? (
                <p className="qe-help">
                  Échelle historique conservée. Les propositions existantes ne sont pas converties.
                </p>
              ) : null}
              <div
                className="qe-scale-grid"
                role="radiogroup"
                aria-labelledby={`${idPrefix}-rating-scale`}
              >
                {RATING_SCALE_OPTIONS.map((scale) => {
                  const selected = draft.ratingScale === scale.id;
                  return (
                    <button
                      key={scale.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`qe-scale-card${selected ? " is-selected" : ""}`}
                      disabled={disabled || !canEditOptions}
                      onClick={() =>
                        onRatingChange?.({
                          ratingScale: scale.id,
                          options: ratingScaleLabels(scale.id),
                          ratingMinLabel: draft.ratingMinLabel || "",
                          ratingMaxLabel: draft.ratingMaxLabel || "",
                        })
                      }
                    >
                      {scale.label}
                    </button>
                  );
                })}
              </div>
              <label className="qe-label" htmlFor={`${idPrefix}-rating-preset`}>
                Modèle de libellés
              </label>
              <select
                id={`${idPrefix}-rating-preset`}
                className="qe-input"
                disabled={disabled}
                value={matchRatingLabelPreset(draft.ratingMinLabel, draft.ratingMaxLabel)}
                onChange={(event) => {
                  const preset = RATING_LABEL_PRESETS.find(
                    (item) => item.id === event.target.value,
                  );
                  if (!preset || preset.id === "custom") return;
                  onRatingChange?.({
                    ratingMinLabel: preset.min,
                    ratingMaxLabel: preset.max,
                  });
                }}
              >
                <option value="">Choisir un modèle facultatif</option>
                {RATING_LABEL_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
              <p className="qe-help">
                Les modèles remplissent les deux libellés. Ils restent modifiables et facultatifs.
              </p>
              <label className="qe-label" htmlFor={`${idPrefix}-rating-min`}>
                Libellé de la note la plus basse
              </label>
              <input
                id={`${idPrefix}-rating-min`}
                className="qe-input"
                value={draft.ratingMinLabel || ""}
                disabled={disabled}
                maxLength={80}
                onChange={(event) =>
                  onRatingChange?.({ ratingMinLabel: event.target.value })
                }
              />
              <label className="qe-label" htmlFor={`${idPrefix}-rating-max`}>
                Libellé de la note la plus haute
              </label>
              <input
                id={`${idPrefix}-rating-max`}
                className="qe-input"
                value={draft.ratingMaxLabel || ""}
                disabled={disabled}
                maxLength={80}
                onChange={(event) =>
                  onRatingChange?.({ ratingMaxLabel: event.target.value })
                }
              />
            </div>
          ) : null}
          {openText ? (
            <div className="qe-params">
              <p className="qe-help">Réponse limitée à 500 caractères. Une contribution par participant.</p>
              <label className="qe-check">
                <input
                  type="checkbox"
                  checked={draft.openTextPublic === true}
                  disabled={disabled || !canEditOptions}
                  onChange={(event) =>
                    onRatingChange?.({ openTextPublic: event.target.checked })
                  }
                />
                <span>Publier les contributions après modération</span>
              </label>
              <p className="qe-help">
                Sans cette option, les contributions restent privées et visibles uniquement par les organisateurs autorisés.
              </p>
            </div>
          ) : null}
          {wordCloud ? (
            <p className="qe-help">
              Un mot ou une expression de 30 caractères maximum. Chaque terme est modéré avant d’apparaître dans le nuage.
            </p>
          ) : null}
          {ranking ? (
            <div className="qe-params">
              <label className="qe-check">
                <input
                  type="checkbox"
                  checked={draft.rankingShuffle !== false}
                  disabled={disabled || !canEditOptions}
                  onChange={(event) =>
                    onRatingChange?.({ rankingShuffle: event.target.checked })
                  }
                />
                <span>Ordre initial aléatoire</span>
              </label>
              <p className="qe-help">
                Chaque participant voit les propositions dans un ordre mélangé, puis les réorganise.
                Le classement enregistré reste personnel.
              </p>
            </div>
          ) : null}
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
              <QuestionParticipantPreview question={previewQuestion} label={previewLabel} />
            </div>
            <div className="qe-preview-mobile">
              <QuestionParticipantPreview
                question={previewQuestion}
                collapsible={previewCollapsible}
                label={previewLabel}
              />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
