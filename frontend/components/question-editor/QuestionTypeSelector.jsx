"use client";

import {
  QUESTION_TYPE_CATEGORIES,
  QUESTION_TYPE_META,
} from "@/lib/createEventForm";
import { QuestionTypeIcon } from "./QuestionTypeIcon";

/**
 * Sélecteur visuel des cinq types. Les identifiants techniques restent internes.
 *
 * @param {{
 *   name: string;
 *   value: string;
 *   onChange: (type: string) => void;
 *   disabled?: boolean;
 *   locked?: boolean;
 *   lockedReason?: string | null;
 * }} props
 */
export function QuestionTypeSelector({
  name,
  value,
  onChange,
  disabled = false,
  locked = false,
  lockedReason = null,
}) {
  const current = QUESTION_TYPE_META.find((meta) => meta.type === value);
  const blocked = disabled || locked;

  return (
    <fieldset
      className="qe-type"
      disabled={blocked}
      data-testid="question-type-selector"
    >
      <legend className="qe-label">Type de question</legend>
      {locked ? (
        <div className="qe-type-locked" role="status">
          <span className="qe-type-locked-icon" aria-hidden>
            <QuestionTypeIcon type={value} />
          </span>
          <div>
            <p className="qe-type-locked-label">{current?.label || "Type actuel"}</p>
            <p className="qe-type-locked-reason">
              {lockedReason || "Le type de cette question ne peut plus être modifié."}
            </p>
          </div>
        </div>
      ) : (
        <div role="radiogroup" aria-label="Type de question">
          {QUESTION_TYPE_CATEGORIES.map((category) => (
            <div key={category.id} className="qe-type-category">
              <p className="qe-type-category-label">{category.label}</p>
              <div className="qe-type-grid">
                {QUESTION_TYPE_META.filter((meta) => meta.category === category.id).map(
                  (meta) => {
                    const selected = value === meta.type;
                    return (
                      <label
                        key={meta.type}
                        className={`qe-type-card${selected ? " is-selected" : ""}`}
                      >
                        <input
                          type="radio"
                          name={name}
                          value={meta.type}
                          checked={selected}
                          disabled={blocked}
                          onChange={() => onChange(meta.type)}
                        />
                        <span className="qe-type-card-icon" aria-hidden>
                          <QuestionTypeIcon type={meta.type} />
                        </span>
                        <span className="qe-type-card-label">{meta.label}</span>
                      </label>
                    );
                  },
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </fieldset>
  );
}
