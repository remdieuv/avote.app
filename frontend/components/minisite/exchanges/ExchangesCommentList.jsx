"use client";

import { ExchangesCommentItem } from "@/components/minisite/exchanges/ExchangesCommentItem";

/**
 * Liste paginée + états loading / empty / error / closed / unavailable.
 * Pas de bouton Publier (EE.3).
 * @param {{
 *   slug: string;
 *   items: any[];
 *   loading?: boolean;
 *   loadingMore?: boolean;
 *   error?: string | null;
 *   closed?: boolean;
 *   unavailable?: boolean;
 *   hasMore?: boolean;
 *   onLoadMore?: () => void;
 *   accent?: string;
 *   emptyLabel?: string;
 *   closedLabel?: string;
 * }} props
 */
export function ExchangesCommentList({
  slug,
  items,
  loading = false,
  loadingMore = false,
  error = null,
  closed = false,
  unavailable = false,
  hasMore = false,
  onLoadMore,
  accent = "#0f766e",
  emptyLabel = "Aucun échange pour le moment.",
  closedLabel = "Les échanges sont fermés. Vous pouvez encore consulter les messages publiés.",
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
      <p
        role="alert"
        data-testid="exchanges-error"
        style={{
          margin: "1rem 0 0",
          color: "#b91c1c",
          fontWeight: 650,
          fontSize: "0.95rem",
        }}
      >
        {error}
      </p>
    );
  }

  return (
    <div data-testid="exchanges-comment-list">
      {closed ? (
        <p
          data-testid="exchanges-closed-banner"
          style={{
            margin: "0.85rem 0 0",
            padding: "0.75rem 0.9rem",
            borderRadius: 12,
            background: "#f8fafc",
            border: "1px solid rgba(15,23,42,0.06)",
            color: "#475569",
            fontSize: "0.9rem",
            lineHeight: 1.45,
          }}
        >
          {closedLabel}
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
            margin: "1rem 0 0",
            padding: 0,
            display: "grid",
            gap: "0.75rem",
          }}
        >
          {items.map((item) => (
            <li key={String(item.id)}>
              <ExchangesCommentItem
                comment={item}
                slug={slug}
                accent={accent}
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
