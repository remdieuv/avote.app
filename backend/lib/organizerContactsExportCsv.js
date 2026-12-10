/**
 * Lot 2 Contacts — CSV UTF-8 BOM, séparateur `;`, sanitize formules.
 */

const {
  BASE_HEADERS,
  collectComplementaryColumns,
  buildContactsExportRowValues,
  buildContactsExportFilename,
  phoneAsExportText,
  sanitizeContactsCell,
  joinCsvRow,
  formatExportDateTimeFr,
} = require("./organizerContactsExportShared");

/**
 * Escape CSV avec sanitize (hors téléphone dédié).
 * @param {unknown} v
 * @param {{ phone?: boolean }} [opts]
 */
function escapeContactsCsvField(v, opts = {}) {
  const raw = opts.phone
    ? phoneAsExportText(v)
    : sanitizeContactsCell(v);
  const s =
    typeof raw === "number" || typeof raw === "boolean"
      ? String(raw)
      : raw instanceof Date
        ? formatExportDateTimeFr(raw)
        : String(raw ?? "");
  if (/[;"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * @param {unknown[]} cols
 * @param {boolean[]} [phoneFlags] — index → téléphone
 */
function joinContactsCsvRow(cols, phoneFlags) {
  return (Array.isArray(cols) ? cols : [])
    .map((v, i) =>
      escapeContactsCsvField(v, { phone: Boolean(phoneFlags?.[i]) }),
    )
    .join(";");
}

/**
 * @param {Array<Record<string, unknown>>} rows — mapLeadRow
 * @param {{
 *   eventTitle?: string | null;
 *   filtered?: boolean;
 *   generatedAt?: Date;
 * }} [opts]
 * @returns {{ body: string; filename: string; rowCount: number; headers: string[] }}
 */
function buildContactsCsv(rows, opts = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const pollIds = new Set(
    list.map((r) => r.pollId).filter((id) => id != null && id !== ""),
  );
  const multiPoll = pollIds.size > 1;
  const complementary = collectComplementaryColumns(list);
  const headers = [...BASE_HEADERS, ...complementary];
  const phoneIdx = headers.indexOf("Téléphone");
  const phoneFlags = headers.map((_, i) => i === phoneIdx);

  const lines = [joinContactsCsvRow(headers, phoneFlags)];
  for (const row of list) {
    const values = buildContactsExportRowValues(row, complementary, {
      multiPoll,
    });
    // Date → FR Europe/Paris
    values[0] = formatExportDateTimeFr(values[0]);
    lines.push(joinContactsCsvRow(values, phoneFlags));
  }

  const body = `\ufeff${lines.join("\n")}`;
  const filename = buildContactsExportFilename({
    eventTitle: opts.eventTitle,
    filtered: Boolean(opts.filtered),
    kind: "csv",
    generatedAt: opts.generatedAt,
  });

  return {
    body,
    filename,
    rowCount: list.length,
    headers,
  };
}

module.exports = {
  buildContactsCsv,
  escapeContactsCsvField,
  joinContactsCsvRow,
  joinCsvRow,
};
