/**
 * Lot 2 — classeur Excel Tableau de bord organisateur (.xlsx) via ExcelJS.
 * 4 onglets : Synthèse, Événements, Évolution de l'activité, Analyse par type.
 * Style sobre AVOTE ; pas de graphiques Excel.
 */

const ExcelJS = require("exceljs");
const {
  EVENT_COMPARE_HEADERS,
  buildEventCompareRowValues,
  buildAccountAnalyticsExportFilename,
  buildAccountExportScopeSummary,
  formatActivityPeriodExportFr,
  formatExportDateTimeFr,
  sanitizeExportCell,
  pctRatio,
  AVOTE_PURPLE,
  AVOTE_PURPLE_DARK,
  AVOTE_ZEBRA,
} = require("./accountAnalyticsExportShared");

/** Violet discret (aligné Contacts). */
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

function setText(cell, value, opts = {}) {
  cell.value = sanitizeExportCell(value);
  cell.font = {
    name: "Calibri",
    size: opts.size || 11,
    bold: Boolean(opts.bold),
    color: opts.color ? { argb: `FF${opts.color}` } : undefined,
  };
  cell.alignment = {
    vertical: "middle",
    wrapText: opts.wrap !== false,
  };
}

function setNumber(cell, value) {
  const n = Number(value);
  cell.value = Number.isFinite(n) ? n : 0;
  cell.numFmt = "#,##0";
  cell.font = { name: "Calibri", size: 11 };
  cell.alignment = { vertical: "middle" };
}

function setPct(cell, pctValue) {
  cell.value = pctRatio(pctValue);
  cell.numFmt = "0.0%";
  cell.font = { name: "Calibri", size: 11 };
  cell.alignment = { vertical: "middle" };
}

function zebraFill(cell, rowNumber) {
  if (rowNumber % 2 === 0) return;
  cell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: `FF${AVOTE_ZEBRA}` },
  };
}

/**
 * @param {import("exceljs").Worksheet} ws
 * @param {number} rowNumber
 * @param {string[]} headers
 */
function writeTableHeader(ws, rowNumber, headers) {
  const row = ws.getRow(rowNumber);
  headers.forEach((h, i) => {
    const cell = row.getCell(i + 1);
    cell.value = h;
    applyHeaderStyle(cell);
  });
  row.height = 22;
}

/**
 * @param {object} payload
 * @param {{
 *   filtered?: boolean;
 *   generatedAt?: Date;
 * }} [opts]
 * @returns {Promise<{ buffer: Buffer; filename: string; sheets: string[]; rowCount: number }>}
 */
async function buildAccountAnalyticsExcelWorkbook(payload, opts = {}) {
  const generatedAt =
    opts.generatedAt instanceof Date ? opts.generatedAt : new Date();
  const filtered = Boolean(opts.filtered);
  const summary = payload?.summary && typeof payload.summary === "object" ? payload.summary : {};
  const scope = payload?.scope && typeof payload.scope === "object" ? payload.scope : {};
  const events = Array.isArray(payload?.events) ? payload.events : [];
  const activity = Array.isArray(payload?.activityEvolution)
    ? payload.activityEvolution
    : [];
  const types = Array.isArray(payload?.questionTypeAnalysis)
    ? payload.questionTypeAnalysis
    : [];
  const granularity =
    payload?.activityGranularity === "day" || payload?.activityGranularity === "month"
      ? payload.activityGranularity
      : "month";

  const wb = new ExcelJS.Workbook();
  wb.creator = "AVOTE";
  wb.lastModifiedBy = "AVOTE";
  wb.created = generatedAt;
  wb.modified = generatedAt;
  wb.company = "AVOTE";

  const sheets = [];

  // —— 1 Synthèse ——
  {
    const ws = wb.addWorksheet("Synthèse", {
      views: [{ state: "frozen", ySplit: 1 }],
      properties: { defaultRowHeight: 18 },
    });
    sheets.push("Synthèse");
    ws.columns = [{ width: 36 }, { width: 48 }];

    setText(ws.getCell("A1"), "AVOTE — Tableau de bord organisateur", {
      bold: true,
      size: 14,
      color: AVOTE_PURPLE_DARK,
    });
    ws.getRow(1).height = 24;

    setText(ws.getCell("A3"), "Périmètre", { bold: true, color: AVOTE_PURPLE });
    setText(ws.getCell("B3"), buildAccountExportScopeSummary(payload, { filtered }));

    setText(ws.getCell("A4"), "Période", { bold: true });
    setText(
      ws.getCell("B4"),
      typeof scope.periodLabel === "string" ? scope.periodLabel : "Toutes les périodes",
    );

    setText(ws.getCell("A5"), "Événements", { bold: true });
    setText(
      ws.getCell("B5"),
      typeof scope.eventLabel === "string"
        ? scope.eventLabel
        : scope.eventTitle || "Tous les événements",
    );

    setText(ws.getCell("A6"), "Date de génération", { bold: true });
    setText(ws.getCell("B6"), formatExportDateTimeFr(generatedAt));

    setText(ws.getCell("A8"), "Indicateurs clés", {
      bold: true,
      size: 12,
      color: AVOTE_PURPLE,
    });

    const kpis = [
      ["Événements", Number(summary.totalEvents) || 0, "n"],
      ["Participants cumulés", Number(summary.totalParticipants) || 0, "n"],
      ["Votes enregistrés", Number(summary.totalVotes) || 0, "n"],
      ["Contacts collectés", Number(summary.totalContacts) || 0, "n"],
      ["Taux moyen de participation", Number(summary.avgParticipationPct) || 0, "pct"],
      ["Taux de collecte de contacts", Number(summary.avgCollectionPct) || 0, "pct"],
    ];
    let r = 9;
    for (const [label, val, kind] of kpis) {
      setText(ws.getCell(`A${r}`), label);
      if (kind === "pct") setPct(ws.getCell(`B${r}`), val);
      else setNumber(ws.getCell(`B${r}`), val);
      r += 1;
    }
  }

  // —— 2 Événements ——
  {
    const headers = [...EVENT_COMPARE_HEADERS];
    const ws = wb.addWorksheet("Événements", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheets.push("Événements");
    ws.columns = [
      { width: 36 },
      { width: 14 },
      { width: 12 },
      { width: 14 },
      { width: 12 },
      { width: 12 },
      { width: 18 },
      { width: 16 },
    ];
    writeTableHeader(ws, 1, headers);

    events.forEach((ev, idx) => {
      const rowNumber = idx + 2;
      const values = buildEventCompareRowValues(ev);
      const excelRow = ws.getRow(rowNumber);
      values.forEach((raw, i) => {
        const cell = excelRow.getCell(i + 1);
        const col = i + 1;
        if (col === 1 || col === 2) {
          setText(cell, raw);
        } else if (col === 7 || col === 8) {
          setPct(cell, raw);
        } else {
          setNumber(cell, raw);
        }
        zebraFill(cell, rowNumber);
      });
    });

    if (headers.length > 0) {
      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: Math.max(1, events.length + 1), column: headers.length },
      };
    }
  }

  // —— 3 Évolution de l'activité ——
  {
    const headers = ["Période", "Participants", "Votes", "Contacts"];
    const ws = wb.addWorksheet("Évolution de l'activité", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheets.push("Évolution de l'activité");
    ws.columns = [
      { width: 22 },
      { width: 14 },
      { width: 12 },
      { width: 12 },
    ];
    writeTableHeader(ws, 1, headers);

    activity.forEach((row, idx) => {
      const rowNumber = idx + 2;
      const excelRow = ws.getRow(rowNumber);
      const periodLabel = formatActivityPeriodExportFr(
        row?.period || row?.month || "",
        granularity,
      );
      setText(excelRow.getCell(1), periodLabel);
      setNumber(excelRow.getCell(2), row?.participants);
      setNumber(excelRow.getCell(3), row?.votes);
      setNumber(excelRow.getCell(4), row?.contacts);
      for (let c = 1; c <= 4; c += 1) zebraFill(excelRow.getCell(c), rowNumber);
    });

    if (headers.length > 0) {
      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: Math.max(1, activity.length + 1), column: headers.length },
      };
    }
  }

  // —— 4 Analyse par type ——
  {
    const headers = [
      "Type",
      "Questions",
      "Participants",
      "Votes",
      "Participation moyenne (%)",
    ];
    const ws = wb.addWorksheet("Analyse par type", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheets.push("Analyse par type");
    ws.columns = [
      { width: 22 },
      { width: 12 },
      { width: 14 },
      { width: 12 },
      { width: 24 },
    ];
    writeTableHeader(ws, 1, headers);

    types.forEach((row, idx) => {
      const rowNumber = idx + 2;
      const excelRow = ws.getRow(rowNumber);
      setText(excelRow.getCell(1), row?.label || row?.type || "");
      setNumber(excelRow.getCell(2), row?.questionsCount);
      setNumber(excelRow.getCell(3), row?.participants);
      setNumber(excelRow.getCell(4), row?.votes);
      setPct(excelRow.getCell(5), row?.avgParticipationPct);
      for (let c = 1; c <= 5; c += 1) zebraFill(excelRow.getCell(c), rowNumber);
    });

    if (headers.length > 0) {
      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: Math.max(1, types.length + 1), column: headers.length },
      };
    }
  }

  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  const filename = buildAccountAnalyticsExportFilename({
    filtered,
    kind: "xlsx",
    generatedAt,
    eventTitle: scope.eventTitle || null,
  });

  return {
    buffer,
    filename,
    sheets,
    rowCount: events.length,
  };
}

module.exports = {
  buildAccountAnalyticsExcelWorkbook,
};
