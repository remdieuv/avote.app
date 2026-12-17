"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchExchangesComments } from "@/lib/exchangesApi";

/**
 * Charge une discussion paginée avec garde anti-race (contexte / cible).
 * Pas de polling / soft-refresh.
 *
 * @param {{
 *   slug: string;
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   enabled?: boolean;
 *   limit?: number;
 * }} opts
 */
export function useExchangesComments({
  slug,
  context,
  articleId = null,
  photoId = null,
  enabled = true,
  limit = 20,
}) {
  const [items, setItems] = useState(/** @type {any[]} */ ([]));
  const [nextCursor, setNextCursor] = useState(/** @type {string | null} */ (null));
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [closed, setClosed] = useState(false);
  const [targetClosed, setTargetClosed] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const reqIdRef = useRef(0);
  const abortRef = useRef(/** @type {AbortController | null} */ (null));

  const targetKey = `${slug}|${context}|${articleId || ""}|${photoId || ""}`;

  const loadPage = useCallback(
    async (cursor, { append } = { append: false }) => {
      if (!enabled || !slug) return;
      const reqId = ++reqIdRef.current;
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;

      if (append) setLoadingMore(true);
      else {
        setLoading(true);
        setError(null);
        setUnavailable(false);
      }

      try {
        const { res, body } = await fetchExchangesComments(slug, {
          context,
          articleId,
          photoId,
          cursor,
          limit,
          signal: ac.signal,
        });
        if (reqId !== reqIdRef.current) return;

        if (res.status === 401 && body?.code === "INVITE_REQUIRED") {
          window.location.replace(
            body.invitePath || `/invite/${encodeURIComponent(slug)}`,
          );
          return;
        }

        if (
          res.status === 403 &&
          body?.code === "EXCHANGES_RUNTIME_DISABLED"
        ) {
          setUnavailable(true);
          setItems([]);
          setNextCursor(null);
          setClosed(false);
          setTargetClosed(false);
          setError(null);
          return;
        }

        if (
          res.status === 404 &&
          (body?.code === "EXCHANGES_OFF" ||
            body?.code === "ARTICLE_NOT_PUBLIC" ||
            body?.code === "ARTICLE_NOT_FOUND" ||
            body?.code === "PHOTO_NOT_FOUND")
        ) {
          setUnavailable(true);
          setItems([]);
          setNextCursor(null);
          setClosed(false);
          setTargetClosed(false);
          setError(null);
          return;
        }

        if (!res.ok || body?.ok === false) {
          setError(
            typeof body?.error === "string"
              ? body.error
              : "Impossible de charger les échanges.",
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
        const mode =
          body?.settings &&
          typeof body.settings === "object" &&
          context === "EVENT"
            ? String(body.settings.exchangesGeneralMode || "")
            : body?.settings && typeof body.settings === "object"
              ? String(body.settings.exchangesJournalMode || "")
              : "";
        setClosed(mode.toUpperCase() === "CLOSED");
        setTargetClosed(body?.targetCommentsClosed === true);
        setError(null);
        setUnavailable(false);
      } catch (e) {
        if (ac.signal.aborted || reqId !== reqIdRef.current) return;
        setError("Impossible de charger les échanges.");
        if (!append) setItems([]);
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [enabled, slug, context, articleId, photoId, limit],
  );

  useEffect(() => {
    if (!enabled) {
      setItems([]);
      setNextCursor(null);
      setError(null);
      setLoading(false);
      setClosed(false);
      setTargetClosed(false);
      setUnavailable(false);
      return undefined;
    }
    void loadPage(null, { append: false });
    return () => {
      reqIdRef.current += 1;
      abortRef.current?.abort();
    };
  }, [enabled, targetKey, loadPage]);

  const loadMore = useCallback(() => {
    if (!nextCursor || loadingMore || loading) return;
    void loadPage(nextCursor, { append: true });
  }, [nextCursor, loadingMore, loading, loadPage]);

  const retry = useCallback(() => {
    void loadPage(null, { append: false });
  }, [loadPage]);

  /** Actualisation ciblée de la discussion (après publish / edit). */
  const refresh = useCallback(() => {
    void loadPage(null, { append: false });
  }, [loadPage]);

  /**
   * Insère ou remplace un commentaire racine publié.
   * Ignore PENDING (non public).
   * @param {any} comment
   */
  const upsertRootComment = useCallback((comment) => {
    if (!comment || typeof comment !== "object") return;
    const status = String(comment.status || "");
    if (status === "PENDING") return;
    if (status !== "PUBLISHED" && status !== "DELETED") return;
    const id = String(comment.id || "");
    if (!id) return;
    setItems((prev) => {
      const idx = prev.findIndex((c) => String(c?.id) === id);
      if (idx >= 0) {
        const next = prev.slice();
        next[idx] = { ...prev[idx], ...comment };
        return next;
      }
      // Racines : plus récents en tête (hors épinglés — le serveur trie au refresh).
      return [comment, ...prev];
    });
  }, []);

  /**
   * @param {string} commentId
   * @param {any | null} comment
   */
  const replaceComment = useCallback((commentId, comment) => {
    const id = String(commentId || "");
    if (!id) return;
    setItems((prev) => {
      if (comment == null) {
        return prev.filter((c) => String(c?.id) !== id);
      }
      const status = String(comment.status || "");
      if (status === "PENDING") {
        return prev.filter((c) => String(c?.id) !== id);
      }
      return prev.map((c) => (String(c?.id) === id ? { ...c, ...comment } : c));
    });
  }, []);

  return {
    items,
    nextCursor,
    loading,
    loadingMore,
    error,
    closed,
    targetClosed,
    unavailable,
    loadMore,
    retry,
    refresh,
    upsertRootComment,
    replaceComment,
    hasMore: Boolean(nextCursor),
  };
}
