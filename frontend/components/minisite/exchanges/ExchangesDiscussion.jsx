"use client";

import { ExchangesCommentList } from "@/components/minisite/exchanges/ExchangesCommentList";
import { ExchangesContributionPanel } from "@/components/minisite/exchanges/ExchangesContributionPanel";
import { exchangesDiscussionFrameStyle } from "@/components/minisite/exchanges/ExchangesDiscussionIcon";
import { useExchangesComments } from "@/lib/useExchangesComments";

/**
 * Discussion mutualisée EVENT | ARTICLE | PHOTO (lecture EE.2 + contribution EE.3).
 * @param {{
 *   slug: string;
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO' | 'ALL';
 *   allowCompose?: boolean;
 *   showContext?: boolean;
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   enabled?: boolean;
 *   accent?: string;
 *   limit?: number;
 *   emptyLabel?: string;
 *   closedLabel?: string;
 *   returnPath?: string | null;
 * }} props
 */
export function ExchangesDiscussion({
  slug,
  context,
  articleId = null,
  photoId = null,
  allowCompose = true,
  showContext = false,
  enabled = true,
  accent = "#0f766e",
  limit = 20,
  emptyLabel,
  closedLabel,
  returnPath = null,
}) {
  const {
    items,
    loading,
    loadingMore,
    error,
    closed,
    targetClosed,
    unavailable,
    hasMore,
    loadMore,
    retry,
    refresh,
    upsertRootComment,
    replaceComment,
  } = useExchangesComments({
    slug,
    context,
    articleId,
    photoId,
    enabled,
    limit,
  });

  if (!enabled || unavailable) return null;

  const canContribute = allowCompose && !closed && !targetClosed;

  return (
    <div
      data-testid="exchanges-discussion"
      style={exchangesDiscussionFrameStyle(accent)}
    >
      {canContribute ? (
        <ExchangesContributionPanel
          slug={slug}
          context={context === "ALL" ? "EVENT" : context}
          articleId={articleId}
          photoId={photoId}
          accent={accent}
          enabled
          mode="compose"
          returnPath={returnPath}
          onPublished={(comment) => {
            if (comment && String(comment.status) === "PUBLISHED") {
              upsertRootComment(comment);
            } else {
              // PENDING : confirmation UI seulement ; liste publique inchangée.
            }
          }}
        />
      ) : null}

      <ExchangesCommentList
        slug={slug}
        context={context}
        articleId={articleId}
        photoId={photoId}
        returnPath={returnPath}
        items={items}
        loading={loading}
        loadingMore={loadingMore}
        error={error}
        closed={closed}
        targetClosed={targetClosed}
        unavailable={unavailable}
        hasMore={hasMore}
        canReply={canContribute}
        showContext={showContext}
        onLoadMore={loadMore}
        onRetry={retry}
        onCommentChanged={(comment, action) => {
          if (action === "reply") {
            // Actualise le fil racine pour maj replyCount.
            refresh();
            return;
          }
          if (action === "delete" || action === "edit") {
            if (comment) replaceComment(String(comment.id), comment);
            else refresh();
          }
        }}
        accent={accent}
        emptyLabel={emptyLabel}
        closedLabel={closedLabel}
      />
    </div>
  );
}
