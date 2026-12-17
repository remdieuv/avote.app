/**
 * EE.4 — clients HTTP organisateur (config + modération).
 * Ne lit aucune variable d’environnement frontend.
 */

import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * @param {string} eventId
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function fetchExchangesOrgaSettings(eventId, opts = {}) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/exchanges-settings`,
    { cache: "no-store", signal: opts.signal },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {Record<string, unknown>} payload
 */
export async function patchExchangesOrgaSettings(eventId, payload) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/exchanges-settings`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {{
 *   status?: string;
 *   context?: string;
 *   reported?: boolean;
 *   q?: string;
 *   cursor?: string | null;
 *   limit?: number;
 *   signal?: AbortSignal;
 * }} opts
 */
export async function fetchOrgaModerationComments(eventId, opts = {}) {
  const params = new URLSearchParams();
  if (opts.status) params.set("status", opts.status);
  if (opts.context) params.set("context", opts.context);
  if (opts.reported) params.set("reported", "1");
  if (opts.q) params.set("q", opts.q);
  if (opts.cursor) params.set("cursor", opts.cursor);
  if (opts.limit != null) params.set("limit", String(opts.limit));
  const qs = params.toString();
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comments/moderation${qs ? `?${qs}` : ""}`,
    { cache: "no-store", signal: opts.signal },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function fetchOrgaModerationCounters(eventId, opts = {}) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comments/moderation/counters`,
    { cache: "no-store", signal: opts.signal },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {string} commentId
 * @param {'approve'|'reject'|'hide'|'restore'|'moderate-delete'} action
 * @param {{ reason?: string }} [payload]
 */
export async function postOrgaModerationAction(
  eventId,
  commentId,
  action,
  payload = {},
) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comments/${encodeURIComponent(commentId)}/${action}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {string} commentId
 * @param {boolean} pin
 */
export async function postOrgaPin(eventId, commentId, pin) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comments/${encodeURIComponent(commentId)}/${pin ? "pin" : "unpin"}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function fetchOrgaCommentBlocks(eventId, opts = {}) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comment-blocks`,
    { cache: "no-store", signal: opts.signal },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {{ userId: string; reason?: string }} payload
 */
export async function postOrgaCommentBlock(eventId, payload) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comment-blocks`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {string} userId
 */
export async function deleteOrgaCommentBlock(eventId, userId) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comment-blocks/${encodeURIComponent(userId)}`,
    { method: "DELETE" },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {string} commentId
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function fetchOrgaCommentReports(eventId, commentId, opts = {}) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comments/${encodeURIComponent(commentId)}/reports`,
    { cache: "no-store", signal: opts.signal },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {string} reportId
 * @param {'REVIEWED'|'DISMISSED'} status
 */
export async function postOrgaReportReview(eventId, reportId, status) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comment-reports/${encodeURIComponent(reportId)}/review`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {{
 *   body: string;
 *   context?: string;
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   asOfficial?: boolean;
 * }} payload
 */
export async function postOrgaOfficialComment(eventId, payload) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comments/official`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {string} commentId
 * @param {{ body: string; asOfficial?: boolean }} payload
 */
export async function postOrgaOfficialReply(eventId, commentId, payload) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/comments/${encodeURIComponent(commentId)}/official-reply`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {string} articleId
 * @param {boolean} commentsClosed
 */
export async function patchArticleCommentsClosed(
  eventId,
  articleId,
  commentsClosed,
) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(articleId)}/comments-closed`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentsClosed }),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/**
 * @param {string} eventId
 * @param {string} photoId
 * @param {boolean} commentsClosed
 */
export async function patchPhotoCommentsClosed(eventId, photoId, commentsClosed) {
  const res = await adminFetch(
    `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/landing/photos/${encodeURIComponent(photoId)}/comments-closed`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentsClosed }),
    },
  );
  const body = await res.json().catch(() => ({}));
  return { res, body };
}
