"use client";

import {
  QUESTION_TEXT_HELP,
  QUESTION_TEXT_LABEL,
  QUESTION_TEXT_MAX_LENGTH,
} from "@/lib/questionEditor";

/**
 * @param {{
 *   id: string;
 *   value: string;
 *   onChange: (next: string) => void;
 *   disabled?: boolean;
 *   error?: string | null;
 * }} props
 */
export function QuestionTextField({
  id,
  value,
  onChange,
  disabled = false,
  error = null,
}) {
  const length = typeof value === "string" ? value.length : 0;
  const over = length > QUESTION_TEXT_MAX_LENGTH;

  return (
    <div className="qe-field" data-testid="question-text-field">
      <label className="qe-label" htmlFor={id}>
        {QUESTION_TEXT_LABEL}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        rows={3}
        aria-invalid={error || over ? "true" : undefined}
        aria-describedby={`${id}-help ${id}-count`}
        placeholder="Ex. Qui va marquer le prochain but ?"
        className={`qe-textarea${error || over ? " is-invalid" : ""}`}
      />
      <div className="qe-field-meta">
        <p id={`${id}-help`} className="qe-help">
          {QUESTION_TEXT_HELP}
        </p>
        <p
          id={`${id}-count`}
          className={`qe-count${over ? " is-over" : ""}`}
        >
          {length}/{QUESTION_TEXT_MAX_LENGTH}
        </p>
      </div>
      {error ? (
        <p className="qe-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
