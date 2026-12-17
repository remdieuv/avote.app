/**
 * EE.2 — clients HTTP commentaires (lecture seule).
 * Pas de publish / reply / edit / delete / report (EE.3).
 */

import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * @param {string} slug
 * @param {{
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   cursor?: string | null;
 *   limit?: number;
 *   variant?: 'default' | 'latest';
 *   signal?: AbortSignal;
 * }} opts
 */
export async function fetchExchangesComments(slug, opts) {
  const params = new URLSearchParams();
  params.set("context", opts.context);
  if (opts.articleId) params.set("articleId", opts.articleId);
  if (opts.photoId) params.set("photoId", opts.photoId);
  if (opts.cursor) params.set("cursor", opts.cursor);
  if (opts.limit != null) params.set("limit", String(opts.limit));
  if (opts.variant === "latest") params.set("variant", "latest");

  const res = await adminFetch(
    `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/comments?${params.toString()}`,
    { cache: "no-store", signal: opts.signal },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} slug
 * @param {string} commentId
 * @param {{
 *   cursor?: string | null;
 *   limit?: number;
 *   signal?: AbortSignal;
 * }} opts
 */
export async function fetchExchangesReplies(slug, commentId, opts = {}) {
  const params = new URLSearchParams();
  if (opts.cursor) params.set("cursor", opts.cursor);
  if (opts.limit != null) params.set("limit", String(opts.limit));
  const qs = params.toString();
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}/replies${qs ? `?${qs}` : ""}`,
    { cache: "no-store", signal: opts.signal },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}
