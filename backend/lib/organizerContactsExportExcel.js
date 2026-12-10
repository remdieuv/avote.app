/**
 * Lot 2 Contacts — classeur Excel (.xlsx) via ExcelJS.
 * 1 feuille « Contacts », headers gras violet discret, freeze + autofilter.
 * Pas de charts. Téléphones en texte (zéros préservés).
 */

const ExcelJS = require("exceljs");
const {
  BASE_HEADERS,
  collectComplementaryColumns,
  buildContactsExportRowValues,
  buildContactsExportFilename,
  phoneAsExportText,
  sanitizeContactsCell,
  formatExportDateTimeFr,
  AVOTE_PURPLE,
  AVOTE_PURPLE_DARK,
  AVOTE_ZEBRA,
} = require("./organizerContactsExportShared");

/** Violet discret (fond clair + texte gras violet). */
const HEADER_FILL = "EDE9FE";
const HEADER_FG = AVOTE_PURPLE_DARK;

function applyHeaderStyle(cell) {
  cell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: `FF${HEADER_FILL}` },
  };
  cell.font = {
    bold: true,
    color: { argb: `FF${HEADER_FG}` },
    name: "Calibri",
    size: 11,
  };
  cell.alignment = { vertical: "middle", wrapText: true };
  cell.border = {
    bottom: { style: "thin", color: { argb: `FF${AVOTE_PURPLE}` } },
  };
}

/**
 * @param {import("exceljs").Worksheet} ws
 * @param {number} colCount
 */
function applyColumnWidths(ws, colCount) {
  const widths = [
    18, // Date
    28, // Événement
    12, // Source
    32, // Question
    14, // Prénom
    14, // Nom
    16, // Téléphone
    26, // E-mail
    14, // Consentement
  ];
  for (let c = 1; c <= colCount; c += 1) {
    const col = ws.getColumn(c);
    col.width = widths[c - 1] || 22;
  }
}

/**
 * @param {Array<Record<string, unknown>>} rows
 * @param {{
 *   eventTitle?: string | null;
 *   filtered?: boolean;
 *   generatedAt?: Date;
 * }} [opts]
 * @returns {Promise<{ buffer: Buffer; filename: string; sheets: string[]; rowCount: number; headers: string[] }>}
 */
async function buildContactsExcelWorkbook(rows, opts = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const pollIds = new Set(
    list.map((r) => r.pollId).filter((id) => id != null && id !== ""),
  );
  const multiPoll = pollIds.size > 1;
  const complementary = collectComplementaryColumns(list);
  const headers = [...BASE_HEADERS, ...complementary];
  const phoneIdx = headers.indexOf("Téléphone") + 1; // 1-based

  const wb = new ExcelJS.Workbook();
  wb.creator = "AVOTE";
  wb.created = opts.generatedAt instanceof Date ? opts.generatedAt : new Date();

  const ws = wb.addWorksheet("Contacts", {
    views: [{ state: "frozen", ySplit: 1, xSplit: 0 }],
  });

  const headerRow = ws.getRow(1);
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    applyHeaderStyle(cell);
  });
  headerRow.height = 22;

  list.forEach((row, idx) => {
    const values = buildContactsExportRowValues(row, complementary, {
      multiPoll,
    });
    const excelRow = ws.getRow(idx + 2);
    values.forEach((raw, i) => {
      const cell = excelRow.getCell(i + 1);
      const col = i + 1;
      if (col === 1) {
        cell.value = formatExportDateTimeFr(raw) || "";
        cell.font = { name: "Calibri", size: 11 };
      } else if (col === phoneIdx) {
        cell.value = phoneAsExportText(raw);
        cell.numFmt = "@";
        cell.font = { name: "Calibri", size: 11 };
      } else {
        cell.value = sanitizeContactsCell(raw);
        cell.font = { name: "Calibri", size: 11 };
      }
      cell.alignment = { vertical: "middle", wrapText: true };
      if ((idx + 2) % 2 === 1) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: `FF${AVOTE_ZEBRA}` },
        };
      }
    });
  });

  applyColumnWidths(ws, headers.length);

  if (headers.length > 0) {
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: Math.max(1, list.length + 1), column: headers.length },
    };
  }

  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  const filename = buildContactsExportFilename({
    eventTitle: opts.eventTitle,
    filtered: Boolean(opts.filtered),
    kind: "xlsx",
    generatedAt: opts.generatedAt,
  });

  return {
    buffer,
    filename,
    sheets: ["Contacts"],
    rowCount: list.length,
    headers,
  };
}

module.exports = {
  buildContactsExcelWorkbook,
};
