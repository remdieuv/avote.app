/**
 * Helpers UI — Tableau de bord organisateur (Lot 1 / Lot 1 bis).
 */

export const ACCOUNT_DASHBOARD_ACCENT = "#7c3aed";

export const PERIOD_PRESETS = Object.freeze([
  { value: "all", label: "Toutes les périodes" },
  { value: "7d", label: "7 derniers jours" },
  { value: "30d", label: "30 derniers jours" },
  { value: "month", label: "Mois en cours" },
  { value: "year", label: "Année en cours" },
]);

/**
 * @param {string|null|undefined} preset
 * @param {string|null|undefined} fromYmd
 * @param {string|null|undefined} toYmd
 */
export function accountPeriodLabelFr(preset, fromYmd, toYmd) {
  const p = String(preset || "all").trim().toLowerCase();
  if (p === "7d") return "7 derniers jours";
  if (p === "30d") return "30 derniers jours";
  if (p === "month") return "Mois en cours";
  if (p === "year") return "Année en cours";
  if (p === "all" || !p) return "Toutes les périodes";
  if (fromYmd && toYmd) {
    const fmt = (ymd) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd));
      if (!m) return String(ymd);
      return `${m[3]}/${m[2]}/${m[1]}`;
    };
    return `Du ${fmt(fromYmd)} au ${fmt(toYmd)}`;
  }
  return "Période personnalisée";
}

/**
 * @param {string} period YYYY-MM or YYYY-MM-DD
 * @param {"day"|"month"|string} granularity
 */
export function formatActivityPeriodAxis(period, granularity) {
  const raw = String(period || "");
  if (granularity === "day" || /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (!m) return raw;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
    return d.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  }
  const m = /^(\d{4})-(\d{2})$/.exec(raw);
  if (!m) return raw;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1, 12));
  return d.toLocaleDateString("fr-FR", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * @param {string} period
 * @param {"day"|"month"|string} granularity
 */
export function formatActivityPeriodTooltip(period, granularity) {
  const raw = String(period || "");
  if (granularity === "day" || /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (!m) return raw;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
    return d.toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  const m = /^(\d{4})-(\d{2})$/.exec(raw);
  if (!m) return raw;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1, 12));
  return d.toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * @param {Record<string, unknown>|null|undefined} body
 */
export function normalizeAccountDashboardResponse(body) {
  const src = body && typeof body === "object" ? body : {};
  const summary = src.summary && typeof src.summary === "object" ? src.summary : {};
  const scope = src.scope && typeof src.scope === "object" ? src.scope : {};
  const filters = src.filters && typeof src.filters === "object" ? src.filters : {};
  const activityEvolution = Array.isArray(src.activityEvolution)
    ? src.activityEvolution.map((r) => ({
        period: r?.period || r?.month || "",
        month: r?.month || r?.period || "",
        participants: Number(r?.participants) || 0,
        votes: Number(r?.votes) || 0,
        contacts: Number(r?.contacts) || 0,
      }))
    : [];
  return {
    filters: {
      preset: typeof filters.preset === "string" ? filters.preset : "all",
      from: filters.from || null,
      to: filters.to || null,
      eventId: filters.eventId || null,
      periodLabel:
        typeof filters.periodLabel === "string"
          ? filters.periodLabel
          : accountPeriodLabelFr(filters.preset, filters.from, filters.to),
      eventLabel:
        typeof filters.eventLabel === "string"
          ? filters.eventLabel
          : typeof scope.eventLabel === "string"
            ? scope.eventLabel
            : "Tous les événements",
      locked: Boolean(filters.locked),
      timeZone: typeof filters.timeZone === "string" ? filters.timeZone : "Europe/Paris",
      excludeTestEvents: filters.excludeTestEvents !== false,
    },
    summary: {
      totalEvents: Number(summary.totalEvents) || 0,
      totalParticipants: Number(summary.totalParticipants) || 0,
      totalVotes: Number(summary.totalVotes) || 0,
      totalContacts: Number(summary.totalContacts) || 0,
      avgParticipationPct: Number(summary.avgParticipationPct) || 0,
      avgCollectionPct: Number(summary.avgCollectionPct) || 0,
    },
    activityGranularity:
      src.activityGranularity === "day" || src.activityGranularity === "month"
        ? src.activityGranularity
        : "month",
    activityEvolution,
    questionTypeAnalysis: Array.isArray(src.questionTypeAnalysis)
      ? src.questionTypeAnalysis
      : [],
    events: Array.isArray(src.events) ? src.events : [],
    eventOptions: Array.isArray(src.eventOptions) ? src.eventOptions : [],
    scope: {
      periodActive: Boolean(scope.periodActive),
      periodLabel:
        typeof scope.periodLabel === "string"
          ? scope.periodLabel
          : accountPeriodLabelFr(filters.preset, filters.from, filters.to),
      preset: typeof scope.preset === "string" ? scope.preset : filters.preset || "all",
      from: scope.from || filters.from || null,
      to: scope.to || filters.to || null,
      eventId: scope.eventId || filters.eventId || null,
      eventTitle: scope.eventTitle || null,
      eventLabel:
        typeof scope.eventLabel === "string"
          ? scope.eventLabel
          : typeof filters.eventLabel === "string"
            ? filters.eventLabel
            : "Tous les événements",
    },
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
 * @param {number} [digits=0]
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
