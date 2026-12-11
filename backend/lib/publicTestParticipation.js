/**
 * Barrière participation pour événements PUBLIC encore en MODE TEST.
 *
 * Objectif produit :
 * - PUBLIC + TEST peut rester visible (annuaire / mini-site / promo).
 * - Les visiteurs publics ne rejoignent pas, ne votent pas, ne voient pas
 *   les résultats de répétition (y compris via URL directe).
 * - Les répétitions orga restent possibles via un lien dédié (?reh=… /
 *   cookie), sans compte obligatoire.
 * - Au passage RÉEL (isLiveConsumed=true), la barrière tombe.
 *
 * Ne modifie pas le mode TEST lui-même (isLiveConsumed / start-real / masques).
 * Les événements PRIVATE ne sont pas concernés (lien /join = accès).
 */

const crypto = require("crypto");
const { isEventPublic } = require("./eventVisibility");

const ERROR_CODE = "PUBLIC_TEST_PARTICIPATION_LOCKED";
const QUERY_PARAM = "reh";
const COOKIE_PREFIX = "avote_reh_";
const COOKIE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
const HEADER_NAME = "x-avote-reh";

/**
 * @param {{ visibility?: unknown; isLiveConsumed?: unknown } | null | undefined} event
 */
function isPublicTestParticipationLocked(event) {
  if (!event) return false;
  return isEventPublic(event.visibility) && event.isLiveConsumed === false;
}

function getRehearsalSecret() {
  const s = process.env.JWT_SECRET;
  if (typeof s === "string" && s.length >= 16) return s;
  return "avote-dev-share-secret";
}

/**
 * @param {unknown} eventId
 * @returns {string | null}
 */
function buildRehearsalAccessToken(eventId) {
  const id = String(eventId || "").trim();
  if (!id) return null;
  const body = Buffer.from(
    JSON.stringify({ eid: id, p: "reh" }),
    "utf8",
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getRehearsalSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

/**
 * @param {unknown} eventId
 * @param {unknown} token
 */
function verifyRehearsalAccessToken(eventId, token) {
  const id = String(eventId || "").trim();
  const raw = typeof token === "string" ? token.trim() : "";
  if (!id || !raw || !raw.includes(".")) return false;
  const expected = buildRehearsalAccessToken(id);
  if (!expected) return false;
  try {
    const a = Buffer.from(raw);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * @param {unknown} eventId
 */
function cookieNameForEvent(eventId) {
  const h = crypto
    .createHash("sha256")
    .update(String(eventId || ""))
    .digest("hex")
    .slice(0, 16);
  return `${COOKIE_PREFIX}${h}`;
}

/**
 * @param {import("express").Request | null | undefined} req
 * @param {unknown} eventId
 */
function readRehearsalGrantFromRequest(req, eventId) {
  if (!req || !eventId) return false;
  const name = cookieNameForEvent(eventId);
  const fromCookie =
    req.cookies && typeof req.cookies[name] === "string"
      ? req.cookies[name]
      : "";
  if (fromCookie && verifyRehearsalAccessToken(eventId, fromCookie)) {
    return true;
  }
  const q =
    req.query && typeof req.query[QUERY_PARAM] === "string"
      ? req.query[QUERY_PARAM]
      : "";
  if (q && verifyRehearsalAccessToken(eventId, q)) return true;
  const headerRaw = req.headers?.[HEADER_NAME];
  const h = typeof headerRaw === "string" ? headerRaw.trim() : "";
  if (h && verifyRehearsalAccessToken(eventId, h)) return true;
  return false;
}

/**
 * @param {import("express").Response} res
 * @param {unknown} eventId
 */
function setRehearsalGrantCookie(res, eventId) {
  const token = buildRehearsalAccessToken(eventId);
  if (!token || !res) return null;
  const secure = process.env.NODE_ENV === "production";
  /**
   * Prod : front Vercel (www) → API Railway (autre site). SameSite=Lax
   * n’envoie pas le cookie sur les fetch XHR cross-site → 403 après
   * échange ?reh=. SameSite=None; Secure est requis pour ce flux.
   * Local HTTP : Lax (None exige Secure).
   */
  res.cookie(cookieNameForEvent(eventId), token, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_MS,
  });
  return token;
}

/**
 * @param {{
 *   event?: { visibility?: unknown; isLiveConsumed?: unknown; userId?: string | null } | null;
 *   userId?: string | null;
 *   hasRehearsalGrant?: boolean;
 * }} args
 */
function evaluatePublicTestParticipationAccess(args = {}) {
  const event = args.event;
  if (!isPublicTestParticipationLocked(event)) {
    return { locked: false, allowed: true, code: null, message: null };
  }
  const uid =
    typeof args.userId === "string" && args.userId.trim()
      ? args.userId.trim()
      : "";
  const isOwner = Boolean(uid && event?.userId && event.userId === uid);
  if (isOwner || args.hasRehearsalGrant === true) {
    return { locked: true, allowed: true, code: null, message: null };
  }
  return {
    locked: true,
    allowed: false,
    code: ERROR_CODE,
    message:
      "L’événement n’a pas encore commencé. La participation publique ouvrira au passage en mode réel.",
  };
}

/**
 * Payload d’attente pour hubs publics (join / participer / résultats).
 * @param {{
 *   slug?: string;
 *   startsAt?: Date | string | null;
 *   title?: string | null;
 * }} event
 * @param {{ message?: string | null }} [extra]
 */
function buildPublicTestWaitingPayload(event, extra = {}) {
  const startsAt =
    event?.startsAt instanceof Date
      ? event.startsAt.toISOString()
      : event?.startsAt
        ? new Date(event.startsAt).toISOString()
        : null;
  const startsAtValid =
    startsAt && !Number.isNaN(new Date(startsAt).getTime()) ? startsAt : null;
  return {
    participationLocked: true,
    code: ERROR_CODE,
    message:
      typeof extra.message === "string" && extra.message.trim()
        ? extra.message.trim()
        : "L’événement n’a pas encore commencé. La participation publique ouvrira au passage en mode réel.",
    startsAt: startsAtValid,
    isLiveConsumed: false,
    isPublic: true,
    slug: typeof event?.slug === "string" ? event.slug : undefined,
    title:
      typeof event?.title === "string" && event.title.trim()
        ? event.title.trim()
        : undefined,
  };
}

/**
 * Champs API stables à exposer sur les payloads publics / owner.
 * @param {{
 *   visibility?: unknown;
 *   isLiveConsumed?: unknown;
 *   startsAt?: Date | string | null;
 *   id?: string;
 *   slug?: string;
 * }} event
 * @param {{ allowed?: boolean; includeToken?: boolean }} [opts]
 */
function publicTestParticipationApiFields(event, opts = {}) {
  const locked = isPublicTestParticipationLocked(event);
  const startsAt =
    event?.startsAt instanceof Date
      ? event.startsAt.toISOString()
      : event?.startsAt
        ? new Date(event.startsAt).toISOString()
        : null;
  /** @type {Record<string, unknown>} */
  const out = {
    isLiveConsumed: event?.isLiveConsumed === true,
    participationLocked: locked && opts.allowed !== true,
    startsAt:
      startsAt && !Number.isNaN(new Date(startsAt).getTime()) ? startsAt : null,
  };
  if (opts.includeToken === true && locked && event?.id) {
    const token = buildRehearsalAccessToken(event.id);
    out.rehearsalAccessToken = token;
    if (token && typeof event.slug === "string" && event.slug.trim()) {
      out.rehearsalJoinPath = `/join/${encodeURIComponent(event.slug.trim())}?${QUERY_PARAM}=${encodeURIComponent(token)}`;
    }
  }
  return out;
}

/**
 * Append `?reh=` (or `&reh=`) when a token is provided.
 * @param {string} path
 * @param {string | null | undefined} token
 */
function withRehearsalQuery(path, token) {
  const base = String(path || "");
  const t = typeof token === "string" ? token.trim() : "";
  if (!base || !t) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}${QUERY_PARAM}=${encodeURIComponent(t)}`;
}

module.exports = {
  ERROR_CODE,
  QUERY_PARAM,
  COOKIE_PREFIX,
  HEADER_NAME,
  isPublicTestParticipationLocked,
  buildRehearsalAccessToken,
  verifyRehearsalAccessToken,
  cookieNameForEvent,
  readRehearsalGrantFromRequest,
  setRehearsalGrantCookie,
  evaluatePublicTestParticipationAccess,
  buildPublicTestWaitingPayload,
  publicTestParticipationApiFields,
  withRehearsalQuery,
};
