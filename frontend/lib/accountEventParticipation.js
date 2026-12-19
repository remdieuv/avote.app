/**
 * V1B Lot 2.1 — enregistrement compte après un vote accepté.
 * Appel indépendant du POST de vote. Mémoire de session uniquement après succès serveur.
 */

import { adminFetch, apiBaseBrowser } from "./config.js";

const STORAGE_PREFIX = "avote:participation-recorded:";

/**
 * @param {unknown} userId
 * @param {unknown} eventId
 */
export function participationRecordedStorageKey(userId, eventId) {
  const uid = typeof userId === "string" ? userId.trim() : "";
  const eid = typeof eventId === "string" ? eventId.trim() : "";
  if (!uid || !eid) return "";
  return `${STORAGE_PREFIX}${uid}:${eid}`;
}

/**
 * @param {unknown} userId
 * @param {unknown} eventId
 */
export function hasRecordedAccountParticipation(userId, eventId) {
  const key = participationRecordedStorageKey(userId, eventId);
  if (!key || typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/**
 * Mémorise un succès déjà confirmé par le serveur. Un échec n’appelle jamais ceci.
 * @param {unknown} userId
 * @param {unknown} eventId
 */
export function markAccountParticipationRecorded(userId, eventId) {
  const key = participationRecordedStorageKey(userId, eventId);
  if (!key || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, "1");
  } catch {
    // ignore
  }
}

/**
 * Après HTTP 200 du vote : enregistre la participation si le compte est connecté.
 * Ne bloque pas le vote. N’utilise pas la mémoire pour d’anciens votes.
 *
 * @param {{
 *   isAuthed?: boolean;
 *   userId?: string | null;
 *   pollId?: unknown;
 *   voterSessionId?: unknown;
 *   eventId?: unknown;
 * }} input
 * @returns {Promise<boolean>} true seulement si le serveur a confirmé l’enregistrement
 */
export async function recordAccountParticipationAfterAcceptedVote(input = {}) {
  if (!input.isAuthed) return false;

  const pollId = typeof input.pollId === "string" ? input.pollId.trim() : "";
  const voterSessionId =
    typeof input.voterSessionId === "string" ? input.voterSessionId.trim() : "";
  if (!pollId || !voterSessionId) return false;

  const userId =
    typeof input.userId === "string" && input.userId.trim()
      ? input.userId.trim()
      : "";
  const knownEventId =
    typeof input.eventId === "string" ? input.eventId.trim() : "";
  if (
    userId &&
    knownEventId &&
    hasRecordedAccountParticipation(userId, knownEventId)
  ) {
    return true;
  }

  try {
    const res = await adminFetch(`${apiBaseBrowser()}/me/participations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pollId, voterSessionId }),
    });
    if (!res.ok) return false;
    const body = await res.json().catch(() => ({}));
    const recordedEventId =
      typeof body?.eventId === "string" && body.eventId.trim()
        ? body.eventId.trim()
        : knownEventId;
    if (userId && recordedEventId) {
      markAccountParticipationRecorded(userId, recordedEventId);
    }
    return true;
  } catch {
    return false;
  }
}
