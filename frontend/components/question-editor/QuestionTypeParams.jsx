"use client";

import { FormBuilderPanel } from "@/components/admin/FormBuilderPanel";
import {
  CONTEST_PRIZE_PLACEHOLDER,
  isLeadLikeQuestionType,
  normalizeContestWinnerCount,
} from "@/lib/createEventForm";

/**
 * Paramètres propres au type : concours, déclencheur, quiz, formulaire.
 *
 * @param {{
 *   idPrefix: string;
 *   type: string;
 *   options: string[];
 *   contestPrize: string;
 *   contestWinnerCount: number | string;
 *   leadTriggerOrder: number;
 *   quizCorrectOrder: number;
 *   formTemplateKey: string | null;
 *   formDefinition: object | null;
 *   onContestPrizeChange: (value: string) => void;
 *   onContestWinnerCountChange: (value: string) => void;
 *   onLeadTriggerOrderChange: (value: number) => void;
 *   onQuizCorrectOrderChange: (value: number) => void;
 *   onFormChange: (next: { formTemplateKey: string, formDefinition: object }) => void;
 *   disabled?: boolean;
 *   canEditTrigger?: boolean;
 *   canEditQuizCorrect?: boolean;
 *   formDisabled?: boolean;
 *   errors?: Record<string, string | undefined>;
 *   usedFieldIds?: Iterable<string> | null;
 *   usedOptionIdsByField?: Record<string, Iterable<string>> | null;
 *   quizExtra?: import("react").ReactNode;
 *   formTestId?: string;
 * }} props
 */
export function QuestionTypeParams({
  idPrefix,
  type,
  options,
  contestPrize,
  contestWinnerCount,
  leadTriggerOrder,
  formTemplateKey,
  formDefinition,
  onContestPrizeChange,
  onContestWinnerCountChange,
  onLeadTriggerOrderChange,
  onFormChange,
  disabled = false,
  canEditTrigger = true,
  formDisabled = false,
  errors = {},
  usedFieldIds = null,
  usedOptionIdsByField = null,
  quizExtra = null,
  formTestId,
}) {
  const rows = Array.isArray(options) ? options : [];
  const contest = type === "CONTEST_ENTRY";
  const quiz = type === "QUIZ";
  const leadLike = isLeadLikeQuestionType(type);

  return (
    <div className="qe-params">
      {contest ? (
        <div className="qe-field">
          <label className="qe-label" htmlFor={`${idPrefix}-prize`}>
            Lot à gagner
          </label>
          <input
            id={`${idPrefix}-prize`}
            type="text"
            value={contestPrize}
            onChange={(e) => onContestPrizeChange(e.target.value)}
            disabled={disabled}
            placeholder={CONTEST_PRIZE_PLACEHOLDER}
            className={`qe-input${errors.contestPrize ? " is-invalid" : ""}`}
            aria-invalid={errors.contestPrize ? "true" : undefined}
          />
          {errors.contestPrize ? (
            <p className="qe-error" role="alert">
              {errors.contestPrize}
            </p>
          ) : !String(contestPrize || "").trim() ? (
            <p className="qe-warn">
              Précisez le lot à gagner pour rendre le concours clair pour les participants.
            </p>
          ) : null}
          <label className="qe-label" htmlFor={`${idPrefix}-winners`}>
            Nombre de gagnants
          </label>
          <input
            id={`${idPrefix}-winners`}
            type="number"
            min={1}
            step={1}
            value={normalizeContestWinnerCount(contestWinnerCount)}
            onChange={(e) => onContestWinnerCountChange(e.target.value)}
            disabled={disabled}
            className="qe-input"
          />
          <p className="qe-help">Nombre total de gagnants à tirer pour ce concours.</p>
        </div>
      ) : null}

      {leadLike ? (
        <div className="qe-field">
          <label className="qe-label" htmlFor={`${idPrefix}-trigger`}>
            Déclencheur du formulaire
          </label>
          <select
            id={`${idPrefix}-trigger`}
            className="qe-input"
            value={Math.min(
              Math.max(0, Number(leadTriggerOrder) || 0),
              Math.max(0, rows.length - 1),
            )}
            disabled={disabled || !canEditTrigger}
            onChange={(e) => {
              const n = Number(e.target.value);
              onLeadTriggerOrderChange(Number.isFinite(n) && n >= 0 ? n : 0);
            }}
          >
            {rows.map((row, idx) => (
              <option key={`${idPrefix}-trigger-${idx}`} value={idx}>
                {`Réponse ${idx + 1}${String(row || "").trim() ? ` — ${String(row).trim()}` : ""}`}
              </option>
            ))}
          </select>
          <p className="qe-help">Le formulaire s’ouvre après un vote sur cette réponse.</p>
        </div>
      ) : null}

      {quiz && quizExtra ? <div className="qe-field qe-quiz">{quizExtra}</div> : null}

      {leadLike && formDefinition ? (
        <div data-testid={formTestId || "question-form-builder"}>
          <FormBuilderPanel
            pollKind={contest ? "CONTEST_ENTRY" : "LEAD"}
            formTemplateKey={formTemplateKey}
            formDefinition={formDefinition}
            disabled={disabled || formDisabled}
            error={errors.formDefinition || null}
            usedFieldIds={usedFieldIds}
            usedOptionIdsByField={usedOptionIdsByField}
            onChange={onFormChange}
          />
        </div>
      ) : null}
    </div>
  );
}
