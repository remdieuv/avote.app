"use client";

import { ExchangesCommentList } from "@/components/minisite/exchanges/ExchangesCommentList";
import { useExchangesComments } from "@/lib/useExchangesComments";

/**
 * Discussion mutualisée EVENT | ARTICLE | PHOTO (lecture seule EE.2).
 * @param {{
 *   slug: string;
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   enabled?: boolean;
 *   accent?: string;
 *   limit?: number;
 *   emptyLabel?: string;
 *   closedLabel?: string;
 * }} props
 */
export function ExchangesDiscussion({
  slug,
  context,
  articleId = null,
  photoId = null,
  enabled = true,
  accent = "#0f766e",
  limit = 20,
  emptyLabel,
  closedLabel,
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
  } = useExchangesComments({
    slug,
    context,
    articleId,
    photoId,
    enabled,
    limit,
  });

  if (!enabled || unavailable) return null;

  return (
    <ExchangesCommentList
      slug={slug}
      items={items}
      loading={loading}
      loadingMore={loadingMore}
      error={error}
      closed={closed}
      targetClosed={targetClosed}
      unavailable={unavailable}
      hasMore={hasMore}
      onLoadMore={loadMore}
      onRetry={retry}
      accent={accent}
      emptyLabel={emptyLabel}
      closedLabel={closedLabel}
    />
  );
}
