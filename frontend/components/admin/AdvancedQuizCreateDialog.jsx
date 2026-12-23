"use client";

import { useEffect, useState } from "react";
import { QuestionEditorDialog } from "@/components/question-editor/QuestionEditorDialog";
import "@/components/question-editor/question-editor.css";

/**
 * Création d’un quiz avancé — titre obligatoire, annulation sans création.
 */
export function AdvancedQuizCreateDialog({
  open,
  busy = false,
  error = null,
  onClose,
  onCreate,
}) {
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (open) setTitle("");
  }, [open]);

  return (
    <QuestionEditorDialog
      open={open}
      title="Créer un quiz"
      onClose={onClose}
      busy={busy}
      footer={
        <div className="qe-actions">
          <button
            type="button"
            className="qe-btn qe-btn-ghost"
            disabled={busy}
            onClick={onClose}
          >
            Annuler
          </button>
          <button
            type="button"
            className="qe-btn qe-btn-primary"
            disabled={busy}
            onClick={() => onCreate?.(title)}
            data-testid="advanced-quiz-create-submit"
          >
            {busy ? "Création…" : "Créer le quiz"}
          </button>
        </div>
      }
    >
      <div className="qe-field">
        <label className="qe-label" htmlFor="advanced-quiz-create-title">
          Titre du quiz
        </label>
        <input
          id="advanced-quiz-create-title"
          className="qe-input"
          data-testid="advanced-quiz-create-title"
          value={title}
          disabled={busy}
          maxLength={160}
          onChange={(event) => setTitle(event.target.value)}
        />
        <p className="qe-help">
          Le quiz est créé seulement après validation. L’annulation n’enregistre rien.
        </p>
        {error ? (
          <p className="qe-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </QuestionEditorDialog>
  );
}
