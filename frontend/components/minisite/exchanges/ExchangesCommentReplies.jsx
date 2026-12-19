"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchExchangesReplies } from "@/lib/exchangesApi";
import { ExchangesCommentItem } from "@/components/minisite/exchanges/ExchangesCommentItem";

/**
 * Réponses d’un commentaire (anciens → récents), pagination cursor.
 * @param {{
 *   slug: string;
 *   parentId: string;
 *   context?: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   returnPath?: string | null;
 *   initialReplyCount?: number;
 *   accent?: string;
 *   enabled?: boolean;
 *   canReply?: boolean;
 *   onChanged?: (comment: any | null, action: 'edit' | 'delete' | 'reply') => void;
 * }} props
 */
export function ExchangesCommentReplies({
  slug,
  parentId,
  context = "EVENT",
  articleId = null,
  photoId = null,
  returnPath = null,
  initialReplyCount = 0,
  accent = "#0f766e",
  enabled = true,
  canReply = false,
  onChanged,
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(/** @type {any[]} */ ([]));
  const [nextCursor, setNextCursor] = useState(/** @type {string | null} */ (null));
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [loaded, setLoaded] = useState(false);
  const reqIdRef = useRef(0);
  const abortRef = useRef(/** @type {AbortController | null} */ (null));

  const loadPage = useCallback(
    async (cursor, { append } = { append: false }) => {
      if (!enabled || !slug || !parentId) return;
      const reqId = ++reqIdRef.current;
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      if (append) setLoadingMore(true);
      else {
        setLoading(true);
        setError(null);
      }
      try {
        const { res, body } = await fetchExchangesReplies(slug, parentId, {
          cursor,
          limit: 20,
          signal: ac.signal,
        });
        if (reqId !== reqIdRef.current) return;
        if (!res.ok || body?.ok === false) {
          setError(
            typeof body?.error === "string"
              ? body.error
              : "Impossible de charger les réponses.",
          );
          if (!append) setItems([]);
          return;
        }
        const pageItems = Array.isArray(body.items) ? body.items : [];
        setItems((prev) => (append ? [...prev, ...pageItems] : pageItems));
        setNextCursor(
          typeof body.nextCursor === "string" && body.nextCursor
            ? body.nextCursor
            : null,
        );
        setLoaded(true);
        setError(null);
      } catch {
        if (ac.signal.aborted || reqId !== reqIdRef.current) return;
        setError("Impossible de charger les réponses.");
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [enabled, slug, parentId],
  );

  useEffect(() => {
    if (!open || !enabled) return undefined;
    if (loaded) return undefined;
    void loadPage(null, { append: false });
    return () => {
      reqIdRef.current += 1;
      abortRef.current?.abort();
    };
  }, [open, enabled, loaded, loadPage]);

  useEffect(() => {
    setOpen(false);
    setItems([]);
    setNextCursor(null);
    setLoaded(false);
    setError(null);
  }, [parentId]);

  const count = Number(initialReplyCount) || 0;
  if (!enabled || count <= 0) return null;

  return (
    <div
      style={{ marginTop: "0.65rem" }}
      data-testid="exchanges-replies"
    >
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{
            border: "none",
            background: "transparent",
            color: accent,
            fontWeight: 700,
            fontSize: "0.86rem",
            cursor: "pointer",
            padding: 0,
          }}
        >
          {count === 1 ? "Voir 1 réponse" : `Voir ${count} réponses`}
        </button>
      ) : (
        <div>
          {loading && items.length === 0 ? (
            <p style={{ margin: 0, color: "#64748b", fontSize: "0.88rem" }}>
              Chargement des réponses…
            </p>
          ) : null}
          {error ? (
            <p role="alert" style={{ margin: 0, color: "#b91c1c", fontSize: "0.88rem" }}>
              {error}
            </p>
          ) : null}
          <ul
            style={{
              listStyle: "none",
              margin: "0.55rem 0 0",
              padding: "0 0 0 0.85rem",
              borderLeft: "2px solid rgba(15,23,42,0.08)",
              display: "grid",
              gap: "0.75rem",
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
                  isReply
                  canReply={false}
                  onChanged={(c, action) => {
                    if (action === "edit" || action === "delete") {
                      setLoaded(false);
                      void loadPage(null, { append: false });
                    }
                    onChanged?.(c, action);
                  }}
                />
              </li>
            ))}
          </ul>
          {nextCursor ? (
            <button
              type="button"
              onClick={() => void loadPage(nextCursor, { append: true })}
              disabled={loadingMore}
              style={{
                marginTop: "0.55rem",
                border: "1px solid rgba(15,23,42,0.12)",
                background: "#fff",
                borderRadius: 999,
                padding: "0.4rem 0.85rem",
                fontSize: "0.82rem",
                fontWeight: 700,
                color: "#334155",
                cursor: loadingMore ? "wait" : "pointer",
              }}
            >
              {loadingMore ? "Chargement…" : "Voir plus de réponses"}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
