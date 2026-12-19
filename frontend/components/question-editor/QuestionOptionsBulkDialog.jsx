"use client";

import { useEffect, useId, useRef } from "react";
import {
  analyzeBulkOptionImport,
  bulkAddButtonLabel,
} from "@/lib/questionOptionList";

/**
 * Fenêtre d’ajout en masse. Échap et Annuler ferment uniquement cette fenêtre.
 *
 * @param {{
 *   open: boolean;
 *   text: string;
 *   options: string[];
 *   maxOptions: number;
 *   disabled?: boolean;
 *   onTextChange: (value: string) => void;
 *   onCancel: () => void;
 *   onConfirm: () => void;
 * }} props
 */
export function QuestionOptionsBulkDialog({
  open,
  text,
  options,
  maxOptions,
  disabled = false,
  onTextChange,
  onCancel,
  onConfirm,
}) {
  const titleId = useId();
  const textId = useId();
  const areaRef = useRef(/** @type {HTMLTextAreaElement | null} */ (null));
  const analysis = analyzeBulkOptionImport({ text, options, maxOptions });

  useEffect(() => {
    if (!open) return undefined;
    areaRef.current?.focus();
    function onKey(event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="qe-bulk-overlay"
      role="presentation"
      data-testid="question-options-bulk"
    >
      <div
        className="qe-bulk-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h3 id={titleId}>Ajouter des réponses en masse</h3>
        <p className="qe-help" id={`${textId}-help`}>
          Saisissez ou collez une réponse par ligne.
        </p>
        <label className="qe-sr-only" htmlFor={textId}>
          Réponses, une par ligne
        </label>
        <textarea
          ref={areaRef}
          id={textId}
          className="qe-textarea qe-bulk-textarea"
          value={text}
          disabled={disabled}
          rows={8}
          aria-describedby={`${textId}-help`}
          placeholder={"Réponse 1\nRéponse 2\nRéponse 3"}
          onChange={(event) => onTextChange(event.target.value)}
        />
        <p className="qe-bulk-count">
          Réponses valides à ajouter : {analysis.validCount}
        </p>
        <p className="qe-bulk-count">
          Places restantes : {analysis.remaining} sur {analysis.maxOptions}
        </p>
        {analysis.messages.map((message) => (
          <p
            key={message}
            className={analysis.overflow ? "qe-error" : "qe-warn"}
            role="status"
          >
            {message}
          </p>
        ))}
        <div className="qe-bulk-actions">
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
            disabled={disabled || !analysis.canApply}
            onClick={onConfirm}
          >
            {bulkAddButtonLabel(analysis.validCount)}
          </button>
        </div>
      </div>
    </div>
  );
}
