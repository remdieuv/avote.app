"use client";

import { ExchangesCommentItem } from "@/components/minisite/exchanges/ExchangesCommentItem";

/**
 * Liste paginée + états loading / empty / error / closed / unavailable.
 * @param {{
 *   slug: string;
 *   context?: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   returnPath?: string | null;
 *   items: any[];
 *   loading?: boolean;
 *   loadingMore?: boolean;
 *   error?: string | null;
 *   closed?: boolean;
 *   targetClosed?: boolean;
 *   unavailable?: boolean;
 *   hasMore?: boolean;
 *   canReply?: boolean;
 *   showContext?: boolean;
 *   onLoadMore?: () => void;
 *   onRetry?: () => void;
 *   onCommentChanged?: (comment: any | null, action: 'edit' | 'delete' | 'reply') => void;
 *   accent?: string;
 *   emptyLabel?: string;
 *   closedLabel?: string;
 *   targetClosedLabel?: string;
 * }} props
 */
export function ExchangesCommentList({
  slug,
  context = "EVENT",
  articleId = null,
  photoId = null,
  returnPath = null,
  items,
  loading = false,
  loadingMore = false,
  error = null,
  closed = false,
  targetClosed = false,
  unavailable = false,
  hasMore = false,
  canReply = false,
  showContext = false,
  onLoadMore,
  onRetry,
  onCommentChanged,
  accent = "#0f766e",
  emptyLabel = "Aucun échange pour le moment.",
  closedLabel = "Les échanges sont fermés. Vous pouvez encore consulter les messages publiés.",
  targetClosedLabel = "La discussion est fermée sur cette publication. Vous pouvez encore consulter les messages publiés.",
}) {
  if (unavailable) return null;

  if (loading && (!items || items.length === 0)) {
    return (
      <p
        data-testid="exchanges-loading"
        style={{ margin: "1rem 0 0", color: "#64748b", fontSize: "0.95rem" }}
      >
        Chargement des échanges…
      </p>
    );
  }

  if (error) {
    return (
      <div data-testid="exchanges-error" style={{ margin: "1rem 0 0" }}>
        <p
          role="alert"
          style={{
            margin: 0,
            color: "#b91c1c",
            fontWeight: 650,
            fontSize: "0.95rem",
          }}
        >
          {error}
        </p>
        {typeof onRetry === "function" ? (
          <button
            type="button"
            data-testid="exchanges-retry"
            onClick={() => onRetry()}
            style={{
              marginTop: "0.65rem",
              border: "1px solid rgba(15,23,42,0.12)",
              background: "#fff",
              borderRadius: 999,
              padding: "0.45rem 0.9rem",
              fontSize: "0.84rem",
              fontWeight: 720,
              color: accent,
              cursor: "pointer",
            }}
          >
            Réessayer
          </button>
        ) : null}
      </div>
    );
  }

  const bannerStyle = {
    margin: "0.85rem 0 0",
    padding: "0.75rem 0.9rem",
    borderRadius: 12,
    background: "#f8fafc",
    border: "1px solid rgba(15,23,42,0.06)",
    color: "#475569",
    fontSize: "0.9rem",
    lineHeight: 1.45,
  };

  return (
    <div data-testid="exchanges-comment-list" style={{ minWidth: 0, maxWidth: "100%" }}>
      {closed ? (
        <p data-testid="exchanges-closed-banner" style={bannerStyle}>
          {closedLabel}
        </p>
      ) : null}
      {targetClosed ? (
        <p data-testid="exchanges-target-closed-banner" style={bannerStyle}>
          {targetClosedLabel}
        </p>
      ) : null}

      {!items || items.length === 0 ? (
        <p
          data-testid="exchanges-empty"
          style={{
            margin: "1rem 0 0",
            color: "#64748b",
            fontSize: "0.95rem",
          }}
        >
          {emptyLabel}
        </p>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: "0.85rem 0 0",
            padding: 0,
            display: "grid",
            gap: "0.6rem",
            minWidth: 0,
            maxWidth: "100%",
          }}
        >
          {items.map((item) => (
            <li key={String(item.id)} style={{ minWidth: 0, maxWidth: "100%" }}>
              <ExchangesCommentItem
                comment={item}
                slug={slug}
                context={context}
                articleId={articleId}
                photoId={photoId}
                returnPath={returnPath}
                accent={accent}
                canReply={canReply}
                showContext={showContext}
                onChanged={onCommentChanged}
              />
            </li>
          ))}
        </ul>
      )}

      {hasMore ? (
        <div style={{ marginTop: "1rem" }}>
          <button
            type="button"
            data-testid="exchanges-load-more"
            onClick={() => onLoadMore?.()}
            disabled={loadingMore}
            style={{
              border: "1px solid rgba(15,23,42,0.12)",
              background: "#fff",
              borderRadius: 999,
              padding: "0.65rem 1.15rem",
              fontSize: "0.9rem",
              fontWeight: 720,
              color: "#0f172a",
              cursor: loadingMore ? "wait" : "pointer",
              boxShadow: "0 6px 16px rgba(15,23,42,0.04)",
            }}
          >
            {loadingMore ? "Chargement…" : "Voir plus"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
