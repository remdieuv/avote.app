/**
 * Helpers UI — Tableau de bord organisateur (Lot 1).
 */

export const ACCOUNT_DASHBOARD_ACCENT = "#7c3aed";

export const PERIOD_PRESETS = Object.freeze([
  { value: "all", label: "Tous les mois" },
  { value: "7d", label: "7 derniers jours" },
  { value: "30d", label: "30 derniers jours" },
  { value: "month", label: "Mois en cours" },
  { value: "year", label: "Année en cours" },
]);

/**
 * @param {Record<string, unknown>|null|undefined} body
 */
export function normalizeAccountDashboardResponse(body) {
  const src = body && typeof body === "object" ? body : {};
  const summary = src.summary && typeof src.summary === "object" ? src.summary : {};
  return {
    filters: src.filters && typeof src.filters === "object" ? src.filters : {},
    summary: {
      totalEvents: Number(summary.totalEvents) || 0,
      totalParticipants: Number(summary.totalParticipants) || 0,
      totalVotes: Number(summary.totalVotes) || 0,
      totalContacts: Number(summary.totalContacts) || 0,
      avgParticipationPct: Number(summary.avgParticipationPct) || 0,
      avgCollectionPct: Number(summary.avgCollectionPct) || 0,
    },
    activityEvolution: Array.isArray(src.activityEvolution) ? src.activityEvolution : [],
    questionTypeAnalysis: Array.isArray(src.questionTypeAnalysis)
      ? src.questionTypeAnalysis
      : [],
    events: Array.isArray(src.events) ? src.events : [],
    eventOptions: Array.isArray(src.eventOptions) ? src.eventOptions : [],
  };
}

/**
 * @param {{ preset?: string, eventId?: string }} filters
 */
export function buildAccountDashboardQuery(filters = {}) {
  const params = new URLSearchParams();
  const preset = String(filters.preset || "all").trim();
  if (preset && preset !== "all") params.set("preset", preset);
  const eventId = String(filters.eventId || "").trim();
  if (eventId) params.set("eventId", eventId);
  return params;
}

/**
 * @param {number} n
 * @param {number} [digits=1]
 */
export function formatFrNumber(n, digits = 0) {
  const value = Number(n);
  if (!Number.isFinite(value)) return "0";
  return value.toLocaleString("fr-FR", {
    minimumFractionDigits: digits > 0 && !Number.isInteger(value) ? digits : 0,
    maximumFractionDigits: digits,
  });
}

/**
 * @param {number} n
 */
export function formatFrPercent(n) {
  return `${formatFrNumber(n, 1)} %`;
}
