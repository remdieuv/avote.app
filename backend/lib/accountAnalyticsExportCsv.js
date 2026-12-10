/**
 * Lot 2 — CSV Tableau de bord organisateur.
 * Tableau comparatif événements : UTF-8 BOM, `;`, intitulés FR, dates Paris,
 * protection injections formules, pas d’IDs techniques.
 */

const {
  EVENT_COMPARE_HEADERS,
  buildEventCompareRowValues,
  buildAccountAnalyticsExportFilename,
  joinCsvRow,
} = require("./accountAnalyticsExportShared");

/**
 * @param {object} payload — computeAccountAnalyticsPayload / buildAccountAnalyticsPayload
 * @param {{
 *   filtered?: boolean;
 *   generatedAt?: Date;
 * }} [opts]
 * @returns {{ body: string; filename: string; rowCount: number; headers: string[] }}
 */
function buildAccountAnalyticsCsv(payload, opts = {}) {
  const events = Array.isArray(payload?.events) ? payload.events : [];
  const lines = [joinCsvRow([...EVENT_COMPARE_HEADERS])];
  for (const ev of events) {
    lines.push(joinCsvRow(buildEventCompareRowValues(ev)));
  }
  const body = `\ufeff${lines.join("\n")}`;
  const filename = buildAccountAnalyticsExportFilename({
    filtered: Boolean(opts.filtered),
    kind: "csv",
    generatedAt: opts.generatedAt,
    eventTitle: payload?.scope?.eventTitle || null,
  });
  return {
    body,
    filename,
    rowCount: events.length,
    headers: [...EVENT_COMPARE_HEADERS],
  };
}

module.exports = {
  buildAccountAnalyticsCsv,
  EVENT_COMPARE_HEADERS,
};
