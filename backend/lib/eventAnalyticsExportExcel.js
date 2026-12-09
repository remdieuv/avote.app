/**
 * Lot 2B — classeur Excel professionnel (.xlsx) via ExcelJS + charts OOXML natifs.
 *
 * Justification lib : ExcelJS 4.4 — maintenue, CommonJS, styles/freeze/autofilter/
 * formats natifs % et dates, sans service payant. Charts via injection OOXML
 * (ExcelJS ne crée pas de charts nativement).
 */

const ExcelJS = require("exceljs");
const {
  AVOTE_PURPLE,
  AVOTE_PURPLE_DARK,
  AVOTE_HEADER_FG,
  AVOTE_ZEBRA,
  sanitizeExportCell,
  pctRatio,
  buildExportFilename,
} = require("./eventAnalyticsExportShared");
const { injectNativeCharts } = require("./excelNativeCharts");

function liveStateLabel(state) {
  const s = String(state || "").toUpperCase();
  const map = {
    WAITING: "En attente",
    LIVE: "En cours",
    PAUSED: "En pause",
    FINISHED: "Terminé",
  };
  return map[s] || s || "—";
}

function headerStyle(cell) {
  cell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: `FF${AVOTE_PURPLE}` },
  };
  cell.font = {
    bold: true,
    color: { argb: `FF${AVOTE_HEADER_FG}` },
    name: "Calibri",
    size: 11,
  };
  cell.alignment = { vertical: "middle", wrapText: true };
}

function applyTableHeader(ws, rowNumber, colCount) {
  const row = ws.getRow(rowNumber);
  for (let c = 1; c <= colCount; c += 1) {
    headerStyle(row.getCell(c));
  }
  row.height = 22;
}

function zebraRow(ws, rowNumber, colCount) {
  if (rowNumber % 2 === 0) return;
  const row = ws.getRow(rowNumber);
  for (let c = 1; c <= colCount; c += 1) {
    const cell = row.getCell(c);
    if (!cell.fill || cell.fill?.fgColor?.argb === `FF${AVOTE_HEADER_FG}`) {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: `FF${AVOTE_ZEBRA}` },
      };
    }
  }
}

function setText(cell, value) {
  cell.value = sanitizeExportCell(value);
  cell.font = { name: "Calibri", size: 11 };
}

function setNumber(cell, value) {
  const n = Number(value);
  cell.value = Number.isFinite(n) ? n : 0;
  cell.font = { name: "Calibri", size: 11 };
}

function setPct(cell, pctValue) {
  cell.value = pctRatio(pctValue);
  cell.numFmt = "0.0%";
  cell.font = { name: "Calibri", size: 11 };
}

function setDate(cell, iso) {
  if (!iso) {
    cell.value = "";
    return;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    cell.value = String(iso);
    return;
  }
  cell.value = d;
  cell.numFmt = "dd/mm/yyyy hh:mm";
  cell.font = { name: "Calibri", size: 11 };
}

/**
 * @param {object} dataset
 * @returns {Promise<{ buffer: Buffer; filename: string; sheets: string[]; charts: string[]; chartsStatus: string }>}
 */
async function buildExcelWorkbook(dataset) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "AVOTE";
  wb.lastModifiedBy = "AVOTE";
  wb.created = dataset?.generatedAt instanceof Date ? dataset.generatedAt : new Date();
  wb.modified = wb.created;
  wb.company = "AVOTE";

  const sheets = [];
  /** @type {Array<any>} */
  const chartSpecs = [];

  const event = dataset?.event || {};
  const scope = dataset?.scope || {};
  const lot2a = dataset?.lot2a || {};
  const questions = Array.isArray(dataset?.questionsDetailed)
    ? dataset.questionsDetailed
    : [];

  // —— 1 Synthèse ——
  {
    const ws = wb.addWorksheet("Synthèse", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheets.push("Synthèse");
    ws.columns = [
      { width: 28 },
      { width: 48 },
      { width: 18 },
      { width: 18 },
    ];
    setText(ws.getCell("A1"), "AVOTE — Rapport statistiques");
    ws.getCell("A1").font = {
      bold: true,
      size: 16,
      color: { argb: `FF${AVOTE_PURPLE_DARK}` },
      name: "Calibri",
    };
    setText(ws.getCell("A2"), "Identité");
    setText(ws.getCell("B2"), "AVOTE");
    setText(ws.getCell("A3"), "Événement");
    setText(ws.getCell("B3"), event.title || "");
    setText(ws.getCell("A4"), "Organisateur");
    setText(ws.getCell("B4"), event.organizerName || "—");
    setText(ws.getCell("A5"), "Date");
    setDate(ws.getCell("B5"), event.startsAt);
    setText(ws.getCell("A6"), "Lieu");
    setText(
      ws.getCell("B6"),
      [event.venue, event.city].filter(Boolean).join(" · ") || "—",
    );
    setText(ws.getCell("A7"), "État");
    setText(ws.getCell("B7"), liveStateLabel(event.liveState));
    setText(ws.getCell("A8"), "Généré le");
    setDate(
      ws.getCell("B8"),
      dataset?.generatedAt instanceof Date
        ? dataset.generatedAt.toISOString()
        : new Date().toISOString(),
    );
    setText(ws.getCell("A9"), "Périmètre");
    setText(ws.getCell("B9"), scope.scopeLabel || "Événement complet");
    setText(ws.getCell("A10"), "Filtres");
    setText(ws.getCell("B10"), scope.filtersSummary || "aucun filtre");

    const kpis = lot2a?.synthesis?.kpis || {};
    setText(ws.getCell("A12"), "KPI");
    ws.getCell("A12").font = {
      bold: true,
      color: { argb: `FF${AVOTE_PURPLE}` },
      name: "Calibri",
      size: 12,
    };
    const kpiRows = [
      ["Participants uniques", Number(kpis.participantsUnique) || Number(dataset?.participantsUnique) || 0],
      ["Questions", Number(kpis.questionsCount) || 0],
      ["Votes / sélections", Number(kpis.totalVotes) || 0],
      ["Taux réponse moyen", Number(kpis.avgResponseRatePct) || 0, "pct"],
    ];
    let r = 13;
    for (const [label, val, kind] of kpiRows) {
      setText(ws.getCell(`A${r}`), label);
      if (kind === "pct") setPct(ws.getCell(`B${r}`), val);
      else setNumber(ws.getCell(`B${r}`), val);
      r += 1;
    }

    setText(ws.getCell(`A${r + 1}`), "Faits marquants");
    ws.getCell(`A${r + 1}`).font = {
      bold: true,
      color: { argb: `FF${AVOTE_PURPLE}` },
      name: "Calibri",
      size: 12,
    };
    let hr = r + 2;
    const highlights = Array.isArray(lot2a?.synthesis?.highlights)
      ? lot2a.synthesis.highlights
      : [];
    if (!highlights.length) {
      setText(ws.getCell(`A${hr}`), "Aucun fait marquant calculé sur ce périmètre.");
    } else {
      for (const h of highlights) {
        setText(ws.getCell(`A${hr}`), h.text || "");
        hr += 1;
      }
    }
  }

  // —— 2 Participation ——
  {
    const ws = wb.addWorksheet("Participation", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheets.push("Participation");
    const headers = [
      "N°",
      "Intitulé",
      "Type",
      "État",
      "Répondants",
      "Réponses / sélections",
      "Taux",
    ];
    headers.forEach((h, i) => {
      ws.getCell(1, i + 1).value = h;
    });
    applyTableHeader(ws, 1, headers.length);
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };
    ws.columns = [
      { width: 8 },
      { width: 42 },
      { width: 12 },
      { width: 12 },
      { width: 14 },
      { width: 18 },
      { width: 10 },
    ];

    const eng = lot2a?.engagement;
    let row = 2;
    if (eng) {
      setText(ws.getCell(row, 1), "");
      setText(ws.getCell(row, 2), "Engagement — moyenne questions répondues");
      setNumber(ws.getCell(row, 5), eng.avgQuestionsAnswered || 0);
      setPct(ws.getCell(row, 7), eng.completeParticipationRatePct || 0);
      row += 1;
    }

    const dataStart = row;
    for (const q of questions) {
      setNumber(ws.getCell(row, 1), Number(q.order) + 1);
      setText(ws.getCell(row, 2), q.label);
      setText(ws.getCell(row, 3), q.type);
      setText(ws.getCell(row, 4), q.status);
      setNumber(ws.getCell(row, 5), q.participants);
      setNumber(ws.getCell(row, 6), q.voteCount);
      setPct(ws.getCell(row, 7), q.responseRatePct);
      zebraRow(ws, row, headers.length);
      row += 1;
    }
    const dataEnd = row - 1;
    if (dataEnd >= dataStart) {
      chartSpecs.push({
        sheetName: "Participation",
        title: "Taux de participation par question",
        type: "col",
        categoriesRange: `$A$${dataStart}:$A$${dataEnd}`,
        series: [
          {
            name: "Taux",
            valuesRange: `$G$${dataStart}:$G$${dataEnd}`,
          },
        ],
        anchor: { col: 8, row: 1 },
      });
    }
  }

  // —— 3 Résultats ——
  {
    const ws = wb.addWorksheet("Résultats", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheets.push("Résultats");
    const headers = [
      "N° Q",
      "Question",
      "Type",
      "État",
      "Répondants",
      "N° opt",
      "Option",
      "Sélections",
      "% répondants",
      "% sélections",
      "isCorrect",
    ];
    headers.forEach((h, i) => {
      ws.getCell(1, i + 1).value = h;
    });
    applyTableHeader(ws, 1, headers.length);
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };
    ws.columns = [
      { width: 8 },
      { width: 36 },
      { width: 10 },
      { width: 10 },
      { width: 12 },
      { width: 8 },
      { width: 28 },
      { width: 12 },
      { width: 14 },
      { width: 14 },
      { width: 10 },
    ];
    let row = 2;
    for (const q of questions) {
      const opts = Array.isArray(q.options) ? q.options : [];
      if (!opts.length) {
        setNumber(ws.getCell(row, 1), Number(q.order) + 1);
        setText(ws.getCell(row, 2), q.label);
        setText(ws.getCell(row, 3), q.type);
        setText(ws.getCell(row, 4), q.status);
        setNumber(ws.getCell(row, 5), q.participants);
        zebraRow(ws, row, headers.length);
        row += 1;
        continue;
      }
      for (const o of opts) {
        setNumber(ws.getCell(row, 1), Number(q.order) + 1);
        setText(ws.getCell(row, 2), q.label);
        setText(ws.getCell(row, 3), q.type);
        setText(ws.getCell(row, 4), q.status);
        setNumber(ws.getCell(row, 5), q.participants);
        setNumber(ws.getCell(row, 6), Number(o.order) + 1);
        setText(ws.getCell(row, 7), o.label);
        setNumber(ws.getCell(row, 8), o.selections ?? o.voteCount);
        setPct(ws.getCell(row, 9), o.pctRespondents);
        setPct(ws.getCell(row, 10), o.pctSelections ?? o.votePct);
        if (q.type === "quiz") {
          setText(ws.getCell(row, 11), o.isCorrect ? "oui" : "non");
        } else {
          setText(ws.getCell(row, 11), "");
        }
        zebraRow(ws, row, headers.length);
        row += 1;
      }
    }
  }

  // —— 4 Tendances (conditionnelle) ——
  const trends = lot2a?.grandTrends;
  const hasTrends = Array.isArray(trends?.scored) && trends.scored.length > 0;
  if (hasTrends) {
    const ws = wb.addWorksheet("Tendances", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheets.push("Tendances");
    const headers = [
      "N°",
      "Question",
      "Votes",
      "% tête",
      "Écart 1–2 (pts)",
      "Ex æquo",
      "Options en tête",
    ];
    headers.forEach((h, i) => {
      ws.getCell(1, i + 1).value = h;
    });
    applyTableHeader(ws, 1, headers.length);
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };
    ws.columns = [
      { width: 8 },
      { width: 40 },
      { width: 10 },
      { width: 10 },
      { width: 14 },
      { width: 10 },
      { width: 36 },
    ];
    let row = 2;
    for (const s of trends.scored) {
      setNumber(ws.getCell(row, 1), Number(s.order) + 1);
      setText(ws.getCell(row, 2), s.label);
      setNumber(ws.getCell(row, 3), s.voteCount);
      setPct(ws.getCell(row, 4), s.topPct);
      setNumber(ws.getCell(row, 5), s.gapPct);
      setText(ws.getCell(row, 6), s.tiedForFirst ? "oui" : "non");
      setText(
        ws.getCell(row, 7),
        (s.top || []).map((o) => o.label).join(" / "),
      );
      zebraRow(ws, row, headers.length);
      row += 1;
    }
    const dataEnd = row - 1;
    if (dataEnd >= 2) {
      chartSpecs.push({
        sheetName: "Tendances",
        title: "Consensus (% option dominante)",
        type: "bar",
        categoriesRange: `$A$2:$A$${dataEnd}`,
        series: [{ name: "% tête", valuesRange: `$D$2:$D$${dataEnd}` }],
        anchor: { col: 8, row: 1 },
      });
    }
    let noteRow = row + 1;
    for (const obs of trends.observations || []) {
      setText(ws.getCell(noteRow, 1), obs);
      noteRow += 1;
    }
  }

  // —— 5 Choix multiples (conditionnelle) ——
  const multi = lot2a?.multipleResults;
  if (multi?.present && Array.isArray(multi.questions) && multi.questions.length) {
    const ws = wb.addWorksheet("Choix multiples", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheets.push("Choix multiples");
    const headers = [
      "N° Q",
      "Question",
      "Répondants",
      "Sélections",
      "Moy. options / répondant",
      "Option",
      "Sélections option",
      "% répondants",
      "Note",
    ];
    headers.forEach((h, i) => {
      ws.getCell(1, i + 1).value = h;
    });
    applyTableHeader(ws, 1, headers.length);
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };
    ws.columns = [
      { width: 8 },
      { width: 36 },
      { width: 12 },
      { width: 12 },
      { width: 18 },
      { width: 28 },
      { width: 14 },
      { width: 14 },
      { width: 36 },
    ];
    let row = 2;
    for (const q of multi.questions) {
      for (const o of q.options || []) {
        setNumber(ws.getCell(row, 1), Number(q.order) + 1);
        setText(ws.getCell(row, 2), q.label);
        setNumber(ws.getCell(row, 3), q.participants);
        setNumber(ws.getCell(row, 4), q.selections);
        setNumber(ws.getCell(row, 5), q.avgOptionsPerRespondent);
        setText(ws.getCell(row, 6), o.label);
        setNumber(ws.getCell(row, 7), o.voteCount);
        setPct(ws.getCell(row, 8), o.respondentPct);
        setText(
          ws.getCell(row, 9),
          "Le total des % répondants peut dépasser 100 %",
        );
        zebraRow(ws, row, headers.length);
        row += 1;
      }
    }
  }

  // —— 6 Quiz (conditionnelle) ——
  const quiz = lot2a?.quizResults;
  if (quiz?.present && Array.isArray(quiz.questions) && quiz.questions.length) {
    const ws = wb.addWorksheet("Quiz", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheets.push("Quiz");
    const headers = [
      "N°",
      "Question",
      "Répondants évaluables",
      "Bonnes réponses",
      "Taux réussite",
      "Correction dispo",
    ];
    headers.forEach((h, i) => {
      ws.getCell(1, i + 1).value = h;
    });
    applyTableHeader(ws, 1, headers.length);
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };
    ws.columns = [
      { width: 8 },
      { width: 40 },
      { width: 18 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
    ];
    let row = 2;
    for (const q of quiz.questions) {
      setNumber(ws.getCell(row, 1), Number(q.order) + 1);
      setText(ws.getCell(row, 2), q.label);
      setNumber(ws.getCell(row, 3), q.respondents);
      if (q.correctCount == null) setText(ws.getCell(row, 4), "");
      else setNumber(ws.getCell(row, 4), q.correctCount);
      if (q.successRatePct == null) setText(ws.getCell(row, 5), "");
      else setPct(ws.getCell(row, 5), q.successRatePct);
      setText(ws.getCell(row, 6), q.correctionAvailable ? "oui" : "non");
      zebraRow(ws, row, headers.length);
      row += 1;
    }
    const dataEnd = row - 1;
    if (dataEnd >= 2) {
      chartSpecs.push({
        sheetName: "Quiz",
        title: "Taux de réussite quiz",
        type: "col",
        categoriesRange: `$A$2:$A$${dataEnd}`,
        series: [{ name: "Réussite", valuesRange: `$E$2:$E$${dataEnd}` }],
        anchor: { col: 7, row: 1 },
      });
    }
    setText(ws.getCell(row + 1, 1), "Note");
    setText(
      ws.getCell(row + 1, 2),
      "Les absences (non-réponses) ne sont pas comptées comme incorrectes.",
    );
    if (quiz.globalSuccessRatePct != null) {
      setText(ws.getCell(row + 2, 1), "Taux global");
      setPct(ws.getCell(row + 2, 2), quiz.globalSuccessRatePct);
    }
  }

  // —— 7 Chronologie ——
  {
    const ws = wb.addWorksheet("Chronologie", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheets.push("Chronologie");
    const headers = [
      "Période (début)",
      "Votes",
      "Cumul",
      "Intervalle (min)",
    ];
    headers.forEach((h, i) => {
      ws.getCell(1, i + 1).value = h;
    });
    applyTableHeader(ws, 1, headers.length);
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: headers.length },
    };
    ws.columns = [{ width: 22 }, { width: 10 }, { width: 10 }, { width: 14 }];
    const chrono = dataset?.chronology || { rows: [], peaks: [] };
    let row = 2;
    for (const p of chrono.rows || []) {
      setDate(ws.getCell(row, 1), p.bucketStart);
      setNumber(ws.getCell(row, 2), p.voteCount);
      setNumber(ws.getCell(row, 3), p.cumulative);
      setNumber(ws.getCell(row, 4), p.bucketMinutes);
      zebraRow(ws, row, headers.length);
      row += 1;
    }
    const dataEnd = row - 1;
    if (dataEnd >= 2) {
      chartSpecs.push({
        sheetName: "Chronologie",
        title: "Votes dans le temps",
        type: "line",
        categoriesRange: `$A$2:$A$${dataEnd}`,
        series: [
          { name: "Votes", valuesRange: `$B$2:$B$${dataEnd}` },
          { name: "Cumul", valuesRange: `$C$2:$C$${dataEnd}` },
        ],
        anchor: { col: 5, row: 1 },
      });
    }
    let noteRow = Math.max(row, 2) + 1;
    setText(ws.getCell(noteRow, 1), "Pics");
    if (!chrono.peaks?.length) {
      setText(ws.getCell(noteRow, 2), "Aucun pic (pas de votes).");
    } else if (chrono.peaks.length === 1) {
      setText(
        ws.getCell(noteRow, 2),
        `Pic vers ${chrono.peaks[0].bucketStart} (${chrono.peaks[0].voteCount} votes).`,
      );
    } else {
      setText(
        ws.getCell(noteRow, 2),
        `Pics ex æquo : ${chrono.peaks.map((p) => p.bucketStart).join(", ")} (${chrono.maxVotes} votes chacun).`,
      );
    }
  }

  const rawBuffer = Buffer.from(await wb.xlsx.writeBuffer());
  let chartsStatus = "FAIT";
  let charts = [];
  let buffer = rawBuffer;
  try {
    const injected = await injectNativeCharts(rawBuffer, chartSpecs);
    buffer = injected.buffer;
    charts = injected.injected;
    if (!chartSpecs.length) chartsStatus = "N/A (pas de données graphiques)";
    else if (!charts.length) chartsStatus = "PARTIEL";
  } catch (e) {
    chartsStatus = `PARTIEL — injection charts: ${e?.message || e}`;
    buffer = rawBuffer;
  }

  return {
    buffer,
    filename: buildExportFilename({
      eventTitle: event.title,
      kind: "excel",
      generatedAt: dataset?.generatedAt,
    }),
    sheets,
    charts,
    chartsStatus,
    chartSpecsCount: chartSpecs.length,
  };
}

module.exports = {
  buildExcelWorkbook,
};
