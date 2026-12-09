/**
 * Lot 3 / 3 bis — Rapport événementiel PDF professionnel (A4 portrait).
 * PDFKit : Railway-friendly, texte sélectionnable, accents FR (DejaVu),
 * graphiques vectoriels, pagination auto. Pas de headless / service payant.
 *
 * Cause pages blanches Lot 3 : paint header/footer via switchToPage + text()
 * sous la marge bottom (PAGE_H−30 < page.margins.bottom) → PDFKit addPage()
 * implicite. Correction : marges à 0 pendant le chrome ; count figé.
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
  pctSelections,
} = require("./eventAnalyticsExportShared");
const {
  resolveDeliverableMediaUrl,
  isProtectedUrlMarker,
} = require("./protectedMedia");

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 50;
const MARGIN_TOP = 58;
const MARGIN_BOTTOM = 50;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const HEADER_H = 26;
const FOOTER_H = 20;

const PURPLE = `#${AVOTE_PURPLE}`;
const PURPLE_DARK = `#${AVOTE_PURPLE_DARK}`;
const ZEBRA = `#${AVOTE_ZEBRA}`;
const INK = "#1f2937";
const MUTED = "#64748b";
const RULE = "#e2e8f0";
const GREEN = "#15803d";
const RED = "#b91c1c";

const ASSETS = path.join(__dirname, "..", "assets");
const FONT_REG = path.join(ASSETS, "fonts", "DejaVuSans.ttf");
const FONT_BOLD = path.join(ASSETS, "fonts", "DejaVuSans-Bold.ttf");
const LOGO_PATH = path.join(ASSETS, "brand", "avote-logo.png");
const WORDMARK_PATH = path.join(ASSETS, "brand", "avote-wordmark.png");

/**
 * Peint header/footer sur les pages déjà créées SANS en ajouter.
 * Désactive temporairement les marges PDFKit (cause exacte des pages blanches).
 * @param {PDFKit.PDFDocument} doc
 * @param {{ eventTitle: string; pageCount: number; start?: number }} opts
 * @returns {{ before: number; after: number; added: number }}
 */
function paintBufferedPageChrome(doc, opts) {
  const range = doc.bufferedPageRange();
  const start = Number.isFinite(opts.start) ? opts.start : range.start;
  const pageCount = Number(opts.pageCount) || range.count;
  const before = doc.bufferedPageRange().count;
  const title = safeText(opts.eventTitle) || "Événement";

  for (let i = 0; i < pageCount; i += 1) {
    doc.switchToPage(start + i);
    const pageNo = i + 1;

    const mTop = doc.page.margins.top;
    const mBottom = doc.page.margins.bottom;
    const mLeft = doc.page.margins.left;
    const mRight = doc.page.margins.right;
    // Empêche tout addPage() implicite pendant le chrome.
    doc.page.margins.top = 0;
    doc.page.margins.bottom = 0;
    doc.page.margins.left = 0;
    doc.page.margins.right = 0;

    doc.save();
    doc
      .fillColor(PURPLE)
      .font("Avote-Bold")
      .fontSize(8)
      .text("AVOTE", MARGIN_X, 22, { lineBreak: false, width: 40 });
    doc
      .fillColor(MUTED)
      .font("Avote")
      .fontSize(8)
      .text("Rapport événementiel", MARGIN_X + 44, 22, {
        width: CONTENT_W - 100,
        lineBreak: false,
        ellipsis: true,
        height: 10,
      });
    doc
      .fillColor(MUTED)
      .font("Avote")
      .fontSize(7.5)
      .text(title, MARGIN_X, 34, {
        width: CONTENT_W,
        lineBreak: false,
        ellipsis: true,
        height: 10,
      });
    doc
      .strokeColor(PURPLE)
      .lineWidth(1)
      .moveTo(MARGIN_X, 46)
      .lineTo(PAGE_W - MARGIN_X, 46)
      .stroke();

    doc
      .strokeColor(RULE)
      .lineWidth(0.6)
      .moveTo(MARGIN_X, PAGE_H - 34)
      .lineTo(PAGE_W - MARGIN_X, PAGE_H - 34)
      .stroke();
    doc
      .fillColor(MUTED)
      .font("Avote")
      .fontSize(8)
      .text("avote.app", MARGIN_X, PAGE_H - 28, {
        lineBreak: false,
        width: 120,
        height: 10,
      });
    doc
      .fillColor(MUTED)
      .font("Avote")
      .fontSize(8)
      .text(`Page ${pageNo} / ${pageCount}`, MARGIN_X, PAGE_H - 28, {
        width: CONTENT_W,
        align: "right",
        lineBreak: false,
        height: 10,
      });
    doc.restore();

    doc.page.margins.top = mTop;
    doc.page.margins.bottom = mBottom;
    doc.page.margins.left = mLeft;
    doc.page.margins.right = mRight;
  }

  const after = doc.bufferedPageRange().count;
  return { before, after, added: after - before };
}

/**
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
 * @param {{ coverImageBuffer?: Buffer|null; absolutize?: Function; skipCoverFetch?: boolean }} [opts]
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
    if (ctx.y + needed <= contentBottom()) return false;
    doc.addPage();
    resetY();
    return true;
  }

  /** Nouvelle section : saute de page seulement si place insuffisante. */
  function beginSection(minNeed = 80) {
    if (ctx.y > MARGIN_TOP + HEADER_H + 20 && ctx.y + minNeed > contentBottom()) {
      doc.addPage();
      resetY();
    }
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
    const h = optsH.keepWith || 40;
    ensureSpace(h + 8);
    doc
      .fillColor(PURPLE_DARK)
      .font("Avote-Bold")
      .fontSize(13)
      .text(title, MARGIN_X, ctx.y, { width: CONTENT_W });
    ctx.y = doc.y + 3;
    drawRule(ctx.y);
    ctx.y += 10;
    doc.fillColor(INK).font("Avote").fontSize(10);
  }

  function paragraph(text, style = {}) {
    const t = safeText(text);
    if (!t) return;
    const size = style.size || 10;
    doc.font(style.bold ? "Avote-Bold" : "Avote").fontSize(size);
    const width = style.width || CONTENT_W;
    const h = doc.heightOfString(t, { width, lineGap: 2 });
    ensureSpace(h + 4);
    doc
      .fillColor(style.color || INK)
      .text(t, MARGIN_X + (style.indent || 0), ctx.y, {
        width: width - (style.indent || 0),
        lineGap: 2,
        align: style.align || "left",
      });
    ctx.y = doc.y + (style.after || 6);
  }

  function kvRow(label, value) {
    const lab = safeText(label);
    const val = safeText(value) || "—";
    ensureSpace(16);
    const y0 = ctx.y;
    doc
      .font("Avote-Bold")
      .fontSize(9)
      .fillColor(MUTED)
      .text(lab, MARGIN_X, y0, { width: 140, continued: false });
    doc
      .font("Avote")
      .fontSize(10)
      .fillColor(INK)
      .text(val, MARGIN_X + 140, y0, { width: CONTENT_W - 140 });
    ctx.y = Math.max(doc.y, y0 + 14) + 2;
  }

  function kpiBox(x, y, w, h, label, value) {
    doc.roundedRect(x, y, w, h, 5).fillAndStroke(ZEBRA, RULE);
    doc
      .fillColor(MUTED)
      .font("Avote")
      .fontSize(8.5)
      .text(label, x + 10, y + 10, { width: w - 20 });
    doc
      .fillColor(PURPLE_DARK)
      .font("Avote-Bold")
      .fontSize(18)
      .text(value, x + 10, y + 28, { width: w - 20 });
  }

  /**
   * Barres 0–100 % avec wrap d’intitulé + votes/% à droite.
   * @param {Array<{ label: string; pct: number; votes?: number|null; rightExtra?: string }>} items
   */
  function drawHBars(items, optsB = {}) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) {
      paragraph(optsB.emptyLabel || "Aucune réponse", { color: MUTED, after: 8 });
      return;
    }
    const labelW = Math.min(200, Math.floor(CONTENT_W * 0.42));
    const rightW = 72;
    const barMax = CONTENT_W - labelW - rightW - 8;
    for (const item of list) {
      const pct = Math.max(0, Math.min(100, Number(item.pct) || 0));
      const label = safeText(item.label) || "—";
      doc.font("Avote").fontSize(8.5);
      const labelH = Math.max(
        14,
        doc.heightOfString(label, { width: labelW - 4, lineGap: 1 }),
      );
      const rowH = Math.max(18, labelH + 4);
      ensureSpace(rowH + 2);
      const y0 = ctx.y;
      doc
        .fillColor(INK)
        .text(label, MARGIN_X, y0, {
          width: labelW - 4,
          lineGap: 1,
        });
      const bx = MARGIN_X + labelW;
      const by = y0 + Math.max(2, (rowH - 9) / 2);
      doc.rect(bx, by, barMax, 9).fillAndStroke("#f1f5f9", RULE);
      const bw = (barMax * pct) / 100;
      if (bw > 0) {
        doc.rect(bx, by, bw, 9).fill(optsB.barColor || PURPLE);
      }
      let right = fmtPct(pct);
      if (item.votes != null && Number.isFinite(Number(item.votes))) {
        right = `${fmtNum(item.votes)} · ${fmtPct(pct)}`;
      }
      if (item.rightExtra) right = `${right}\n${item.rightExtra}`;
      doc
        .font("Avote")
        .fontSize(7.5)
        .fillColor(MUTED)
        .text(right, bx + barMax + 4, y0 + 1, {
          width: rightW - 2,
          align: "left",
        });
      ctx.y = Math.max(y0 + rowH, doc.y) + 2;
    }
    ctx.y += 4;
  }

  /** Barre quiz réussite (vert) / reste évaluable (rouge). */
  function drawQuizSuccessBar(successPct) {
    if (successPct == null || !Number.isFinite(Number(successPct))) {
      paragraph("Taux de réussite : n/d", { size: 9, color: MUTED, after: 6 });
      return;
    }
    const pct = Math.max(0, Math.min(100, Number(successPct)));
    ensureSpace(28);
    const barW = CONTENT_W;
    const barH = 12;
    const y0 = ctx.y;
    doc.rect(MARGIN_X, y0, barW, barH).fill("#fecaca");
    const gw = (barW * pct) / 100;
    if (gw > 0) doc.rect(MARGIN_X, y0, gw, barH).fill(GREEN);
    if (pct < 100) {
      doc.rect(MARGIN_X + gw, y0, barW - gw, barH).fill(RED);
    }
    doc
      .font("Avote")
      .fontSize(8)
      .fillColor(INK)
      .text(
        `Réussite ${fmtPct(pct)}  ·  Incorrectes ${fmtPct(100 - pct)} (évaluables)`,
        MARGIN_X,
        y0 + barH + 3,
        { width: CONTENT_W },
      );
    ctx.y = doc.y + 8;
  }

  /**
   * Chronologie : barres (votes période) + courbe cumul (vectorielle).
   * Pas de points inventés ; zéros/plateaux/point unique OK.
   */
  function drawChronologyCharts(rows) {
    const pts = (Array.isArray(rows) ? rows : []).filter(
      (r) => r && r.bucketStart && Number.isFinite(Number(r.voteCount)),
    );
    if (!pts.length) {
      paragraph("Aucun vote sur la période.", { color: MUTED });
      return;
    }

    const chartH = 78;
    const chartW = CONTENT_W;
    const bucketMin = Number(dataset?.timeline?.bucketMinutes) || 1;

    // —— Votes par période (barres) ——
    paragraph("Votes par période", {
      bold: true,
      size: 10,
      color: PURPLE_DARK,
      after: 4,
    });
    ensureSpace(chartH + 28);
    {
      const maxV = Math.max(1, ...pts.map((p) => Number(p.voteCount) || 0));
      const gap = pts.length === 1 ? chartW * 0.35 : Math.min(3, 40 / pts.length);
      const barW =
        pts.length === 1
          ? Math.min(36, chartW * 0.18)
          : Math.max(1.2, (chartW - gap * (pts.length - 1)) / pts.length);
      const baseY = ctx.y + chartH;
      doc.strokeColor(RULE).lineWidth(0.5);
      doc.moveTo(MARGIN_X, baseY).lineTo(MARGIN_X + chartW, baseY).stroke();
      let x = MARGIN_X + (pts.length === 1 ? (chartW - barW) / 2 : 0);
      for (const p of pts) {
        const v = Number(p.voteCount) || 0;
        const h = (v / maxV) * (chartH - 4);
        if (h > 0) doc.rect(x, baseY - h, barW, h).fill(PURPLE);
        x += barW + (pts.length === 1 ? 0 : gap);
      }
      ctx.y = baseY + 6;
      paragraph(
        `Granularité ${bucketMin} min · ${pts.length} point${pts.length > 1 ? "s" : ""} · max ${fmtNum(maxV)}`,
        { size: 8, color: MUTED, after: 8 },
      );
    }

    // —— Cumul (courbe vectorielle) ——
    paragraph("Cumul des votes", {
      bold: true,
      size: 10,
      color: PURPLE_DARK,
      after: 4,
    });
    ensureSpace(chartH + 28);
    {
      const cumuls = pts.map((p) => Number(p.cumulative) || 0);
      const maxC = Math.max(1, ...cumuls);
      const baseY = ctx.y + chartH;
      doc.strokeColor(RULE).lineWidth(0.5);
      doc.moveTo(MARGIN_X, baseY).lineTo(MARGIN_X + chartW, baseY).stroke();
      doc
        .moveTo(MARGIN_X, baseY)
        .lineTo(MARGIN_X, ctx.y)
        .stroke();

      const n = pts.length;
      const step = n <= 1 ? 0 : chartW / (n - 1);
      doc.strokeColor(PURPLE_DARK).lineWidth(1.4);
      for (let i = 0; i < n; i += 1) {
        const x = n === 1 ? MARGIN_X + chartW / 2 : MARGIN_X + i * step;
        const y = baseY - (cumuls[i] / maxC) * (chartH - 4);
        if (i === 0) doc.moveTo(x, y);
        else doc.lineTo(x, y);
      }
      doc.stroke();
      // Points (réels uniquement)
      for (let i = 0; i < n; i += 1) {
        const x = n === 1 ? MARGIN_X + chartW / 2 : MARGIN_X + i * step;
        const y = baseY - (cumuls[i] / maxC) * (chartH - 4);
        doc.circle(x, y, n === 1 ? 3.5 : 2).fill(PURPLE_DARK);
      }
      ctx.y = baseY + 6;
      paragraph(
        `Cumul final ${fmtNum(cumuls[cumuls.length - 1] || 0)} · ${n} point${n > 1 ? "s" : ""} (aucune donnée interpolée)`,
        { size: 8, color: MUTED, after: 6 },
      );
    }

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
        doc.image(WORDMARK_PATH, MARGIN_X, ctx.y, {
          height: 26,
          fit: [220, 26],
        });
        ctx.y += 38;
      } else if (fs.existsSync(LOGO_PATH)) {
        doc.image(LOGO_PATH, MARGIN_X, ctx.y, { height: 34 });
        ctx.y += 46;
      }
    } catch {
      /* logo optionnel */
    }
    // Pas de répétition « AVOTE » sous le wordmark/logo.

    doc
      .fillColor(PURPLE_DARK)
      .font("Avote-Bold")
      .fontSize(20)
      .text("Rapport événementiel", MARGIN_X, ctx.y, { width: CONTENT_W });
    ctx.y = doc.y + 10;

    doc
      .fillColor(INK)
      .font("Avote")
      .fontSize(14)
      .text(ctx.eventTitle, MARGIN_X, ctx.y, { width: CONTENT_W });
    ctx.y = doc.y + 16;

    if (coverBuf) {
      try {
        const maxH = 180;
        ensureSpace(maxH + 8);
        doc.image(coverBuf, MARGIN_X, ctx.y, {
          fit: [CONTENT_W, maxH],
          align: "center",
        });
        ctx.y += maxH + 14;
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
  // 2. Synthèse (+ évent. début participation si place)
  // ═══════════════════════════════════════════════
  {
    beginSection(200);
    if (ctx.y > MARGIN_TOP + HEADER_H + 40) {
      // Couverture a déjà du contenu → nouvelle page pour lisibilité synthèse
      doc.addPage();
      resetY();
    }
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
      ["Votes / sélections", fmtNum(Number(kpis.totalVotes) || 0)],
      [
        "Participation moyenne",
        fmtPct(Number(kpis.avgResponseRatePct) || 0),
      ],
    ];
    const boxW = (CONTENT_W - 16) / 2;
    const boxH = 58;
    ensureSpace(boxH * 2 + 18);
    const kpiY = ctx.y;
    for (let i = 0; i < 4; i += 1) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      kpiBox(
        MARGIN_X + col * (boxW + 16),
        kpiY + row * (boxH + 10),
        boxW,
        boxH,
        kpiDefs[i][0],
        kpiDefs[i][1],
      );
    }
    ctx.y = kpiY + boxH * 2 + 22;

    paragraph("Faits marquants", {
      bold: true,
      size: 11,
      color: PURPLE_DARK,
      after: 6,
    });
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
    beginSection(120);
    sectionHeading("3. Participation");

    const eng = lot2a?.engagement;
    const extremes = lot2a?.participationExtremes;
    if (eng) {
      paragraph("Engagement", {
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
      ctx.y += 2;
      paragraph("Extrêmes", {
        bold: true,
        size: 11,
        color: PURPLE_DARK,
        after: 4,
      });
      kvRow("Participation moyenne", fmtPct(extremes.avgRatePct || 0));
      kvRow("Taux max", fmtPct(extremes.max?.[0]?.responseRatePct || 0));
      kvRow("Taux min", fmtPct(extremes.min?.[0]?.responseRatePct || 0));
      kvRow("Écart max−min (pts)", fmtNum(extremes.gapPct || 0));
    }

    if (segments.length) {
      ctx.y += 2;
      paragraph("Par type de question", {
        bold: true,
        size: 11,
        color: PURPLE_DARK,
        after: 4,
      });
      for (const s of segments) {
        kvRow(
          questionTypeLabelFr(s.type),
          `${fmtNum(s.questions)} q. · ${fmtNum(s.voteCount)} votes · moy. ${fmtPct(s.avgResponseRatePct)}`,
        );
      }
    }

    ctx.y += 4;
    paragraph("Participation par question", {
      bold: true,
      size: 11,
      color: PURPLE_DARK,
      after: 4,
    });
    drawHBars(
      questions.map((q) => ({
        label: `Q${Number(q.order) + 1} · ${safeText(q.label)}`,
        pct: Number(q.responseRatePct) || 0,
        votes: Number(q.participants) || 0,
      })),
      { emptyLabel: "Aucune question dans ce périmètre." },
    );

    ctx.y += 2;
    paragraph("Chronologie", {
      bold: true,
      size: 11,
      color: PURPLE_DARK,
      after: 4,
    });
    drawChronologyCharts(chronology.rows || []);
  }

  // ═══════════════════════════════════════════════
  // 4. Résultats par question
  // ═══════════════════════════════════════════════
  {
    beginSection(100);
    sectionHeading("4. Résultats par question");

    if (!questions.length) {
      paragraph("Aucune question dans ce périmètre.", { color: MUTED });
    }

    for (const q of questions) {
      const opts = Array.isArray(q.options) ? q.options : [];
      const type = String(q.type || "");
      const isMulti = type === "multiple";
      const isQuiz = type === "quiz";
      const isAggOnly =
        Boolean(q.aggregateOnly) || type === "lead" || type === "contest";

      const titleH = Math.min(
        48,
        doc
          .font("Avote-Bold")
          .fontSize(11)
          .heightOfString(`Q${Number(q.order) + 1} — ${safeText(q.label)}`, {
            width: CONTENT_W,
          }),
      );
      ensureSpace(titleH + 40);

      doc
        .fillColor(PURPLE_DARK)
        .font("Avote-Bold")
        .fontSize(11)
        .text(`Q${Number(q.order) + 1} — ${safeText(q.label)}`, MARGIN_X, ctx.y, {
          width: CONTENT_W,
        });
      ctx.y = doc.y + 4;

      paragraph(
        [
          questionTypeLabelFr(type),
          questionStatusLabelFr(q.status),
          `${fmtNum(q.participants)} répondant(s)`,
          `${fmtNum(q.voteCount)} vote(s) / sélection(s)`,
        ].join(" · "),
        { size: 8, color: MUTED, after: 4 },
      );

      if (isAggOnly) {
        paragraph(
          "Formulaire / concours : agrégats uniquement (aucune donnée personnelle).",
          { size: 9, color: MUTED, after: 10 },
        );
        continue;
      }

      if (!opts.length || Number(q.participants) === 0) {
        paragraph("Aucune réponse", { color: MUTED, after: 10 });
        continue;
      }

      if (isMulti) {
        const multiMeta = lot2a?.multipleResults?.questions?.find(
          (mq) => String(mq.id) === String(q.id),
        );
        const avg =
          multiMeta?.avgOptionsPerRespondent != null
            ? fmtNum(multiMeta.avgOptionsPerRespondent)
            : q.participants > 0
              ? fmtNum(
                  Math.round((Number(q.voteCount) / Number(q.participants)) * 10) /
                    10,
                )
              : "—";
        paragraph(
          `Répondants ${fmtNum(q.participants)} · sélections ${fmtNum(q.voteCount)} · moy. ${avg} options / répondant`,
          { size: 8.5, color: MUTED, after: 4 },
        );
      }

      const barItems = opts.map((o) => {
        const sel = Number(o.selections ?? o.voteCount) || 0;
        const pctResp =
          Number(o.pctRespondents) ||
          pctRespondents(sel, q.participants);
        const pctSel =
          Number(o.pctSelections ?? o.votePct) ||
          pctSelections(sel, q.voteCount);
        if (isMulti) {
          return {
            label: safeText(o.label),
            pct: pctResp,
            votes: sel,
            rightExtra: `% sél. ${fmtPct(pctSel)}`,
          };
        }
        return {
          label: safeText(o.label),
          pct: pctResp,
          votes: sel,
        };
      });

      drawHBars(barItems);

      if (isMulti) {
        paragraph(
          "Graphique = % répondants. Le total peut dépasser 100 % (plusieurs options possibles).",
          { size: 8, color: MUTED, after: 8 },
        );
      } else if (isQuiz) {
        const correct = opts.filter((o) => o.isCorrect).map((o) => o.label);
        if (correct.length) {
          paragraph(`Bonne(s) réponse(s) : ${correct.join(" · ")}`, {
            size: 9,
            after: 3,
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
  // 5. Analyse approfondie (ex « Analyse conditionnelle »)
  // ═══════════════════════════════════════════════
  {
    const trends = lot2a?.grandTrends;
    const multi = lot2a?.multipleResults;
    const quiz = lot2a?.quizResults;
    const hasTrends = Array.isArray(trends?.scored) && trends.scored.length > 0;
    const hasMulti =
      multi?.present &&
      Array.isArray(multi.questions) &&
      multi.questions.length > 0;
    const hasQuiz =
      quiz?.present && Array.isArray(quiz.questions) && quiz.questions.length > 0;

    if (hasTrends || hasMulti || hasQuiz) {
      beginSection(100);
      sectionHeading("5. Analyse approfondie");

      if (hasTrends) {
        paragraph("Tendances (choix unique)", {
          bold: true,
          size: 11,
          color: PURPLE_DARK,
          after: 4,
        });

        const consensus = Array.isArray(trends.strongestConsensus)
          ? trends.strongestConsensus
          : [];
        const shared = Array.isArray(trends.mostShared) ? trends.mostShared : [];

        if (consensus.length) {
          paragraph("Plus fort consensus", {
            bold: true,
            size: 9.5,
            color: PURPLE,
            after: 3,
          });
          for (const s of consensus) {
            const q = questions.find((qq) => String(qq.id) === String(s.id));
            const topLabels = (s.top || []).map((o) => o.label).join(" / ");
            paragraph(
              `Q${Number(s.order) + 1} — ${safeText(s.label)} · tête « ${topLabels} » ${fmtPct(s.topPct)} · ${fmtNum(s.voteCount)} votes · ${fmtNum(q?.participants ?? "")} répondants · écart 1–2 : ${fmtNum(s.gapPct)} pts${s.tiedForFirst ? " · Ex æquo" : ""}`,
              { size: 9, after: 4 },
            );
          }
        }
        if (shared.length) {
          paragraph("Résultats les plus serrés", {
            bold: true,
            size: 9.5,
            color: PURPLE,
            after: 3,
          });
          for (const s of shared) {
            const q = questions.find((qq) => String(qq.id) === String(s.id));
            const topLabels = (s.top || []).map((o) => o.label).join(" / ");
            paragraph(
              `Q${Number(s.order) + 1} — ${safeText(s.label)} · ${topLabels || "—"} ${fmtPct(s.topPct)} · ${fmtNum(s.voteCount)} votes · ${fmtNum(q?.participants ?? "")} répondants · écart ${fmtNum(s.gapPct)} pts${s.tiedForFirst ? " · Ex æquo" : ""}`,
              { size: 9, after: 4 },
            );
          }
        }

        for (const s of trends.scored) {
          ensureSpace(32);
          const q = questions.find((qq) => String(qq.id) === String(s.id));
          const topLabels = (s.top || []).map((o) => o.label).join(" / ");
          paragraph(`Q${Number(s.order) + 1} — ${safeText(s.label)}`, {
            bold: true,
            size: 9.5,
            after: 2,
          });
          paragraph(
            `Tête : ${topLabels || "—"} (${fmtPct(s.topPct)}) · ${fmtNum(s.voteCount)} votes · ${fmtNum(q?.participants ?? "")} répondants · écart 1–2 : ${fmtNum(s.gapPct)} pts${s.tiedForFirst ? " · Ex æquo" : ""}`,
            { size: 8.5, after: 5 },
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
            `Q${Number(q.order) + 1} — ${safeText(q.label)} · ${fmtNum(q.participants)} répondants · ${fmtNum(q.selections)} sélections · moy. ${fmtNum(q.avgOptionsPerRespondent)} options / répondant`,
            { size: 9, after: 5 },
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
        const boxW = (CONTENT_W - 16) / 3;
        const boxH = 52;
        ensureSpace(boxH + 12);
        const qy = ctx.y;
        kpiBox(
          MARGIN_X,
          qy,
          boxW,
          boxH,
          "Taux global",
          quiz.globalSuccessRatePct == null
            ? "n/d"
            : fmtPct(quiz.globalSuccessRatePct),
        );
        kpiBox(
          MARGIN_X + boxW + 8,
          qy,
          boxW,
          boxH,
          "Bonnes réponses",
          fmtNum(quiz.totalCorrect || 0),
        );
        kpiBox(
          MARGIN_X + 2 * (boxW + 8),
          qy,
          boxW,
          boxH,
          "Évaluables",
          fmtNum(quiz.totalEvaluable || 0),
        );
        ctx.y = qy + boxH + 12;

        for (const q of quiz.questions) {
          ensureSpace(48);
          paragraph(`Q${Number(q.order) + 1} — ${safeText(q.label)}`, {
            bold: true,
            size: 9.5,
            after: 2,
          });
          paragraph(
            `${fmtNum(q.respondents)} évaluables${q.correctionAvailable ? "" : " · correction indisponible"}`,
            { size: 8, color: MUTED, after: 3 },
          );
          drawQuizSuccessBar(q.successRatePct);
        }
        paragraph(
          "Les absences ne sont pas comptées comme incorrectes.",
          { size: 8, color: MUTED, after: 6 },
        );
      }
    }
  }

  // ═══════════════════════════════════════════════
  // 6. Méthodologie (pas de page forcée)
  // ═══════════════════════════════════════════════
  {
    beginSection(140);
    sectionHeading("6. Méthodologie");
    kvRow("Périmètre", scope.scopeLabel || "Événement complet");
    kvRow("Filtres appliqués", scope.filtersSummary || "Aucun");
    kvRow("Généré le", formatExportDateTimeFr(generatedAt));
    kvRow("Fuseau horaire", EXPORT_DISPLAY_TZ);
    kvRow(
      "Granularité chrono",
      `${Number(dataset?.timeline?.bucketMinutes) || 1} minute(s)`,
    );

    ctx.y += 4;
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
      "• Vote / sélection : une sélection d’option enregistrée (en multi, plusieurs sélections possibles par répondant).",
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
      "• Participation moyenne : moyenne des taux de réponse des questions du périmètre.",
      { size: 9, after: 3 },
    );
    paragraph(
      "• Participation complète : part des participants ayant répondu à toutes les questions proposées.",
      { size: 9, after: 3 },
    );
    paragraph(
      "• Choix multiples : la somme des % répondants peut dépasser 100 %.",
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

  // Chrome : numéros sans créer de pages
  const contentRange = doc.bufferedPageRange();
  const contentPages = contentRange.count;
  const chrome = paintBufferedPageChrome(doc, {
    eventTitle: ctx.eventTitle,
    pageCount: contentPages,
    start: contentRange.start,
  });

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
    pages: contentPages,
    pagesAfterChrome: chrome.after,
    chromeAddedPages: chrome.added,
    bytes: buffer.length,
    hasCoverImage: Boolean(coverBuf),
  };
}

module.exports = {
  buildPdfReport,
  loadCoverImageBuffer,
  paintBufferedPageChrome,
  ASSETS_DIR: ASSETS,
  FONT_REG,
  FONT_BOLD,
  LOGO_PATH,
};
