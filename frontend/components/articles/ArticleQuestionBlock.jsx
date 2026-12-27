"use client";

import { useCallback, useEffect, useState } from "react";
import { API_URL } from "@/lib/config";
import { PollExperience } from "@/components/PollExperience";
import { useArticleParticipation } from "@/components/articles/ArticleParticipationContext";
import { normalizeArticleQuestionPollId } from "@/lib/articleEditor";

/**
 * Bloc interactif public — réutilise PollExperience embedded + submitVote existant.
 * Aucun résultat (suppressResults). Invisible si poll non chargeable / non exposable.
 * Lot 3 : suit parentLiveRevision (socket mutualisé) ; peut réapparaître après resync.
 * Typo / clôture article : variant="article" (n’affecte pas Salle / Participer).
 *
 * @param {{
 *   pollId?: string | null;
 *   siblingResultsAvailable?: boolean;
 * }} props
 */
export function ArticleQuestionBlock({
  pollId: pollIdRaw,
  siblingResultsAvailable = false,
}) {
  const ctx = useArticleParticipation();
  const pollId = normalizeArticleQuestionPollId(pollIdRaw);
  const [hidden, setHidden] = useState(false);
  const [hiddenAtRevision, setHiddenAtRevision] = useState(0);
  const liveRevision = Number(ctx?.parentLiveRevision || 0);

  /** Après un bump live / resync : retenter un bloc masqué toujours présent dans le bodyDoc. */
  useEffect(() => {
    if (!hidden) return;
    if (liveRevision > hiddenAtRevision) {
      setHidden(false);
    }
  }, [hidden, liveRevision, hiddenAtRevision]);

  const getPollUrl = useCallback(() => {
    const slug = ctx?.slug ? String(ctx.slug) : "";
    if (!slug || !pollId) return `${API_URL}/p/__invalid__`;
    return `${API_URL}/p/${encodeURIComponent(slug)}?poll=${encodeURIComponent(pollId)}`;
  }, [ctx?.slug, pollId]);

  const onUnavailable = useCallback(() => {
    setHiddenAtRevision(liveRevision);
    setHidden(true);
  }, [liveRevision]);

  /** Clôturée + résultats publics à côté → masquer le wrapper (évite marge vide). */
  const onDeferToSiblingResults = useCallback(() => {
    setHiddenAtRevision(liveRevision);
    setHidden(true);
  }, [liveRevision]);

  if (!ctx?.slug || !pollId || hidden) {
    return null;
  }

  return (
    <div
      data-testid="article-question-public-block"
      data-poll-id={pollId}
      data-sibling-results={siblingResultsAvailable ? "true" : "false"}
      style={{
        margin: "0.85rem 0",
        maxWidth: "100%",
      }}
    >
      <PollExperience
        key={`article-q-${pollId}`}
        getPollUrl={getPollUrl}
        titrePage="Question"
        slugPublic={ctx.slug}
        embedded
        suppressResults
        variant="article"
        siblingResultsAvailable={siblingResultsAvailable}
        pinnedPollId={pollId}
        parentSocketOnline={ctx.parentSocketOnline}
        parentLiveRevision={ctx.parentLiveRevision}
        parentParticipationRecheckRevision={ctx.parentParticipationRecheckRevision}
        parentPollSnapshot={ctx.parentPollSnapshot}
        parentPollRevision={ctx.parentPollRevision}
        parentEventId={ctx.eventId}
        parentLiveState={ctx.liveState}
        parentVoteState={ctx.voteState}
        parentDisplayState={ctx.displayState}
        parentIsLocked={ctx.isLocked}
        parentPrimaryColor={ctx.primaryColor}
        onUnavailable={onUnavailable}
        onDeferToSiblingResults={onDeferToSiblingResults}
      />
    </div>
  );
}
