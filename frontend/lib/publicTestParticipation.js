/**
 * Helpers UI — participation publique bloquée pendant MODE TEST.
 * Miroir léger de backend/lib/publicTestParticipation.js (pas de crypto ici).
 */

import { API_URL } from "./config.js";

export const PUBLIC_TEST_PARTICIPATION_LOCKED_CODE =
  "PUBLIC_TEST_PARTICIPATION_LOCKED";

export const REHEARSAL_QUERY_PARAM = "reh";

/** Aligné sur backend HEADER_NAME — survivance cross-site si cookie bloqué. */
export const REHEARSAL_HEADER_NAME = "x-avote-reh";

const REHEARSAL_STORAGE_PREFIX = "avote_reh_tok_";

/**
 * @param {{
 *   visibility?: unknown;
 *   isPublic?: unknown;
 *   isLiveConsumed?: unknown;
 *   participationLocked?: unknown;
 * } | null | undefined} eventLike
 */
export function isPublicTestParticipationLocked(eventLike) {
  if (!eventLike) return false;
  if (eventLike.participationLocked === true) return true;
  const vis = String(eventLike.visibility || "")
    .trim()
    .toLowerCase();
  const isPublic =
    eventLike.isPublic === true || vis === "public";
  return isPublic && eventLike.isLiveConsumed === false;
}

/**
 * @param {unknown} iso
 * @returns {string | null}
 */
export function formatPublicTestStartsAt(iso) {
  if (!iso || typeof iso !== "string") return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toLocaleString("fr-FR");
  }
}

/**
 * @param {{ startsAt?: unknown; message?: unknown } | null | undefined} info
 */
export function buildPublicTestWaitingCopy(info = {}) {
  const when = formatPublicTestStartsAt(
    typeof info?.startsAt === "string" ? info.startsAt : null,
  );
  const title = "L’événement n’a pas encore commencé";
  const body = when
    ? `Rendez-vous le ${when}. La participation publique s’ouvrira au lancement en mode réel.`
    : "La participation publique s’ouvrira au lancement en mode réel par l’organisateur.";
  const message =
    typeof info?.message === "string" && info.message.trim()
      ? info.message.trim()
      : body;
  return { title, body, message, startsAtLabel: when };
}

/**
 * Ajoute `?reh=` / `&reh=` à un chemin join/screen.
 * @param {string} path
 * @param {string | null | undefined} token
 */
export function withRehearsalQuery(path, token) {
  const base = String(path || "");
  const t = typeof token === "string" ? token.trim() : "";
  if (!base || !t) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}${REHEARSAL_QUERY_PARAM}=${encodeURIComponent(t)}`;
}

/**
 * Lit le jeton éventuel dans l’URL courante (côté navigateur).
 * @param {string | null | undefined} search
 */
export function readRehearsalTokenFromSearch(search) {
  if (!search || typeof search !== "string") return null;
  try {
    const q = new URLSearchParams(
      search.startsWith("?") ? search : `?${search}`,
    );
    const t = q.get(REHEARSAL_QUERY_PARAM);
    return t && t.trim() ? t.trim() : null;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} slug
 */
export function rehearsalTokenStorageKey(slug) {
  const s = String(slug || "").trim();
  return s ? `${REHEARSAL_STORAGE_PREFIX}${s}` : null;
}

/**
 * Mémorise le jeton après lecture ?reh= (session navigateur, pas httpOnly).
 * @param {unknown} slug
 * @param {unknown} token
 */
export function rememberRehearsalToken(slug, token) {
  if (typeof window === "undefined") return;
  const key = rehearsalTokenStorageKey(slug);
  const t = typeof token === "string" ? token.trim() : "";
  if (!key || !t) return;
  try {
    window.sessionStorage.setItem(key, t);
  } catch {
    /* private mode / quota */
  }
}

/**
 * @param {unknown} slug
 * @returns {string | null}
 */
export function readRememberedRehearsalToken(slug) {
  if (typeof window === "undefined") return null;
  const key = rehearsalTokenStorageKey(slug);
  if (!key) return null;
  try {
    const t = window.sessionStorage.getItem(key);
    return t && t.trim() ? t.trim() : null;
  } catch {
    return null;
  }
}

/**
 * URL (?reh=) prioritaire, puis sessionStorage.
 * @param {unknown} slug
 * @param {string | null | undefined} search
 */
export function resolveRehearsalTokenForSlug(slug, search) {
  const fromUrl = readRehearsalTokenFromSearch(search);
  if (fromUrl) {
    rememberRehearsalToken(slug, fromUrl);
    return fromUrl;
  }
  return readRememberedRehearsalToken(slug);
}

/**
 * @param {unknown} token
 * @returns {Record<string, string>}
 */
export function buildRehearsalAuthHeaders(token) {
  const t = typeof token === "string" ? token.trim() : "";
  if (!t) return {};
  return { [REHEARSAL_HEADER_NAME]: t };
}

/**
 * Init fetch participant : credentials + en-tête répétition.
 * @param {unknown} token
 * @param {RequestInit} [init]
 * @returns {RequestInit}
 */
export function participantFetchInit(token, init = {}) {
  const headers = new Headers(init.headers || undefined);
  const rehHeaders = buildRehearsalAuthHeaders(token);
  for (const [k, v] of Object.entries(rehHeaders)) {
    headers.set(k, v);
  }
  return {
    ...init,
    credentials:
      init.credentials === undefined ? "include" : init.credentials,
    headers,
  };
}

/**
 * Échange ?reh= / sessionStorage → cookie httpOnly (+ strip URL après succès).
 * À appeler avant les premières requêtes qui exigent l’autorisation répétition
 * (projection Screen/OBS, /p, /join). Le header x-avote-reh reste la source
 * de vérité si le cookie cross-site échoue.
 *
 * @param {unknown} slug
 * @returns {Promise<string | null>} jeton résolu, ou null si absent
 */
export async function exchangeRehearsalAccess(slug) {
  if (typeof window === "undefined") return null;
  const s = String(slug || "").trim();
  if (!s) return null;
  const reh = resolveRehearsalTokenForSlug(s, window.location.search);
  if (!reh) return null;
  rememberRehearsalToken(s, reh);
  try {
    const unlockRes = await fetch(
      `${API_URL}/events/slug/${encodeURIComponent(s)}/rehearsal-access`,
      participantFetchInit(reh, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: reh }),
      }),
    );
    if (unlockRes.ok) {
      const url = new URL(window.location.href);
      if (url.searchParams.has(REHEARSAL_QUERY_PARAM)) {
        url.searchParams.delete(REHEARSAL_QUERY_PARAM);
        window.history.replaceState({}, "", url.pathname + url.search);
      }
    }
  } catch {
    /* cookie optionnel — header + sessionStorage tranchent */
  }
  return reh;
}

/**
 * @param {number} status
 * @param {unknown} body
 */
export function isPublicTestLockedHttpResponse(status, body) {
  if (status !== 403) return false;
  if (!body || typeof body !== "object") return false;
  const code = /** @type {{ code?: unknown }} */ (body).code;
  return code === PUBLIC_TEST_PARTICIPATION_LOCKED_CODE;
}
