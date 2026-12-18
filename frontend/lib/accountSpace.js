/**
 * V1B Lot 1 — préférence de navigation Participant / Organisateur.
 * Aucun droit n’est dérivé de cette valeur.
 */

export const SPACE_PARTICIPANT = "PARTICIPANT";
export const SPACE_ORGANIZER = "ORGANIZER";

export const PARTICIPANT_HOME_HREF = "/participant";
export const ORGANIZER_HOME_HREF = "/admin/events";
export const ORGANIZER_SPACE_HREF = "/admin/account";

/**
 * @param {unknown} raw
 * @returns {"PARTICIPANT" | "ORGANIZER"}
 */
export function normalizePreferredSpace(raw) {
  const v = String(raw || "")
    .trim()
    .toUpperCase();
  if (v === SPACE_PARTICIPANT || v === "PARTICIPANT") return SPACE_PARTICIPANT;
  return SPACE_ORGANIZER;
}

/**
 * @param {unknown} space
 * @returns {boolean}
 */
export function isParticipantSpace(space) {
  return normalizePreferredSpace(space) === SPACE_PARTICIPANT;
}

/**
 * Accueil après connexion / inscription sans `next` explicite.
 * Les parcours contextuels (`next`) restent prioritaires.
 * @param {unknown} space
 */
export function defaultHomeHrefForSpace(space) {
  return isParticipantSpace(space)
    ? PARTICIPANT_HOME_HREF
    : ORGANIZER_HOME_HREF;
}

/**
 * Destination du basculement d’espace.
 * @param {unknown} space
 */
export function spaceSwitchHref(space) {
  return isParticipantSpace(space)
    ? PARTICIPANT_HOME_HREF
    : ORGANIZER_SPACE_HREF;
}

/**
 * Conserve les redirections d’auth existantes (`next` interne).
 * @param {unknown} nextRaw
 * @param {unknown} space
 */
export function resolvePostAuthPath(nextRaw, space) {
  if (
    typeof nextRaw === "string" &&
    nextRaw.startsWith("/") &&
    !nextRaw.startsWith("//")
  ) {
    return nextRaw;
  }
  return defaultHomeHrefForSpace(space);
}
