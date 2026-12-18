/**
 * V1B Lot 1 — préférence de navigation Participant / Organisateur.
 * N’accorde aucun droit : création et gestion d’événements restent indépendantes.
 */

const PREFERRED_SPACE = Object.freeze({
  PARTICIPANT: "PARTICIPANT",
  ORGANIZER: "ORGANIZER",
});

/**
 * @param {unknown} raw
 * @returns {"PARTICIPANT" | "ORGANIZER" | null}
 */
function parsePreferredSpace(raw) {
  const v = String(raw || "")
    .trim()
    .toUpperCase();
  if (v === PREFERRED_SPACE.PARTICIPANT || v === "PARTICIPANT") {
    return PREFERRED_SPACE.PARTICIPANT;
  }
  if (v === PREFERRED_SPACE.ORGANIZER || v === "ORGANISATEUR") {
    return PREFERRED_SPACE.ORGANIZER;
  }
  return null;
}

/**
 * Comptes sans valeur (legacy / lecture) : espace organisateur.
 * @param {unknown} raw
 * @returns {"PARTICIPANT" | "ORGANIZER"}
 */
function resolvePreferredSpace(raw) {
  return parsePreferredSpace(raw) || PREFERRED_SPACE.ORGANIZER;
}

/**
 * Nouveaux comptes : espace participant.
 * @returns {"PARTICIPANT"}
 */
function defaultPreferredSpaceForNewAccount() {
  return PREFERRED_SPACE.PARTICIPANT;
}

/**
 * @param {unknown} body
 * @returns {{ ok: true; preferredSpace: "PARTICIPANT" | "ORGANIZER" } | { ok: false; error: string }}
 */
function parsePreferredSpacePatch(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Corps JSON invalide." };
  }
  const parsed = parsePreferredSpace(
    /** @type {{ preferredSpace?: unknown; space?: unknown }} */ (body)
      .preferredSpace ??
      /** @type {{ space?: unknown }} */ (body).space,
  );
  if (!parsed) {
    return {
      ok: false,
      error: "Espace invalide. Valeurs acceptées : PARTICIPANT, ORGANIZER.",
    };
  }
  return { ok: true, preferredSpace: parsed };
}

module.exports = {
  PREFERRED_SPACE,
  parsePreferredSpace,
  resolvePreferredSpace,
  defaultPreferredSpaceForNewAccount,
  parsePreferredSpacePatch,
};
