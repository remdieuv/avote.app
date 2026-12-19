"use client";

import { QUESTION_EDITOR_UNSAVED_MESSAGE } from "@/lib/questionEditorCloseGuard";

/**
 * Confirmation avant de quitter l’éditeur s’il reste des modifications.
 * Le clic sur l’arrière-plan ne ferme pas cette confirmation.
 *
 * @param {{
 *   open: boolean;
 *   onContinue: () => void;
 *   onDiscard: () => void;
 * }} props
 */
export function QuestionEditorCloseConfirm({ open, onContinue, onDiscard }) {
  if (!open) return null;

  return (
    <div
      className="qe-close-confirm-overlay"
      role="presentation"
      data-testid="question-editor-close-confirm"
    >
      <div
        className="qe-close-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="qe-close-confirm-title"
        aria-describedby="qe-close-confirm-text"
      >
        <h3 id="qe-close-confirm-title">Quitter l’éditeur ?</h3>
        <p id="qe-close-confirm-text">{QUESTION_EDITOR_UNSAVED_MESSAGE}</p>
        <div className="qe-close-confirm-actions">
          <button
            type="button"
            className="qe-btn qe-btn-secondary"
            onClick={onContinue}
          >
            Continuer l'édition
          </button>
          <button
            type="button"
            className="qe-btn qe-btn-primary"
            onClick={onDiscard}
          >
            Quitter sans enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}
