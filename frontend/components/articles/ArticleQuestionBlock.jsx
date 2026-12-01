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
 *
 * @param {{ pollId?: string | null }} props
 */
export function ArticleQuestionBlock({ pollId: pollIdRaw }) {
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

  if (!ctx?.slug || !pollId || hidden) {
    return null;
  }

  return (
    <div
      data-testid="article-question-public-block"
      data-poll-id={pollId}
      style={{
        margin: "1.25rem 0",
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
        pinnedPollId={pollId}
        parentSocketOnline={ctx.parentSocketOnline}
        parentLiveRevision={ctx.parentLiveRevision}
        parentPollSnapshot={ctx.parentPollSnapshot}
        parentPollRevision={ctx.parentPollRevision}
        parentEventId={ctx.eventId}
        parentLiveState={ctx.liveState}
        parentVoteState={ctx.voteState}
        parentDisplayState={ctx.displayState}
        parentIsLocked={ctx.isLocked}
        parentPrimaryColor={ctx.primaryColor}
        onUnavailable={onUnavailable}
      />
    </div>
  );
}
