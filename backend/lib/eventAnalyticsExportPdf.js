/**
 * Lot 3 — Rapport événementiel PDF professionnel (A4 portrait).
 * PDFKit : Railway-friendly, texte sélectionnable, accents FR (DejaVu),
 * graphiques vectoriels, pagination auto. Pas de headless / service payant.
 */

const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const {
  AVOTE_PURPLE,
  AVOTE_PURPLE_DARK,
  AVOTE_ZEBRA,
  EXPORT_DISPLAY_TZ,
  buildExportFilename,
  formatExportDateTimeFr,
  questionTypeLabelFr,
  questionStatusLabelFr,
  liveStateLabelFr,
  pctRespondents,
} = require("./eventAnalyticsExportShared");
const {
  resolveDeliverableMediaUrl,
  isProtectedUrlMarker,
} = require("./protectedMedia");

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 48;
const MARGIN_TOP = 56;
const MARGIN_BOTTOM = 48;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const HEADER_H = 28;
const FOOTER_H = 22;

const PURPLE = `#${AVOTE_PURPLE}`;
const PURPLE_DARK = `#${AVOTE_PURPLE_DARK}`;
const ZEBRA = `#${AVOTE_ZEBRA}`;
const INK = "#1f2937";
const MUTED = "#64748b";
const RULE = "#e2e8f0";

const ASSETS = path.join(__dirname, "..", "assets");
const FONT_REG = path.join(ASSETS, "fonts", "DejaVuSans.ttf");
const FONT_BOLD = path.join(ASSETS, "fonts", "DejaVuSans-Bold.ttf");
const LOGO_PATH = path.join(ASSETS, "brand", "avote-logo.png");
const WORDMARK_PATH = path.join(ASSETS, "brand", "avote-wordmark.png");

/**
 * Charge une image couverture via mécanismes sécurisés existants.
 * Échec → null (le PDF continue sans image).
 * @param {{ landingCoverUrl?: string|null; mediaProtectionEnabled?: boolean }} event
 * @param {(url: string|null|undefined) => string|null} absolutize
 * @returns {Promise<Buffer|null>}
 */
async function loadCoverImageBuffer(event, absolutize) {
  try {
    const stored =
      typeof event?.landingCoverUrl === "string" && event.landingCoverUrl.trim()
        ? event.landingCoverUrl.trim()
        : null;
    if (!stored) return null;
    const publicId = isProtectedUrlMarker(stored)
      ? stored.replace(/^protected:\/\//, "")
      : null;
    const url = resolveDeliverableMediaUrl(
      stored,
      publicId,
      { mediaProtectionEnabled: Boolean(event?.mediaProtectionEnabled) },
      typeof absolutize === "function" ? absolutize : (u) => u || null,
      { width: 1200 },
    );
    if (!url || typeof url !== "string") return null;
    if (url.startsWith("/") || url.startsWith("file:")) {
      const local = url.startsWith("file:")
        ? url.replace(/^file:\/\//, "")
        : url;
      if (fs.existsSync(local)) return fs.readFileSync(local);
      return null;
    }
    if (!/^https?:\/\//i.test(url)) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        redirect: "follow",
        headers: { Accept: "image/*" },
      });
      if (!res.ok) return null;
      const ct = String(res.headers.get("content-type") || "");
      if (ct && !ct.startsWith("image/") && !ct.includes("octet-stream")) {
        return null;
      }
      const ab = await res.arrayBuffer();
      const buf = Buffer.from(ab);
      if (buf.length < 32 || buf.length > 8_000_000) return null;
      return buf;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

function safeText(value) {
  if (value == null) return "";
  return String(value).replace(/\u0000/g, "");
}

function fmtPct(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "0 %";
  const r = Math.round(v * 10) / 10;
  return `${String(r).replace(".", ",")} %`;
}

function fmtNum(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "0";
  return new Intl.NumberFormat("fr-FR").format(v);
}

/**
 * @param {object} dataset
 * @param {{ coverImageBuffer?: Buffer|null; absolutize?: Function }} [opts]
 */
async function buildPdfReport(dataset, opts = {}) {
  const event = dataset?.event || {};
  const scope = dataset?.scope || {};
  const lot2a = dataset?.lot2a || {};
  const questions = Array.isArray(dataset?.questionsDetailed)
    ? dataset.questionsDetailed
    : [];
  const segments = Array.isArray(dataset?.segments) ? dataset.segments : [];
  const chronology = dataset?.chronology || { rows: [], peaks: [] };
  const generatedAt =
    dataset?.generatedAt instanceof Date ? dataset.generatedAt : new Date();

  let coverBuf = opts.coverImageBuffer || null;
  if (coverBuf == null && opts.skipCoverFetch !== true) {
    coverBuf = await loadCoverImageBuffer(event, opts.absolutize);
  }

  const doc = new PDFDocument({
    size: "A4",
    margins: {
      top: MARGIN_TOP,
      bottom: MARGIN_BOTTOM,
      left: MARGIN_X,
      right: MARGIN_X,
    },
    info: {
      Title: `Rapport événementiel — ${safeText(event.title) || "AVOTE"}`,
      Author: "AVOTE",
      Subject: "Rapport événementiel",
      Creator: "AVOTE",
      Keywords: "AVOTE, rapport, statistiques",
    },
    autoFirstPage: true,
    bufferPages: true,
  });

  doc.registerFont("Avote", FONT_REG);
  doc.registerFont("Avote-Bold", FONT_BOLD);
  doc.font("Avote");

  /** @type {Buffer[]} */
  const chunks = [];
  const done = new Promise((resolve, reject) => {
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const ctx = {
    doc,
    eventTitle: safeText(event.title) || "Événement",
    pageBottom: PAGE_H - MARGIN_BOTTOM - FOOTER_H,
    y: MARGIN_TOP + HEADER_H,
  };

  const contentBottom = () => ctx.pageBottom;

  function resetY() {
    ctx.y = MARGIN_TOP + HEADER_H + 8;
  }

  function ensureSpace(needed) {
    if (ctx.y + needed <= contentBottom()) return;
    doc.addPage();
    resetY();
  }

  function drawRule(y) {
    doc
      .strokeColor(RULE)
      .lineWidth(0.6)
      .moveTo(MARGIN_X, y)
      .lineTo(PAGE_W - MARGIN_X, y)
      .stroke();
  }

  function sectionHeading(title, optsH = {}) {
    const h = optsH.keepWith || 36;
    ensureSpace(h + 8);
    doc
      .fillColor(PURPLE_DARK)
      .font("Avote-Bold")
      .fontSize(14)
      .text(title, MARGIN_X, ctx.y, { width: CONTENT_W });
    ctx.y = doc.y + 4;
    drawRule(ctx.y);
    ctx.y += 10;
    doc.fillColor(INK).font("Avote").fontSize(10);
  }

  function paragraph(text, style = {}) {
    const t = safeText(text);
    if (!t) return;
    const size = style.size || 10;
    const leading = style.leading || size + 3;
    doc.font(style.bold ? "Avote-Bold" : "Avote").fontSize(size);
    const h = doc.heightOfString(t, { width: CONTENT_W, lineGap: 2 });
    ensureSpace(h + 4);
    doc
      .fillColor(style.color || INK)
      .text(t, MARGIN_X, ctx.y, {
        width: CONTENT_W,
        lineGap: 2,
        align: style.align || "left",
      });
    ctx.y = doc.y + (style.after || 6);
  }

  function kvRow(label, value) {
    const lab = safeText(label);
    const val = safeText(value) || "—";
    ensureSpace(16);
    doc
      .font("Avote-Bold")
      .fontSize(9)
      .fillColor(MUTED)
      .text(lab, MARGIN_X, ctx.y, { width: 130, continued: false });
    doc
      .font("Avote")
      .fontSize(10)
      .fillColor(INK)
      .text(val, MARGIN_X + 130, ctx.y, { width: CONTENT_W - 130 });
    ctx.y = Math.max(doc.y, ctx.y + 14) + 2;
  }

  function kpiBox(x, y, w, h, label, value) {
    doc
      .roundedRect(x, y, w, h, 4)
      .fillAndStroke(ZEBRA, RULE);
    doc
      .fillColor(MUTED)
      .font("Avote")
      .fontSize(8)
      .text(label, x + 8, y + 8, { width: w - 16 });
    doc
      .fillColor(PURPLE_DARK)
      .font("Avote-Bold")
      .fontSize(16)
      .text(value, x + 8, y + 24, { width: w - 16 });
  }

  /**
   * Barres horizontales 0–100 % (vectoriel).
   * @param {Array<{ label: string; pct: number; note?: string }>} items
   */
  function drawHBars(items, optsB = {}) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) {
      paragraph(optsB.emptyLabel || "Aucune réponse", { color: MUTED, after: 8 });
      return;
    }
    const labelW = Math.min(180, Math.floor(CONTENT_W * 0.38));
    const barMax = CONTENT_W - labelW - 48;
    const rowH = 16;
    const blockH = list.length * rowH + 8;
    ensureSpace(Math.min(blockH, 120));
    for (const item of list) {
      ensureSpace(rowH + 2);
      const pct = Math.max(0, Math.min(100, Number(item.pct) || 0));
      const label = safeText(item.label) || "—";
      doc
        .font("Avote")
        .fontSize(8)
        .fillColor(INK)
        .text(label, MARGIN_X, ctx.y, {
          width: labelW - 4,
          height: rowH - 2,
          ellipsis: true,
        });
      const bx = MARGIN_X + labelW;
      const by = ctx.y + 3;
      doc.rect(bx, by, barMax, 8).fillAndStroke("#f1f5f9", RULE);
      const bw = (barMax * pct) / 100;
      if (bw > 0) {
        doc.rect(bx, by, bw, 8).fill(PURPLE);
      }
      doc
        .font("Avote")
        .fontSize(8)
        .fillColor(MUTED)
        .text(fmtPct(pct), bx + barMax + 4, ctx.y, { width: 44 });
      ctx.y += rowH;
    }
    ctx.y += 6;
  }

  /**
   * Mini chronologie en barres verticales.
   */
  function drawTimelineBars(rows) {
    const pts = (Array.isArray(rows) ? rows : []).filter(
      (r) => Number(r.voteCount) >= 0,
    );
    if (!pts.length) {
      paragraph("Aucun vote sur la période.", { color: MUTED });
      return;
    }
    const chartH = 90;
    const chartW = CONTENT_W;
    ensureSpace(chartH + 36);
    const maxV = Math.max(1, ...pts.map((p) => Number(p.voteCount) || 0));
    const gap = pts.length === 1 ? chartW * 0.4 : 2;
    const barW =
      pts.length === 1
        ? Math.min(40, chartW * 0.2)
        : Math.max(1.5, (chartW - gap * (pts.length - 1)) / pts.length);
    const baseY = ctx.y + chartH;
    doc.strokeColor(RULE).lineWidth(0.5);
    doc
      .moveTo(MARGIN_X, baseY)
      .lineTo(MARGIN_X + chartW, baseY)
      .stroke();
    let x = MARGIN_X + (pts.length === 1 ? (chartW - barW) / 2 : 0);
    for (const p of pts) {
      const v = Number(p.voteCount) || 0;
      const h = (v / maxV) * (chartH - 4);
      if (h > 0) {
        doc.rect(x, baseY - h, barW, h).fill(PURPLE);
      }
      x += barW + (pts.length === 1 ? 0 : gap);
    }
    ctx.y = baseY + 8;
    const bucketMin = Number(dataset?.timeline?.bucketMinutes) || 1;
    paragraph(
      `Granularité : ${bucketMin} min · ${pts.length} point${pts.length > 1 ? "s" : ""} · max ${fmtNum(maxV)} vote(s)`,
      { size: 8, color: MUTED, after: 4 },
    );
    if (chronology.peaks?.length) {
      if (chronology.peaks.length === 1) {
        const p = chronology.peaks[0];
        paragraph(
          `Pic vers ${p.bucketLabel || formatExportDateTimeFr(p.bucketStart)} (${fmtNum(p.voteCount)} votes).`,
          { size: 9, after: 6 },
        );
      } else {
        const labels = chronology.peaks
          .map((p) => p.bucketLabel || formatExportDateTimeFr(p.bucketStart))
          .join(", ");
        paragraph(
          `Pics ex æquo : ${labels} (${fmtNum(chronology.maxVotes)} votes chacun).`,
          { size: 9, after: 6 },
        );
      }
    }
  }

  // ═══════════════════════════════════════════════
  // 1. Couverture
  // ═══════════════════════════════════════════════
  {
    resetY();
    try {
      if (fs.existsSync(WORDMARK_PATH)) {
        doc.image(WORDMARK_PATH, MARGIN_X, ctx.y, { height: 28 });
        ctx.y += 40;
      } else if (fs.existsSync(LOGO_PATH)) {
        doc.image(LOGO_PATH, MARGIN_X, ctx.y, { height: 36 });
        ctx.y += 48;
      }
    } catch {
      /* logo optionnel */
    }

    doc
      .fillColor(PURPLE)
      .font("Avote-Bold")
      .fontSize(11)
      .text("AVOTE", MARGIN_X, ctx.y);
    ctx.y = doc.y + 10;

    doc
      .fillColor(PURPLE_DARK)
      .font("Avote-Bold")
      .fontSize(22)
      .text("Rapport événementiel", MARGIN_X, ctx.y, { width: CONTENT_W });
    ctx.y = doc.y + 8;

    doc
      .fillColor(INK)
      .font("Avote-Bold")
      .fontSize(16)
      .text(ctx.eventTitle, MARGIN_X, ctx.y, { width: CONTENT_W });
    ctx.y = doc.y + 14;

    if (coverBuf) {
      try {
        const maxH = 200;
        ensureSpace(maxH + 8);
        doc.image(coverBuf, MARGIN_X, ctx.y, {
          fit: [CONTENT_W, maxH],
          align: "center",
        });
        ctx.y += maxH + 12;
      } catch {
        /* image absente / invalide → sobre */
      }
    }

    const place = [event.venue, event.city].filter(Boolean).join(" · ") || null;
    kvRow("Organisateur", event.organizerName || null);
    kvRow(
      "Date",
      event.startsAt ? formatExportDateTimeFr(event.startsAt) : null,
    );
    if (place) kvRow("Lieu", place);
    kvRow("État", liveStateLabelFr(event.liveState));
    kvRow("Généré le", formatExportDateTimeFr(generatedAt));
    kvRow("Périmètre", scope.scopeLabel || "Événement complet");
    kvRow("Filtres", scope.filtersSummary || "Aucun");
  }

  // ═══════════════════════════════════════════════
  // 2. Synthèse
  // ═══════════════════════════════════════════════
  {
    doc.addPage();
    resetY();
    sectionHeading("2. Synthèse");
    const kpis = lot2a?.synthesis?.kpis || {};
    const kpiDefs = [
      [
        "Participants uniques",
        fmtNum(
          Number(kpis.participantsUnique) ||
            Number(dataset?.participantsUnique) ||
            0,
        ),
      ],
      ["Questions", fmtNum(Number(kpis.questionsCount) || questions.length || 0)],
      [
        "Votes / sélections",
        fmtNum(Number(kpis.totalVotes) || 0),
      ],
      [
        "Taux réponse moyen",
        fmtPct(Number(kpis.avgResponseRatePct) || 0),
      ],
    ];
    const boxW = (CONTENT_W - 18) / 2;
    const boxH = 52;
    ensureSpace(boxH * 2 + 20);
    for (let i = 0; i < 4; i += 1) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      kpiBox(
        MARGIN_X + col * (boxW + 18),
        ctx.y + row * (boxH + 10),
        boxW,
        boxH,
        kpiDefs[i][0],
        kpiDefs[i][1],
      );
    }
    ctx.y += boxH * 2 + 24;

    paragraph("Faits marquants", { bold: true, size: 11, color: PURPLE_DARK, after: 6 });
    const highlights = Array.isArray(lot2a?.synthesis?.highlights)
      ? lot2a.synthesis.highlights
      : [];
    if (!highlights.length) {
      paragraph("Aucun fait marquant calculé sur ce périmètre.", {
        color: MUTED,
      });
    } else {
      for (const h of highlights) {
        paragraph(`• ${safeText(h.text || h)}`, { after: 4 });
      }
    }
  }

  // ═══════════════════════════════════════════════
  // 3. Participation
  // ═══════════════════════════════════════════════
  {
    doc.addPage();
    resetY();
    sectionHeading("3. Participation");

    const eng = lot2a?.engagement;
    const extremes = lot2a?.participationExtremes;
    if (eng) {
      paragraph("Agrégats d’engagement", {
        bold: true,
        size: 11,
        color: PURPLE_DARK,
        after: 4,
      });
      kvRow(
        "Participation complète",
        fmtPct(eng.completeParticipationRatePct || 0),
      );
      kvRow(
        "Moy. questions répondues",
        fmtNum(eng.avgQuestionsAnswered || 0),
      );
      for (const cat of eng.categories || []) {
        kvRow(
          cat.label || cat.id,
          `${fmtNum(cat.participants || 0)} (${fmtPct(cat.pct || 0)})`,
        );
      }
    }
    if (extremes && extremes.kind !== "empty") {
      ctx.y += 4;
      paragraph("Extrêmes de participation", {
        bold: true,
        size: 11,
        color: PURPLE_DARK,
        after: 4,
      });
      kvRow("Taux moyen", fmtPct(extremes.avgRatePct || 0));
      kvRow(
        "Taux max",
        fmtPct(extremes.max?.[0]?.responseRatePct || 0),
      );
      kvRow(
        "Taux min",
        fmtPct(extremes.min?.[0]?.responseRatePct || 0),
      );
      kvRow("Écart max−min (pts)", fmtNum(extremes.gapPct || 0));
    }

    if (segments.length) {
      ctx.y += 4;
      paragraph("Par type de question", {
        bold: true,
        size: 11,
        color: PURPLE_DARK,
        after: 4,
      });
      for (const s of segments) {
        kvRow(
          questionTypeLabelFr(s.type),
          `${fmtNum(s.questions)} q. · ${fmtNum(s.voteCount)} votes · taux moy. ${fmtPct(s.avgResponseRatePct)}`,
        );
      }
    }

    ctx.y += 6;
    paragraph("Taux de participation par question", {
      bold: true,
      size: 11,
      color: PURPLE_DARK,
      after: 4,
    });
    drawHBars(
      questions.map((q) => ({
        label: `Q${Number(q.order) + 1} · ${safeText(q.label)}`,
        pct: Number(q.responseRatePct) || 0,
      })),
      { emptyLabel: "Aucune question dans ce périmètre." },
    );

    ctx.y += 4;
    paragraph("Chronologie des votes", {
      bold: true,
      size: 11,
      color: PURPLE_DARK,
      after: 4,
    });
    drawTimelineBars(chronology.rows || []);
  }

  // ═══════════════════════════════════════════════
  // 4. Résultats par question
  // ═══════════════════════════════════════════════
  {
    doc.addPage();
    resetY();
    sectionHeading("4. Résultats par question");

    if (!questions.length) {
      paragraph("Aucune question dans ce périmètre.", { color: MUTED });
    }

    for (const q of questions) {
      const opts = Array.isArray(q.options) ? q.options : [];
      const type = String(q.type || "");
      const isMulti = type === "multiple";
      const isQuiz = type === "quiz";
      const isAggOnly = Boolean(q.aggregateOnly) || type === "lead" || type === "contest";
      const barItems = opts.map((o) => ({
        label: safeText(o.label),
        pct: isMulti
          ? Number(o.pctRespondents) ||
            pctRespondents(o.selections ?? o.voteCount, q.participants)
          : Number(o.pctRespondents) ||
            Number(o.pctSelections) ||
            Number(o.votePct) ||
            0,
      }));
      const chartH = opts.length ? opts.length * 16 + 20 : 20;
      const blockNeed = 72 + (isAggOnly || !opts.length ? 20 : chartH);
      ensureSpace(Math.min(blockNeed, 160));

      doc
        .fillColor(PURPLE_DARK)
        .font("Avote-Bold")
        .fontSize(11)
        .text(
          `Q${Number(q.order) + 1} — ${safeText(q.label)}`,
          MARGIN_X,
          ctx.y,
          { width: CONTENT_W },
        );
      ctx.y = doc.y + 4;

      const meta = [
        questionTypeLabelFr(type),
        questionStatusLabelFr(q.status),
        `${fmtNum(q.participants)} répondant(s)`,
        `${fmtNum(q.voteCount)} vote(s) / sélection(s)`,
      ].join(" · ");
      paragraph(meta, { size: 8, color: MUTED, after: 4 });

      if (isAggOnly) {
        paragraph(
          "Formulaire / concours : agrégats uniquement (aucune donnée personnelle).",
          { size: 9, color: MUTED, after: 8 },
        );
        continue;
      }

      if (!opts.length || Number(q.participants) === 0) {
        paragraph("Aucune réponse", { color: MUTED, after: 10 });
        continue;
      }

      drawHBars(barItems);

      if (isMulti) {
        paragraph(
          "Note : pour les choix multiples, le total des % répondants peut dépasser 100 %.",
          { size: 8, color: MUTED, after: 6 },
        );
      }
      if (isQuiz) {
        const correct = opts.filter((o) => o.isCorrect).map((o) => o.label);
        if (correct.length) {
          paragraph(`Bonne(s) réponse(s) : ${correct.join(" · ")}`, {
            size: 9,
            after: 4,
          });
        }
        paragraph(
          "Les absences (non-réponses) ne sont pas comptées comme des erreurs.",
          { size: 8, color: MUTED, after: 8 },
        );
      } else {
        ctx.y += 4;
      }
    }
  }

  // ═══════════════════════════════════════════════
  // 5. Analyse conditionnelle
  // ═══════════════════════════════════════════════
  {
    const trends = lot2a?.grandTrends;
    const multi = lot2a?.multipleResults;
    const quiz = lot2a?.quizResults;
    const hasTrends = Array.isArray(trends?.scored) && trends.scored.length > 0;
    const hasMulti =
      multi?.present && Array.isArray(multi.questions) && multi.questions.length > 0;
    const hasQuiz =
      quiz?.present && Array.isArray(quiz.questions) && quiz.questions.length > 0;

    if (hasTrends || hasMulti || hasQuiz) {
      doc.addPage();
      resetY();
      sectionHeading("5. Analyse conditionnelle");

      if (hasTrends) {
        paragraph("Tendances (choix unique)", {
          bold: true,
          size: 11,
          color: PURPLE_DARK,
          after: 4,
        });
        for (const s of trends.scored) {
          ensureSpace(36);
          paragraph(
            `Q${Number(s.order) + 1} — ${safeText(s.label)}`,
            { bold: true, size: 10, after: 2 },
          );
          const topLabels = (s.top || []).map((o) => o.label).join(" / ");
          paragraph(
            `Tête : ${topLabels || "—"} (${fmtPct(s.topPct)}) · Écart 1–2 : ${fmtNum(s.gapPct)} pts${s.tiedForFirst ? " · Ex æquo" : ""}`,
            { size: 9, after: 6 },
          );
        }
        for (const obs of trends.observations || []) {
          paragraph(`• ${safeText(obs)}`, { size: 9, after: 3 });
        }
        ctx.y += 6;
      }

      if (hasMulti) {
        paragraph("Synthèse choix multiples", {
          bold: true,
          size: 11,
          color: PURPLE_DARK,
          after: 4,
        });
        for (const q of multi.questions) {
          ensureSpace(28);
          paragraph(
            `Q${Number(q.order) + 1} — ${safeText(q.label)} · ${fmtNum(q.participants)} répondants · moy. ${fmtNum(q.avgOptionsPerRespondent)} options / répondant`,
            { size: 9, after: 6 },
          );
        }
        paragraph(
          "Le total des % répondants peut dépasser 100 % (plusieurs options possibles).",
          { size: 8, color: MUTED, after: 8 },
        );
      }

      if (hasQuiz) {
        paragraph("Quiz", {
          bold: true,
          size: 11,
          color: PURPLE_DARK,
          after: 4,
        });
        if (quiz.globalSuccessRatePct != null) {
          kvRow("Taux de réussite global", fmtPct(quiz.globalSuccessRatePct));
        }
        for (const q of quiz.questions) {
          ensureSpace(28);
          const rate =
            q.successRatePct == null ? "n/d" : fmtPct(q.successRatePct);
          paragraph(
            `Q${Number(q.order) + 1} — ${safeText(q.label)} · ${fmtNum(q.respondents)} évaluables · réussite ${rate}${q.correctionAvailable ? "" : " (correction indisponible)"}`,
            { size: 9, after: 4 },
          );
        }
        paragraph(
          "Les absences ne sont pas comptées comme incorrectes.",
          { size: 8, color: MUTED, after: 6 },
        );
      }
    }
  }

  // ═══════════════════════════════════════════════
  // 6. Méthodologie
  // ═══════════════════════════════════════════════
  {
    doc.addPage();
    resetY();
    sectionHeading("6. Méthodologie");
    kvRow("Périmètre", scope.scopeLabel || "Événement complet");
    kvRow("Filtres appliqués", scope.filtersSummary || "Aucun");
    kvRow("Généré le", formatExportDateTimeFr(generatedAt));
    kvRow("Fuseau horaire", EXPORT_DISPLAY_TZ);
    kvRow(
      "Granularité chrono",
      `${Number(dataset?.timeline?.bucketMinutes) || 1} minute(s)`,
    );

    ctx.y += 6;
    paragraph("Définitions", {
      bold: true,
      size: 11,
      color: PURPLE_DARK,
      after: 4,
    });
    paragraph(
      "• Participant unique : session distincte ayant voté au moins une fois sur le périmètre.",
      { size: 9, after: 3 },
    );
    paragraph(
      "• % répondants (option) : sélections de l’option / répondants distincts de la question.",
      { size: 9, after: 3 },
    );
    paragraph(
      "• % sélections : sélections de l’option / total des sélections de la question.",
      { size: 9, after: 3 },
    );
    paragraph(
      "• Choix multiples : une personne peut sélectionner plusieurs options ; la somme des % répondants peut dépasser 100 %.",
      { size: 9, after: 3 },
    );
    paragraph(
      "• Quiz : les non-réponses (absences) ne sont pas assimilées à des erreurs.",
      { size: 9, after: 3 },
    );
    paragraph(
      "• Formulaires / concours : seuls des agrégats anonymes sont exposés (pas de données personnelles).",
      { size: 9, after: 8 },
    );

    paragraph(
      "Ces indicateurs décrivent la participation observée sur AVOTE ; ils ne constituent pas une étude représentative de l’ensemble d’une population.",
      { size: 9, after: 10 },
    );
    paragraph("Rapport généré par AVOTE — avote.app", {
      bold: true,
      size: 10,
      color: PURPLE_DARK,
      after: 4,
    });
  }

  // En-têtes / pieds de page sur toutes les pages
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i += 1) {
    doc.switchToPage(range.start + i);
    const pageNo = i + 1;
    const total = range.count;

    doc.save();
    doc
      .fillColor(PURPLE)
      .font("Avote-Bold")
      .fontSize(8)
      .text("AVOTE", MARGIN_X, 24, { lineBreak: false });
    doc
      .fillColor(MUTED)
      .font("Avote")
      .fontSize(8)
      .text("Rapport événementiel", MARGIN_X + 42, 24, {
        width: CONTENT_W - 120,
        lineBreak: false,
        ellipsis: true,
      });
    doc
      .fillColor(MUTED)
      .font("Avote")
      .fontSize(8)
      .text(ctx.eventTitle, MARGIN_X, 36, {
        width: CONTENT_W,
        lineBreak: false,
        ellipsis: true,
      });
    doc
      .strokeColor(PURPLE)
      .lineWidth(1)
      .moveTo(MARGIN_X, 48)
      .lineTo(PAGE_W - MARGIN_X, 48)
      .stroke();

    doc
      .strokeColor(RULE)
      .lineWidth(0.6)
      .moveTo(MARGIN_X, PAGE_H - 36)
      .lineTo(PAGE_W - MARGIN_X, PAGE_H - 36)
      .stroke();
    doc
      .fillColor(MUTED)
      .font("Avote")
      .fontSize(8)
      .text("avote.app", MARGIN_X, PAGE_H - 30, { lineBreak: false });
    doc.text(`Page ${pageNo} / ${total}`, MARGIN_X, PAGE_H - 30, {
      width: CONTENT_W,
      align: "right",
      lineBreak: false,
    });
    doc.restore();
  }

  doc.end();
  const buffer = await done;
  const filename = buildExportFilename({
    eventTitle: event.title,
    kind: "pdf",
    generatedAt,
  });

  return {
    buffer,
    filename,
    pages: range.count,
    bytes: buffer.length,
    hasCoverImage: Boolean(coverBuf),
  };
}

module.exports = {
  buildPdfReport,
  loadCoverImageBuffer,
  ASSETS_DIR: ASSETS,
  FONT_REG,
  FONT_BOLD,
  LOGO_PATH,
};
