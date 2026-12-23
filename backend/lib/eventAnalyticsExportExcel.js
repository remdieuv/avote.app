/**
 * Lot 2B / 2B bis — classeur Excel professionnel (.xlsx).
 * ExcelJS 4.4 + charts OOXML natifs. Finitions V1 : libellés FR, autofilter
 * sur plages complètes, axes % 0–100, dates Europe/Paris, indicateurs Lot 2A.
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
  formatExportDateTimeFr,
  questionTypeLabelFr,
  questionStatusLabelFr,
  liveStateLabelFr,
} = require("./eventAnalyticsExportShared");
const { injectNativeCharts } = require("./excelNativeCharts");

const PCT_AXIS = { min: 0, max: 1, numFmt: "0%" };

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
  row.height = 24;
}

function zebraRow(ws, rowNumber, colCount) {
  if (rowNumber % 2 === 0) return;
  const row = ws.getRow(rowNumber);
  for (let c = 1; c <= colCount; c += 1) {
    row.getCell(c).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: `FF${AVOTE_ZEBRA}` },
    };
  }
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
  cell.font = { name: "Calibri", size: 11 };
}

function setPct(cell, pctValue) {
  cell.value = pctRatio(pctValue);
  cell.numFmt = "0.0%";
  cell.font = { name: "Calibri", size: 11 };
}

/** Date lisible Europe/Paris (pas d’ISO brut, pas de Date UTC ambigüe). */
function setDateFr(cell, iso) {
  cell.value = formatExportDateTimeFr(iso) || "";
  cell.font = { name: "Calibri", size: 11 };
  cell.alignment = { vertical: "middle", wrapText: true };
}

function sectionTitle(ws, cellRef, text) {
  setText(ws.getCell(cellRef), text, {
    bold: true,
    size: 12,
    color: AVOTE_PURPLE,
  });
}

function setAutoFilter(ws, headerRow, lastRow, colCount) {
  const end = Math.max(headerRow, lastRow);
  ws.autoFilter = {
    from: { row: headerRow, column: 1 },
    to: { row: end, column: colCount },
  };
}

/**
 * @param {object} dataset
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
  const segments = Array.isArray(dataset?.segments) ? dataset.segments : [];

  // —— 1 Synthèse ——
  {
    const ws = wb.addWorksheet("Synthèse", {
      views: [{ state: "frozen", ySplit: 1 }],
      properties: { defaultRowHeight: 18 },
    });
    sheets.push("Synthèse");
    ws.columns = [{ width: 32 }, { width: 56 }, { width: 18 }, { width: 18 }];

    setText(ws.getCell("A1"), "AVOTE — Rapport statistiques", {
      bold: true,
      size: 16,
      color: AVOTE_PURPLE_DARK,
    });
    ws.getRow(1).height = 26;

    sectionTitle(ws, "A3", "Identité de l’événement");
    setText(ws.getCell("A4"), "Identité");
    setText(ws.getCell("B4"), "AVOTE");
    setText(ws.getCell("A5"), "Événement");
    setText(ws.getCell("B5"), event.title || "");
    setText(ws.getCell("A6"), "Organisateur");
    setText(ws.getCell("B6"), event.organizerName || "—");
    setText(ws.getCell("A7"), "Date");
    setDateFr(ws.getCell("B7"), event.startsAt);
    setText(ws.getCell("A8"), "Lieu");
    setText(
      ws.getCell("B8"),
      [event.venue, event.city].filter(Boolean).join(" · ") || "—",
    );
    setText(ws.getCell("A9"), "État");
    setText(ws.getCell("B9"), liveStateLabelFr(event.liveState));
    setText(ws.getCell("A10"), "Généré le");
    setDateFr(
      ws.getCell("B10"),
      dataset?.generatedAt instanceof Date
        ? dataset.generatedAt
        : new Date(),
    );
    setText(ws.getCell("A11"), "Périmètre");
    setText(ws.getCell("B11"), scope.scopeLabel || "Événement complet");
    setText(ws.getCell("A12"), "Filtres");
    setText(ws.getCell("B12"), scope.filtersSummary || "Aucun");

    const kpis = lot2a?.synthesis?.kpis || {};
    sectionTitle(ws, "A14", "Indicateurs clés");
    const kpiRows = [
      ["Participants uniques", Number(kpis.participantsUnique) || Number(dataset?.participantsUnique) || 0],
      ["Questions", Number(kpis.questionsCount) || 0],
      ["Votes / sélections", Number(kpis.totalVotes) || 0],
      ["Taux réponse moyen", Number(kpis.avgResponseRatePct) || 0, "pct"],
    ];
    let r = 15;
    for (const [label, val, kind] of kpiRows) {
      setText(ws.getCell(`A${r}`), label);
      if (kind === "pct") setPct(ws.getCell(`B${r}`), val);
      else setNumber(ws.getCell(`B${r}`), val);
      r += 1;
    }

    sectionTitle(ws, `A${r + 1}`, "Faits marquants");
    let hr = r + 2;
    const highlights = Array.isArray(lot2a?.synthesis?.highlights)
      ? lot2a.synthesis.highlights
      : [];
    if (!highlights.length) {
      setText(ws.getCell(`A${hr}`), "Aucun fait marquant calculé sur ce périmètre.");
    } else {
      for (const h of highlights) {
        setText(ws.getCell(`A${hr}`), h.text || "");
        ws.getCell(`A${hr}`).alignment = { wrapText: true, vertical: "middle" };
        ws.getRow(hr).height = 28;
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
    ws.columns = [
      { width: 8 },
      { width: 44 },
      { width: 16 },
      { width: 12 },
      { width: 14 },
      { width: 18 },
      { width: 12 },
    ];

    let row = 1;
    const eng = lot2a?.engagement;
    const extremes = lot2a?.participationExtremes;

    sectionTitle(ws, `A${row}`, "Synthèse participation");
    row += 1;
    if (eng) {
      setText(ws.getCell(row, 1), "Participation complète");
      setPct(ws.getCell(row, 2), eng.completeParticipationRatePct || 0);
      row += 1;
      setText(ws.getCell(row, 1), "Moy. questions répondues");
      setNumber(ws.getCell(row, 2), eng.avgQuestionsAnswered || 0);
      row += 1;
      for (const cat of eng.categories || []) {
        setText(ws.getCell(row, 1), cat.label || cat.id);
        setNumber(ws.getCell(row, 2), cat.participants || 0);
        setPct(ws.getCell(row, 3), cat.pct || 0);
        row += 1;
      }
    }
    if (extremes && extremes.kind !== "empty") {
      setText(ws.getCell(row, 1), "Taux moyen");
      setPct(ws.getCell(row, 2), extremes.avgRatePct || 0);
      row += 1;
      setText(ws.getCell(row, 1), "Taux max");
      setPct(ws.getCell(row, 2), extremes.max?.[0]?.responseRatePct || 0);
      row += 1;
      setText(ws.getCell(row, 1), "Taux min");
      setPct(ws.getCell(row, 2), extremes.min?.[0]?.responseRatePct || 0);
      row += 1;
      setText(ws.getCell(row, 1), "Écart max−min (pts)");
      setNumber(ws.getCell(row, 2), extremes.gapPct || 0);
      row += 1;
    }
    if (segments.length) {
      setText(ws.getCell(row, 1), "Par type", { bold: true, color: AVOTE_PURPLE });
      row += 1;
      for (const s of segments) {
        setText(ws.getCell(row, 1), questionTypeLabelFr(s.type));
        setNumber(ws.getCell(row, 2), s.questions || 0);
        setNumber(ws.getCell(row, 3), s.voteCount || 0);
        setPct(ws.getCell(row, 4), s.avgResponseRatePct || 0);
        row += 1;
      }
    }

    row += 1;
    const headerRow = row;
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
      ws.getCell(headerRow, i + 1).value = h;
    });
    applyTableHeader(ws, headerRow, headers.length);

    row = headerRow + 1;
    const dataStart = row;
    for (const q of questions) {
      setNumber(ws.getCell(row, 1), Number(q.order) + 1);
      setText(ws.getCell(row, 2), q.label);
      setText(ws.getCell(row, 3), questionTypeLabelFr(q.type));
      setText(ws.getCell(row, 4), questionStatusLabelFr(q.status));
      setNumber(ws.getCell(row, 5), q.participants);
      setNumber(ws.getCell(row, 6), q.voteCount);
      setPct(ws.getCell(row, 7), q.responseRatePct);
      ws.getRow(row).height = Math.max(18, Math.ceil(String(q.label || "").length / 40) * 15);
      zebraRow(ws, row, headers.length);
      row += 1;
    }
    const dataEnd = Math.max(dataStart, row - 1);
    setAutoFilter(ws, headerRow, dataEnd, headers.length);

    if (questions.length > 0) {
      chartSpecs.push({
        sheetName: "Participation",
        title: "Taux de participation par question",
        type: "col",
        categoriesRange: `$A$${dataStart}:$A$${dataEnd}`,
        series: [{ name: "Taux", valuesRange: `$G$${dataStart}:$G$${dataEnd}` }],
        valueAxis: PCT_AXIS,
        anchor: { col: 8, row: headerRow - 1 },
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
      "Bonne réponse",
    ];
    headers.forEach((h, i) => {
      ws.getCell(1, i + 1).value = h;
    });
    applyTableHeader(ws, 1, headers.length);
    ws.columns = [
      { width: 8 },
      { width: 40 },
      { width: 16 },
      { width: 12 },
      { width: 12 },
      { width: 8 },
      { width: 28 },
      { width: 12 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
    ];
    let row = 2;
    for (const q of questions) {
      const opts = Array.isArray(q.options) ? q.options : [];
      if (!opts.length) {
        setNumber(ws.getCell(row, 1), Number(q.order) + 1);
        setText(ws.getCell(row, 2), q.label);
        setText(ws.getCell(row, 3), questionTypeLabelFr(q.type));
        setText(ws.getCell(row, 4), questionStatusLabelFr(q.status));
        setNumber(ws.getCell(row, 5), q.participants);
        zebraRow(ws, row, headers.length);
        row += 1;
        continue;
      }
      for (const o of opts) {
        setNumber(ws.getCell(row, 1), Number(q.order) + 1);
        setText(ws.getCell(row, 2), q.label);
        setText(ws.getCell(row, 3), questionTypeLabelFr(q.type));
        setText(ws.getCell(row, 4), questionStatusLabelFr(q.status));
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
        ws.getRow(row).height = Math.max(
          18,
          Math.ceil(String(q.label || "").length / 36) * 14,
        );
        zebraRow(ws, row, headers.length);
        row += 1;
      }
    }
    setAutoFilter(ws, 1, Math.max(1, row - 1), headers.length);
  }

  // —— 4 Tendances ——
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
      "Répondants",
      "% tête",
      "Votes dominante",
      "Écart votes 1–2",
      "Écart % (pts)",
      "Ex æquo",
      "Options en tête",
    ];
    headers.forEach((h, i) => {
      ws.getCell(1, i + 1).value = h;
    });
    applyTableHeader(ws, 1, headers.length);
    ws.columns = [
      { width: 8 },
      { width: 40 },
      { width: 10 },
      { width: 12 },
      { width: 10 },
      { width: 14 },
      { width: 14 },
      { width: 12 },
      { width: 10 },
      { width: 36 },
    ];
    let row = 2;
    for (const s of trends.scored) {
      const q = questions.find((qq) => String(qq.id) === String(s.id));
      const topVotes = (s.top || []).reduce(
        (a, o) => a + (Number(o.voteCount) || 0),
        0,
      );
      const secondVotes = s.second ? Number(s.second.voteCount) || 0 : 0;
      const gapVotes = s.tiedForFirst ? 0 : Math.max(0, topVotes - secondVotes);
      setNumber(ws.getCell(row, 1), Number(s.order) + 1);
      setText(ws.getCell(row, 2), s.label);
      setNumber(ws.getCell(row, 3), s.voteCount);
      setNumber(ws.getCell(row, 4), q?.participants ?? "");
      setPct(ws.getCell(row, 5), s.topPct);
      setNumber(ws.getCell(row, 6), topVotes);
      setNumber(ws.getCell(row, 7), gapVotes);
      setNumber(ws.getCell(row, 8), s.gapPct);
      setText(ws.getCell(row, 9), s.tiedForFirst ? "oui" : "non");
      setText(
        ws.getCell(row, 10),
        (s.top || []).map((o) => o.label).join(" / "),
      );
      ws.getRow(row).height = Math.max(18, Math.ceil(String(s.label || "").length / 36) * 14);
      zebraRow(ws, row, headers.length);
      row += 1;
    }
    const dataEnd = row - 1;
    setAutoFilter(ws, 1, dataEnd, headers.length);
    if (dataEnd >= 2) {
      chartSpecs.push({
        sheetName: "Tendances",
        title: "Consensus (% option dominante)",
        type: "bar",
        categoriesRange: `$A$2:$A$${dataEnd}`,
        series: [{ name: "% tête", valuesRange: `$E$2:$E$${dataEnd}` }],
        valueAxis: PCT_AXIS,
        anchor: { col: 11, row: 1 },
      });
    }
    let noteRow = row + 1;
    for (const obs of trends.observations || []) {
      setText(ws.getCell(noteRow, 1), obs);
      noteRow += 1;
    }
  }

  // —— 5 Choix multiples ——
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
      "% sélections",
      "Note",
    ];
    headers.forEach((h, i) => {
      ws.getCell(1, i + 1).value = h;
    });
    applyTableHeader(ws, 1, headers.length);
    ws.columns = [
      { width: 8 },
      { width: 36 },
      { width: 12 },
      { width: 12 },
      { width: 18 },
      { width: 28 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
      { width: 40 },
    ];
    let row = 2;
    for (const q of multi.questions) {
      const totalSel = Number(q.selections) || 0;
      for (const o of q.options || []) {
        const sel = Number(o.voteCount) || 0;
        const pctSel =
          totalSel > 0 ? Math.round((sel / totalSel) * 1000) / 10 : 0;
        setNumber(ws.getCell(row, 1), Number(q.order) + 1);
        setText(ws.getCell(row, 2), q.label);
        setNumber(ws.getCell(row, 3), q.participants);
        setNumber(ws.getCell(row, 4), q.selections);
        setNumber(ws.getCell(row, 5), q.avgOptionsPerRespondent);
        setText(ws.getCell(row, 6), o.label);
        setNumber(ws.getCell(row, 7), sel);
        setPct(ws.getCell(row, 8), o.respondentPct);
        setPct(ws.getCell(row, 9), pctSel);
        setText(
          ws.getCell(row, 10),
          "Le total des % répondants peut dépasser 100 %",
        );
        zebraRow(ws, row, headers.length);
        row += 1;
      }
    }
    setAutoFilter(ws, 1, Math.max(1, row - 1), headers.length);
  }

  // —— 6 Quiz ——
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
      "Incorrectes",
      "Taux réussite",
      "Correction dispo",
    ];
    headers.forEach((h, i) => {
      ws.getCell(1, i + 1).value = h;
    });
    applyTableHeader(ws, 1, headers.length);
    ws.columns = [
      { width: 8 },
      { width: 42 },
      { width: 18 },
      { width: 14 },
      { width: 12 },
      { width: 14 },
      { width: 14 },
    ];
    let row = 2;
    for (const q of quiz.questions) {
      const evaluable = Number(q.respondents) || 0;
      const correct =
        q.correctCount == null ? null : Number(q.correctCount) || 0;
      const incorrect =
        correct == null || !q.correctionAvailable
          ? null
          : Math.max(0, evaluable - correct);
      setNumber(ws.getCell(row, 1), Number(q.order) + 1);
      setText(ws.getCell(row, 2), q.label);
      setNumber(ws.getCell(row, 3), evaluable);
      if (correct == null) setText(ws.getCell(row, 4), "");
      else setNumber(ws.getCell(row, 4), correct);
      if (incorrect == null) setText(ws.getCell(row, 5), "");
      else setNumber(ws.getCell(row, 5), incorrect);
      if (q.successRatePct == null) setText(ws.getCell(row, 6), "");
      else setPct(ws.getCell(row, 6), q.successRatePct);
      setText(ws.getCell(row, 7), q.correctionAvailable ? "oui" : "non");
      ws.getRow(row).height = Math.max(18, Math.ceil(String(q.label || "").length / 38) * 14);
      zebraRow(ws, row, headers.length);
      row += 1;
    }
    const dataEnd = row - 1;
    setAutoFilter(ws, 1, dataEnd, headers.length);
    if (dataEnd >= 2) {
      chartSpecs.push({
        sheetName: "Quiz",
        title: "Taux de réussite quiz",
        type: "col",
        categoriesRange: `$A$2:$A$${dataEnd}`,
        series: [{ name: "Réussite", valuesRange: `$F$2:$F$${dataEnd}` }],
        valueAxis: PCT_AXIS,
        anchor: { col: 8, row: 1 },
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
    ws.columns = [{ width: 22 }, { width: 10 }, { width: 10 }, { width: 14 }];
    const chrono = dataset?.chronology || { rows: [], peaks: [] };
    let row = 2;
    for (const p of chrono.rows || []) {
      setText(
        ws.getCell(row, 1),
        p.bucketLabel || formatExportDateTimeFr(p.bucketStart),
      );
      setNumber(ws.getCell(row, 2), p.voteCount);
      setNumber(ws.getCell(row, 3), p.cumulative);
      setNumber(ws.getCell(row, 4), p.bucketMinutes);
      zebraRow(ws, row, headers.length);
      row += 1;
    }
    const dataEnd = Math.max(1, row - 1);
    setAutoFilter(ws, 1, dataEnd, headers.length);
    if ((chrono.rows || []).length >= 1) {
      chartSpecs.push({
        sheetName: "Chronologie",
        title: "Votes dans le temps",
        type: "line",
        categoriesRange: `$A$2:$A$${Math.max(2, dataEnd)}`,
        series: [
          { name: "Votes", valuesRange: `$B$2:$B$${Math.max(2, dataEnd)}` },
          { name: "Cumul", valuesRange: `$C$2:$C$${Math.max(2, dataEnd)}` },
        ],
        // Échelle données (pas 0–100 %) — point unique OK
        valueAxis: {},
        anchor: { col: 5, row: 1 },
      });
    }
    let noteRow = Math.max(row, 2) + 1;
    setText(ws.getCell(noteRow, 1), "Pics");
    if (!chrono.peaks?.length) {
      setText(ws.getCell(noteRow, 2), "Aucun pic (pas de votes).");
    } else if (chrono.peaks.length === 1) {
      const label =
        chrono.peaks[0].bucketLabel ||
        formatExportDateTimeFr(chrono.peaks[0].bucketStart);
      setText(
        ws.getCell(noteRow, 2),
        `Pic vers ${label} (${chrono.peaks[0].voteCount} votes).`,
      );
    } else {
      const labels = chrono.peaks
        .map((p) => p.bucketLabel || formatExportDateTimeFr(p.bucketStart))
        .join(", ");
      setText(
        ws.getCell(noteRow, 2),
        `Pics ex æquo : ${labels} (${chrono.maxVotes} votes chacun).`,
      );
    }
  }

  const contributionRows = Array.isArray(dataset?.contributionExports)
    ? dataset.contributionExports
    : [];
  if (contributionRows.length) {
    const sheet = wb.addWorksheet("Contributions");
    sheet.addRow([
      "Question",
      "Type",
      "Texte ou terme",
      "État",
      "Occurrences",
      "Pourcentage approuvé",
      "Date",
    ]);
    for (const row of contributionRows) {
      sheet.addRow([
        sanitizeExportCell(row.question),
        row.kind === "word_cloud" ? "Nuage de mots" : "Texte libre",
        sanitizeExportCell(row.text),
        row.status || "",
        row.kind === "word_cloud" ? Number(row.count) || 0 : "",
        row.kind === "word_cloud" ? row.percent : "",
        row.createdAt || "",
      ]);
    }
    sheets.push("Contributions");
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
