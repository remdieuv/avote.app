/**
 * EE.3 — clients HTTP commentaires (lecture EE.2 + écriture participant).
 */

import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * @param {string} slug
 * @param {{
 *   signal?: AbortSignal;
 * }} [opts]
 */
export async function fetchExchangesCommentCounts(slug, opts = {}) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/comments/counts`,
    { cache: "no-store", signal: opts.signal },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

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

/**
 * @param {string} slug
 * @param {{
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   body: string;
 *   honeypot?: string;
 * }} payload
 */
export async function publishExchangesComment(slug, payload) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        context: payload.context,
        articleId: payload.articleId || undefined,
        photoId: payload.photoId || undefined,
        body: payload.body,
        website: payload.honeypot || "",
        asOfficial: false,
      }),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} slug
 * @param {string} commentId
 * @param {{ body: string; honeypot?: string }} payload
 */
export async function replyExchangesComment(slug, commentId, payload) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}/replies`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body: payload.body,
        website: payload.honeypot || "",
        asOfficial: false,
      }),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} slug
 * @param {string} commentId
 * @param {{ body: string }} payload
 */
export async function editExchangesComment(slug, commentId, payload) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: payload.body }),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} slug
 * @param {string} commentId
 */
export async function deleteExchangesComment(slug, commentId) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}`,
    { method: "DELETE" },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} slug
 * @param {string} commentId
 * @param {{ reason: string }} payload
 */
export async function reportExchangesComment(slug, commentId, payload) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}/report`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: payload.reason }),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/** @param {{ signal?: AbortSignal }} [opts] */
export async function fetchContributionRules(opts = {}) {
  const res = await adminFetch(`${apiBaseBrowser()}/me/contribution-rules`, {
    cache: "no-store",
    signal: opts.signal,
  });
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/** @param {{ version: string }} payload */
export async function acceptContributionRules(payload) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/me/contribution-rules/accept`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: payload.version }),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/** @param {{ signal?: AbortSignal }} [opts] */
export async function fetchPublicIdentity(opts = {}) {
  const res = await adminFetch(`${apiBaseBrowser()}/me/public-identity`, {
    cache: "no-store",
    signal: opts.signal,
  });
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/** @param {{ publicDisplayName: string }} payload */
export async function updatePublicIdentity(payload) {
  const res = await adminFetch(`${apiBaseBrowser()}/me/public-identity`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicDisplayName: payload.publicDisplayName }),
  });
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

export async function requestEmailVerification() {
  const res = await adminFetch(
    `${apiBaseBrowser()}/auth/email/request-verification`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}
