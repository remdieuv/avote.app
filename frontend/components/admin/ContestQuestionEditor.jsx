"use client";

import { useState } from "react";
import { ContextualHelp } from "@/components/help/ContextualHelp";
import { QuestionOptionsBulkDialog } from "@/components/question-editor/QuestionOptionsBulkDialog";
import { applyBulkOptionImport } from "@/lib/questionOptionList";
import { CONTEST_HELP } from "@/lib/contestHelp";

/**
 * Édition d’une question de concours.
 * Réutilise l’ajout en masse des propositions du Quiz avancé.
 */
export function ContestQuestionEditor({
  draft,
  disabled = false,
  onChange,
  onSave,
  onCancel,
}) {
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const options = Array.isArray(draft?.options) ? draft.options : [];
  const optionLabels = options.map((option) => String(option?.label || ""));

  function patch(next) {
    onChange({ ...draft, ...next });
  }

  function updateOption(index, next) {
    const copy = options.slice();
    copy[index] = { ...copy[index], ...next };
    patch({ options: copy });
  }

  return (
    <div className="contest-question-card" data-testid="contest-question-editor">
      <div className="aq-field">
        <label className="aq-label" htmlFor="contest-question-text">
          Question
        </label>
        <input
          id="contest-question-text"
          className="aq-input"
          value={draft.question || ""}
          disabled={disabled}
          onChange={(e) => patch({ question: e.target.value })}
        />
      </div>
      {options.map((option, index) => (
        <div className="contest-inline-fields" key={option.id || index}>
          <input
            className="aq-input"
            value={option.label || ""}
            placeholder={`Proposition ${index + 1}`}
            disabled={disabled}
            onChange={(e) => updateOption(index, { label: e.target.value })}
          />
          <label className="aq-check">
            <input
              type="checkbox"
              checked={Boolean(option.isCorrect)}
              disabled={disabled}
              onChange={(e) => updateOption(index, { isCorrect: e.target.checked })}
            />
            Bonne réponse
          </label>
          <button
            type="button"
            className="qe-icon-btn"
            disabled={disabled || options.length <= 2}
            aria-label={`Supprimer la proposition ${index + 1}`}
            title={`Supprimer la proposition ${index + 1}`}
            onClick={() =>
              patch({ options: options.filter((_, optionIndex) => optionIndex !== index) })
            }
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
        </div>
      ))}
      <div className="qe-option-actions">
        <button
          type="button"
          className="qe-add-btn"
          disabled={disabled || options.length >= 8}
          onClick={() =>
            patch({
              options: [
                ...options,
                {
                  id: `opt_${Date.now().toString(36)}_${options.length + 1}`,
                  label: "",
                  isCorrect: false,
                },
              ],
            })
          }
        >
          Ajouter une réponse
        </button>
        <span className="qe-bulk-help">
          <button
            type="button"
            className="qe-add-btn qe-bulk-btn"
            disabled={disabled || options.length >= 8}
            onClick={() => {
              setBulkText("");
              setBulkOpen(true);
            }}
          >
            Ajouter en masse
          </button>
          <ContextualHelp
            text="Plusieurs propositions en une opération."
            label="Ajouter en masse"
          />
        </span>
      </div>
      <p className="qe-help">
        Cochez la ou les bonnes réponses. Aucune proposition n’est présélectionnée.
      </p>
      <div className="aq-card-actions">
        <button
          type="button"
          className="qe-btn qe-btn-secondary"
          disabled={disabled}
          onClick={onCancel}
        >
          Annuler
        </button>
        <button
          type="button"
          className="qe-btn qe-btn-primary"
          data-testid="contest-save-question"
          disabled={disabled}
          onClick={onSave}
        >
          Enregistrer la question
        </button>
      </div>
      <QuestionOptionsBulkDialog
        open={bulkOpen}
        text={bulkText}
        options={optionLabels}
        maxOptions={8}
        disabled={disabled}
        onTextChange={setBulkText}
        onCancel={() => setBulkOpen(false)}
        onConfirm={() => {
          const result = applyBulkOptionImport({
            text: bulkText,
            options: optionLabels,
            maxOptions: 8,
          });
          if (!result?.ok && result?.options == null) {
            setBulkOpen(false);
            return;
          }
          const nextLabels = Array.isArray(result?.options)
            ? result.options
            : optionLabels;
          const nextOptions = nextLabels.map((label, index) => {
            const previous = options.find((option) => option.label === label);
            return (
              previous || {
                id: `opt_${Date.now().toString(36)}_${index + 1}`,
                label,
                isCorrect: false,
              }
            );
          });
          patch({ options: nextOptions });
          setBulkOpen(false);
        }}
      />
    </div>
  );
}
