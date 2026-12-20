/**
 * V1C.3.01B — niveaux d’intervention administrative.
 * Lecture : pas de confirmation. Sensible et critique : confirmation + motif.
 */

const REASON_MIN = 3;
const REASON_MAX = 240;

/**
 * @param {unknown} value
 */
function cleanReason(value) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, REASON_MAX);
}

/**
 * @param {Record<string, unknown> | null | undefined} body
 */
function parseSensitiveIntervention(body) {
  const src = body && typeof body === "object" ? body : {};
  if (src.confirm !== true) {
    return { ok: false, status: 400, error: "Confirmation explicite requise.", code: "CONFIRM_REQUIRED" };
  }
  const reason = cleanReason(src.reason);
  if (reason.length < REASON_MIN) {
    return { ok: false, status: 400, error: "Motif obligatoire.", code: "REASON_REQUIRED" };
  }
  return { ok: true, reason };
}

/**
 * @param {Record<string, unknown> | null | undefined} body
 */
function parseCriticalIntervention(body) {
  const sensitive = parseSensitiveIntervention(body);
  if (!sensitive.ok) return sensitive;
  const src = body && typeof body === "object" ? body : {};
  const password = typeof src.password === "string" ? src.password : "";
  const totp = typeof src.totp === "string" ? src.totp.trim() : "";
  if (!password && !totp) {
    return {
      ok: false,
      status: 401,
      error: "Réauthentification requise.",
      code: "REAUTH_REQUIRED",
    };
  }
  return {
    ok: true,
    reason: sensitive.reason,
    password,
    totp,
    acknowledgeActiveEvents: src.acknowledgeActiveEvents === true,
  };
}

module.exports = {
  parseSensitiveIntervention,
  parseCriticalIntervention,
  REASON_MIN,
};
