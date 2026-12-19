"use client";

import { EventLivePreview } from "@/components/admin/EventLivePreview";

/**
 * Aperçu participant strictement local. Rendu démonstratif uniquement.
 *
 * @param {{
 *   question: Record<string, unknown>;
 *   collapsible?: boolean;
 * }} props
 */
export function QuestionParticipantPreview({ question, collapsible = false }) {
  const preview = (
    <EventLivePreview
      title=""
      questions={[question]}
      activeQuestionIndex={0}
      variant="question"
    />
  );

  if (!collapsible) {
    return (
      <aside className="qe-preview" aria-label="Aperçu participant" data-testid="question-participant-preview">
        <p className="qe-preview-kicker qe-column-title">Aperçu participant</p>
        {preview}
      </aside>
    );
  }

  return (
    <details className="qe-preview qe-preview-fold" data-testid="question-participant-preview">
      <summary>Aperçu participant</summary>
      {preview}
    </details>
  );
}
