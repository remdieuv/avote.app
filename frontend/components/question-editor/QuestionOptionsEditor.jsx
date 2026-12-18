"use client";

import { POLL_OPTIONS_MAX } from "@/lib/pollOptionsForm";

/**
 * @param {{
 *   idPrefix: string;
 *   options: string[];
 *   onChange: (next: string[]) => void;
 *   onRemove?: (index: number) => void;
 *   disabled?: boolean;
 *   locked?: boolean;
 *   error?: string | null;
 *   maxOptions?: number;
 *   fixedContest?: boolean;
 *   quizCorrect?: boolean;
 *   quizCorrectOrder?: number;
 *   quizCorrectDisabled?: boolean;
 *   onQuizCorrectOrderChange?: (value: number) => void;
 * }} props
 */
export function QuestionOptionsEditor({
  idPrefix,
  options,
  onChange,
  onRemove,
  disabled = false,
  locked = false,
  error = null,
  maxOptions = POLL_OPTIONS_MAX,
  fixedContest = false,
  quizCorrect = false,
  quizCorrectOrder = 0,
  quizCorrectDisabled = false,
  onQuizCorrectOrderChange,
}) {
  const rows = Array.isArray(options) ? options : [];
  const blocked = disabled || locked || fixedContest;
  const canAdd = !blocked && rows.length < maxOptions;
  const canRemove = !blocked && rows.length > 2;
  const selectedQuiz = Math.min(
    Math.max(0, Number(quizCorrectOrder) || 0),
    Math.max(0, rows.length - 1),
  );

  function updateRow(index, value) {
    if (blocked) return;
    const next = [...rows];
    next[index] = value;
    onChange(next);
  }

  function removeRow(index) {
    if (!canRemove) return;
    if (typeof onRemove === "function") {
      onRemove(index);
      return;
    }
    onChange(rows.filter((_, i) => i !== index));
  }

  function addRow() {
    if (!canAdd) return;
    onChange([...rows, ""]);
  }

  return (
    <div className="qe-options" data-testid="question-options-editor">
      <p className="qe-label" id={`${idPrefix}-options-label`}>
        Réponses
      </p>
      <ol className="qe-option-list" aria-labelledby={`${idPrefix}-options-label`}>
        {rows.map((value, index) => {
          const inputId = `${idPrefix}-option-${index}`;
          return (
            <li
              key={inputId}
              className={`qe-option-row${quizCorrect ? " has-quiz" : ""}`}
            >
              <span className="qe-option-num" aria-hidden>
                {index + 1}
              </span>
              <label className="qe-sr-only" htmlFor={inputId}>
                Réponse {index + 1}
              </label>
              <input
                id={inputId}
                type="text"
                value={value}
                onChange={(e) => updateRow(index, e.target.value)}
                disabled={blocked}
                placeholder={`Réponse ${index + 1}`}
                className="qe-input"
              />
              {quizCorrect ? (
                <label className="qe-quiz-pick">
                  <input
                    type="radio"
                    name={`${idPrefix}-quiz-correct`}
                    checked={selectedQuiz === index}
                    disabled={disabled || quizCorrectDisabled}
                    onChange={() => onQuizCorrectOrderChange?.(index)}
                  />
                  <span>Bonne réponse</span>
                </label>
              ) : null}
              <button
                type="button"
                className="qe-icon-btn"
                disabled={!canRemove}
                onClick={() => removeRow(index)}
                aria-label={`Supprimer la réponse ${index + 1}`}
                title={`Supprimer la réponse ${index + 1}`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                  <path
                    d="M5 7h14M10 7V5h4v2M8 7v12h8V7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </li>
          );
        })}
      </ol>
      {fixedContest ? (
        <p className="qe-help">Les réponses du concours sont fixées à Oui / Non.</p>
      ) : (
        <button
          type="button"
          className="qe-add-btn"
          disabled={!canAdd}
          onClick={addRow}
        >
          Ajouter une réponse
        </button>
      )}
      {!fixedContest && rows.length >= maxOptions ? (
        <p className="qe-help">Maximum {maxOptions} réponses.</p>
      ) : null}
      <p className="qe-help">Les lignes vides sont ignorées à l’enregistrement.</p>
      {error ? (
        <p className="qe-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
