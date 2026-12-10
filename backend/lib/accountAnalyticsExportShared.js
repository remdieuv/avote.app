/**
 * Lot 2 — helpers partagés exports Tableau de bord organisateur (CSV / Excel).
 * Agrégats uniquement (pas de PII) ; réutilise sanitize / couleurs AVOTE.
 */

const {
  sanitizeExportCell,
  escapeCsvField,
  joinCsvRow,
  parseCsvRow,
  slugifyFilenamePart,
  formatExportDateTimeFr,
  pctRatio,
  EXPORT_DISPLAY_TZ,
  AVOTE_PURPLE,
  AVOTE_PURPLE_DARK,
  AVOTE_HEADER_FG,
  AVOTE_ZEBRA,
} = require("./eventAnalyticsExportShared");

/** En-têtes CSV — tableau comparatif événements (FR). */
const EVENT_COMPARE_HEADERS = Object.freeze([
  "Événement",
  "Date",
  "Questions",
  "Participants",
  "Votes",
  "Contacts",
  "Taux participation (%)",
  "Taux collecte (%)",
]);

/**
 * Date calendaire Europe/Paris → AAAA-MM-JJ.
 * @param {Date} [d]
 */
function parisDateStamp(d = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: EXPORT_DISPLAY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(d instanceof Date ? d : new Date());
}

/**
 * @param {{
 *   filtered?: boolean;
 *   kind: "csv" | "xlsx";
 *   generatedAt?: Date;
 *   eventTitle?: string | null;
 * }} opts
 */
function buildAccountAnalyticsExportFilename(opts = {}) {
  const stamp = parisDateStamp(opts.generatedAt);
  const filtered = opts.filtered ? "-filtres" : "";
  const ext = opts.kind === "xlsx" ? "xlsx" : "csv";
  const title = opts.eventTitle != null ? String(opts.eventTitle).trim() : "";
  if (title) {
    const slug = slugifyFilenamePart(title);
    return `avote-tableau-de-bord-${slug}-${stamp}${filtered}.${ext}`;
  }
  return `avote-tableau-de-bord-${stamp}${filtered}.${ext}`;
}

/**
 * True si la query porte un filtre organisateur (période ≠ all ou événement).
 * @param {{
 *   preset?: string | null;
 *   eventId?: string | null;
 *   from?: string | Date | null;
 *   to?: string | Date | null;
 * }} filters
 */
function accountAnalyticsQueryHasFilters(filters) {
  if (!filters || typeof filters !== "object") return false;
  const preset = String(filters.preset || "all").trim().toLowerCase();
  if (preset && preset !== "all") return true;
  if (typeof filters.eventId === "string" && filters.eventId.trim()) return true;
  if (filters.from) return true;
  if (filters.to) return true;
  return false;
}

/**
 * Libellé période d’activité pour export (jour / mois).
 * @param {string} period YYYY-MM or YYYY-MM-DD
 * @param {"day"|"month"|string} granularity
 */
function formatActivityPeriodExportFr(period, granularity) {
  const raw = String(period || "");
  if (granularity === "day" || /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (!m) return raw;
    return `${m[3]}/${m[2]}/${m[1]}`;
  }
  const m = /^(\d{4})-(\d{2})$/.exec(raw);
  if (!m) return raw;
  const months = [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
  ];
  const idx = Number(m[2]) - 1;
  const label = months[idx] || m[2];
  return `${label} ${m[1]}`;
}

/**
 * Résumé textuel du périmètre (Synthèse Excel / méta).
 * @param {object} payload — buildAccountAnalyticsPayload
 * @param {{ filtered?: boolean }} [opts]
 */
function buildAccountExportScopeSummary(payload, opts = {}) {
  const scope = payload?.scope && typeof payload.scope === "object" ? payload.scope : {};
  const period =
    typeof scope.periodLabel === "string" && scope.periodLabel
      ? scope.periodLabel
      : "Toutes les périodes";
  const eventLabel =
    typeof scope.eventLabel === "string" && scope.eventLabel
      ? scope.eventLabel
      : scope.eventTitle || "Tous les événements";
  const filterNote = opts.filtered
    ? "Données correspondant aux filtres"
    : "Toutes les données éligibles";
  return `${filterNote} · ${period} · ${eventLabel}`;
}

/**
 * Ligne événements pour CSV / Excel (sans IDs techniques).
 * @param {object} ev
 * @returns {unknown[]}
 */
function buildEventCompareRowValues(ev) {
  return [
    ev?.title || "",
    formatExportDateTimeFr(ev?.createdAt, { dateOnly: true }),
    Number(ev?.pollCount) || 0,
    Number(ev?.participants) || 0,
    Number(ev?.voteCount) || 0,
    Number(ev?.contactsCount) || 0,
    Number(ev?.participationPct) || 0,
    Number(ev?.collectionPct) || 0,
  ];
}

module.exports = {
  EVENT_COMPARE_HEADERS,
  parisDateStamp,
  buildAccountAnalyticsExportFilename,
  accountAnalyticsQueryHasFilters,
  formatActivityPeriodExportFr,
  buildAccountExportScopeSummary,
  buildEventCompareRowValues,
  sanitizeExportCell,
  escapeCsvField,
  joinCsvRow,
  parseCsvRow,
  formatExportDateTimeFr,
  pctRatio,
  EXPORT_DISPLAY_TZ,
  AVOTE_PURPLE,
  AVOTE_PURPLE_DARK,
  AVOTE_HEADER_FG,
  AVOTE_ZEBRA,
};
