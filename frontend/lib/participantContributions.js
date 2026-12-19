/**
 * V1B Lot 3 — filtres Mes contributions (liste déjà scopée au compte).
 */

export const PARTICIPANT_CONTRIBUTION_STATUS_FILTERS = Object.freeze([
  { id: "all", label: "Tous" },
  { id: "PUBLISHED", label: "Publié" },
  { id: "PENDING", label: "En attente" },
  { id: "HIDDEN", label: "Masqué" },
  { id: "REJECTED", label: "Refusé" },
  { id: "DELETED", label: "Supprimé" },
]);

/**
 * @param {Array<Record<string, any>>} rows
 * @param {{ eventId?: string; status?: string }} filters
 */
export function filterParticipantContributions(rows, filters = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const eventId = String(filters.eventId || "").trim();
  const status = String(filters.status || "all").trim();
  return list.filter((row) => {
    if (eventId && String(row?.event?.id || "") !== eventId) return false;
    if (status && status !== "all" && String(row?.status || "") !== status) {
      return false;
    }
    return true;
  });
}
