/**
 * Helpers UI — participation publique bloquée pendant MODE TEST.
 * Miroir léger de backend/lib/publicTestParticipation.js (pas de crypto ici).
 */

export const PUBLIC_TEST_PARTICIPATION_LOCKED_CODE =
  "PUBLIC_TEST_PARTICIPATION_LOCKED";

export const REHEARSAL_QUERY_PARAM = "reh";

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
