/**
 * EE.5 — API modération plateforme (admin-internal).
 * Ne lit aucune variable d’environnement frontend.
 */
import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * @param {string} path
 * @param {RequestInit} [init]
 */
async function modFetch(path, init) {
  const res = await adminFetch(`${apiBaseBrowser()}${path}`, init);
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

export async function fetchContributionReports(query = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v == null || v === "") continue;
    qs.set(k, String(v));
  }
  const suffix = qs.toString() ? `?${qs}` : "";
  return modFetch(`/internal/moderation/contribution-reports${suffix}`);
}

export async function fetchModerationAvailability() {
  return modFetch("/internal/moderation/availability");
}

export async function fetchModerationCounters() {
  return modFetch("/internal/moderation/counters");
}

/**
 * @param {Record<string, string | number | boolean | undefined | null>} [query]
 */
export async function fetchModerationComments(query = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    qs.set(k, String(v));
  }
  const suffix = qs.toString() ? `?${qs}` : "";
  return modFetch(`/internal/moderation/comments${suffix}`);
}

/**
 * @param {string} commentId
 * @param {'HIDE'|'RESTORE'|'DELETE'} action
 * @param {{ reason?: string; notify?: boolean }} [payload]
 */
export async function moderatePlatformComment(commentId, action, payload = {}) {
  return modFetch(
    `/internal/moderation/comments/${encodeURIComponent(commentId)}/${action.toLowerCase()}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

/**
 * @param {Record<string, string | number | undefined | null>} [query]
 */
export async function fetchOrdinaryReports(query = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    qs.set(k, String(v));
  }
  const suffix = qs.toString() ? `?${qs}` : "";
  return modFetch(`/internal/moderation/reports${suffix}`);
}

export async function fetchSuspendedUsers(query = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    qs.set(k, String(v));
  }
  const suffix = qs.toString() ? `?${qs}` : "";
  return modFetch(`/internal/moderation/suspended-users${suffix}`);
}

/**
 * @param {string} userId
 * @param {{ reason: string; notify?: boolean }} payload
 */
export async function suspendContributions(userId, payload) {
  return modFetch(
    `/internal/users/${encodeURIComponent(userId)}/contributions-suspend`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

/**
 * @param {string} userId
 * @param {{ reason?: string; notify?: boolean }} [payload]
 */
export async function unsuspendContributions(userId, payload = {}) {
  return modFetch(
    `/internal/users/${encodeURIComponent(userId)}/contributions-unsuspend`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

/**
 * @param {string} eventId
 * @param {{ scope: string; mode?: 'CLOSED'|'OFF'; reason: string; notify?: boolean }} payload
 */
export async function restrictEventExchanges(eventId, payload) {
  return modFetch(
    `/internal/moderation/events/${encodeURIComponent(eventId)}/restrict-exchanges`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

/**
 * @param {string} eventId
 * @param {{ reason?: string; notify?: boolean }} [payload]
 */
export async function liftEventExchangesRestriction(eventId, payload = {}) {
  return modFetch(
    `/internal/moderation/events/${encodeURIComponent(eventId)}/lift-exchanges-restriction`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export async function fetchIllicitReports(query = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    qs.set(k, String(v));
  }
  const suffix = qs.toString() ? `?${qs}` : "";
  return modFetch(`/internal/moderation/illicit-reports${suffix}`);
}

/**
 * @param {string} reportId
 */
export async function fetchIllicitReport(reportId) {
  return modFetch(
    `/internal/moderation/illicit-reports/${encodeURIComponent(reportId)}`,
  );
}

/**
 * @param {string} reportId
 * @param {{ status: string; decisionNotes?: string; notify?: boolean }} payload
 */
export async function updateIllicitReport(reportId, payload) {
  return modFetch(
    `/internal/moderation/illicit-reports/${encodeURIComponent(reportId)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export async function fetchAppeals(query = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    qs.set(k, String(v));
  }
  const suffix = qs.toString() ? `?${qs}` : "";
  return modFetch(`/internal/moderation/appeals${suffix}`);
}

/**
 * @param {string} appealId
 * @param {{ status: string; finalDecisionNote: string; notify?: boolean; applyRemediation?: boolean }} payload
 */
export async function reviewAppeal(appealId, payload) {
  return modFetch(
    `/internal/moderation/appeals/${encodeURIComponent(appealId)}/review`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export async function fetchRetentionSimulation() {
  return modFetch("/internal/moderation/retention-simulation");
}

export async function fetchEventModerationContents(eventId) {
  return modFetch(
    `/internal/moderation/events/${encodeURIComponent(eventId)}/contents`,
  );
}

export async function unpublishEventAdmin(eventId, payload) {
  return modFetch(
    `/internal/moderation/events/${encodeURIComponent(eventId)}/unpublish`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export async function hideArticleAdmin(articleId, payload) {
  return modFetch(
    `/internal/moderation/articles/${encodeURIComponent(articleId)}/hide`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export async function hideMessageAdmin(messageId, payload) {
  return modFetch(
    `/internal/moderation/messages/${encodeURIComponent(messageId)}/hide`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export async function hidePhotoAdmin(photoId, payload) {
  return modFetch(
    `/internal/moderation/photos/${encodeURIComponent(photoId)}/hide`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export async function hideContributionAdmin(contributionId, payload) {
  return modFetch(
    `/internal/moderation/contributions/${encodeURIComponent(contributionId)}/hide`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
}

export async function hideWordTermAdmin(payload) {
  return modFetch("/internal/moderation/word-terms/hide", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

/**
 * Signalement illicite public (sans auth).
 * @param {Record<string, unknown>} payload
 */
export async function submitIllicitContentReport(payload) {
  const res = await fetch(`${apiBaseBrowser()}/public/illicit-content-reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    credentials: "include",
  });
  const body = await res.json().catch(() => ({}));
  return { res, body };
}
