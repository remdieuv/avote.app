"use client";

import { EventLivePreview } from "@/components/admin/EventLivePreview";
import { RatingScaleBallot } from "@/components/participant/RatingScaleBallot";
import { RankingBallot } from "@/components/participant/RankingBallot";
import { OpenContributionBallot } from "@/components/participant/OpenContributionBallot";
import { ratingScaleLabels } from "@/lib/ratingRanking";
import { PollQuestionDescription } from "@/components/PollQuestionDescription";

/**
 * Aperçu participant strictement local. Rendu démonstratif uniquement.
 * RATING et RANKING reprennent les interfaces de la salle, sans participation.
 *
 * @param {{
 *   question: Record<string, unknown>;
 *   collapsible?: boolean;
 *   label?: string;
 * }} props
 */
export function QuestionParticipantPreview({
  question,
  collapsible = false,
  label = "Aperçu participant",
}) {
  const type = String(question?.type || "").toUpperCase();
  const preview =
    type === "RATING" || type === "RANKING" ? (
      <LotAPreview question={question} />
    ) : type === "OPEN_TEXT" || type === "WORD_CLOUD" ? (
      <article className="event-preview-phone">
        <div className="event-preview-card">
          <p className="event-preview-question">
            {String(question?.question || "").trim() || "Votre question apparaîtra ici"}
          </p>
          <PollQuestionDescription
            description={question?.description}
            variant="participant"
            className="event-preview-description"
          />
          <OpenContributionBallot type={type} disabled onSubmit={() => {}} />
        </div>
      </article>
    ) : (
      <EventLivePreview
        title=""
        questions={[question]}
        activeQuestionIndex={0}
        variant="question"
      />
    );

  if (!collapsible) {
    return (
      <aside className="qe-preview" aria-label={label} data-testid="question-participant-preview">
        <p className="qe-preview-kicker qe-column-title">{label}</p>
        {preview}
      </aside>
    );
  }

  return (
    <details className="qe-preview qe-preview-fold" data-testid="question-participant-preview">
      <summary>{label}</summary>
      {preview}
    </details>
  );
}

function LotAPreview({ question }) {
  const type = String(question?.type || "").toUpperCase();
  const rawOptions = Array.isArray(question?.options) ? question.options : [];
  const labels =
    type === "RATING" && question?.ratingScale
      ? ratingScaleLabels(question.ratingScale)
      : rawOptions.map((item) =>
          item && typeof item === "object" ? String(item.label ?? "") : String(item ?? ""),
        );
  const options = labels
    .map((label, index) => ({ id: `preview-${index}-${label}`, label }))
    .filter((item) => item.label);

  return (
    <article className="event-preview-phone">
      <div className="event-preview-card">
        <p className="event-preview-question">
          {String(question?.question || "").trim() || "Votre question apparaîtra ici"}
        </p>
        <PollQuestionDescription
          description={question?.description}
          variant="participant"
          className="event-preview-description"
        />
        {type === "RATING" ? (
          <RatingScaleBallot
            options={options}
            minLabel={question?.ratingMinLabel}
            maxLabel={question?.ratingMaxLabel}
            selectedOptionId={null}
            disabled
          />
        ) : (
          <RankingBallot
            key={options.map((item) => item.label).join("|")}
            pollId="preview"
            options={options.length >= 2 ? options : [{ id: "a", label: "Proposition 1" }, { id: "b", label: "Proposition 2" }]}
            sessionId="preview"
            shuffle={question?.rankingShuffle !== false}
            preview
          />
        )}
      </div>
    </article>
  );
}
