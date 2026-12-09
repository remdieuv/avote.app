/**
 * Helpers purs — dashboard stats événement (Lot 1 bis / Lot 1 ter).
 * Aucune dépendance React ; utilisable en tests Node.
 */

/**
 * @param {Array<{ bucketStart?: string; voteCount?: number; value?: number }>} series
 */
export function buildTimelineMeta(series) {
  const list = Array.isArray(series) ? series : [];
  const withVotes = list
    .map((p) => ({
      bucketStart: p?.bucketStart,
      voteCount: Number(p?.voteCount ?? p?.value ?? 0) || 0,
    }))
    .filter((p) => typeof p.bucketStart === "string" && p.bucketStart);
  const totalVotes = withVotes.reduce((a, p) => a + p.voteCount, 0);
  if (withVotes.length === 0 || totalVotes === 0) {
    return {
      kind: "empty",
      label: "Aucun vote sur la période affichée.",
      maxVotes: 0,
      durationLabel: null,
    };
  }
  if (totalVotes === 1) {
    const only = withVotes.find((p) => p.voteCount > 0) || withVotes[0];
    const when = formatBucketShort(only.bucketStart);
    return {
      kind: "single",
      label: when
        ? `Un seul vote enregistré (${when}).`
        : "Un seul vote enregistré.",
      maxVotes: 1,
      durationLabel: null,
    };
  }
  const active = withVotes.filter((p) => p.voteCount > 0);
  const times = active
    .map((p) => new Date(p.bucketStart).getTime())
    .filter((t) => Number.isFinite(t));
  const first = times.length ? Math.min(...times) : null;
  const last = times.length ? Math.max(...times) : null;
  const maxVotes = Math.max(...active.map((p) => p.voteCount), 0);
  const durationLabel =
    first != null && last != null && last >= first
      ? formatDurationMs(last - first)
      : null;
  const parts = [];
  if (durationLabel) {
    parts.push(`Durée du 1er au dernier vote : ${durationLabel}`);
  }
  parts.push(
    `Maximum sur une période : ${maxVotes.toLocaleString("fr-FR")} vote${maxVotes > 1 ? "s" : ""}`,
  );
  return {
    kind: "range",
    label: parts.join(" · "),
    maxVotes,
    durationLabel,
  };
}

/**
 * Pics ex æquo — formulation exacte demandée Lot 1 bis.
 * @param {Array<{ bucketStart?: string; voteCount?: number }>} series
 */
export function formatPeakLines(series) {
  const list = Array.isArray(series) ? series : [];
  const scored = list
    .map((p) => ({
      bucketStart: p?.bucketStart,
      voteCount: Number(p?.voteCount || 0) || 0,
    }))
    .filter((p) => p.voteCount > 0 && p.bucketStart);
  if (!scored.length) return [];
  const max = Math.max(...scored.map((p) => p.voteCount));
  const peaks = scored
    .filter((p) => p.voteCount === max)
    .sort((a, b) => String(a.bucketStart).localeCompare(String(b.bucketStart)));
  if (peaks.length === 1) {
    return [
      `Pic observé vers ${formatBucketShort(peaks[0].bucketStart)} (${peaks[0].voteCount} votes).`,
    ];
  }
  const times = peaks.map((p) => formatBucketShort(p.bucketStart)).join(", ");
  return [
    `Pics ex æquo observés vers ${times} (${max} votes chacun).`,
  ];
}

/**
 * Libellé court question (intitulé réel si utile).
 * @param {{ label?: string; order?: number }} q
 * @param {number} fallbackIndex
 */
export function questionTitleShort(q, fallbackIndex = 0) {
  const label = typeof q?.label === "string" ? q.label.trim() : "";
  const n = Number(q?.order ?? fallbackIndex) + 1;
  if (!label) return `Question #${n}`;
  const clipped = label.length > 72 ? `${label.slice(0, 69)}…` : label;
  return `#${n} « ${clipped} »`;
}

/**
 * Synthèse factuelle événement (Lot 1 ter) — pas de recommandation,
 * pas de répétition KPI, pas de « plus suivie #1 » si 1 Q ou taux égaux.
 * @param {{
 *   summary?: { participantsUnique?: number; totalVotes?: number; questionsCount?: number; avgResponseRatePct?: number };
 *   questions?: Array<{ responseRatePct?: number; voteCount?: number; label?: string; order?: number }>;
 *   timeline?: Array<{ voteCount?: number; bucketStart?: string }>;
 * }} input
 */
export function buildEventSynthesis(input = {}) {
  const summary = input.summary || {};
  const questions = Array.isArray(input.questions) ? input.questions : [];
  const timeline = Array.isArray(input.timeline) ? input.timeline : [];
  const lines = [];
  const participants = Number(summary.participantsUnique || 0) || 0;
  const votes = Number(summary.totalVotes || 0) || 0;
  const qCount = Number(summary.questionsCount || questions.length || 0) || 0;

  if (votes === 0 && participants === 0) {
    return [
      "Aucune participation enregistrée pour le moment sur cet événement.",
    ];
  }

  // Pas de ligne qui répète les KPI déjà affichés au-dessus.

  if (questions.length) {
    const rates = questions.map((q) => Number(q.responseRatePct || 0) || 0);
    const allEqual =
      rates.length > 0 && rates.every((r) => Math.abs(r - rates[0]) < 0.05);
    if (questions.length === 1) {
      const q = questions[0];
      const rate = rates[0];
      lines.push(
        `${questionTitleShort(q, 0)} : taux de participation ${rate.toLocaleString("fr-FR")} %.`,
      );
    } else if (allEqual) {
      lines.push(
        `Les ${questions.length.toLocaleString("fr-FR")} questions ont obtenu un taux de ${rates[0].toLocaleString("fr-FR")} %.`,
      );
    } else {
      const ranked = [...questions].sort(
        (a, b) => (b.responseRatePct || 0) - (a.responseRatePct || 0),
      );
      const top = ranked[0];
      const low = ranked[ranked.length - 1];
      if (top && Number(top.responseRatePct || 0) > 0) {
        lines.push(
          `Question la plus suivie : ${questionTitleShort(top)} (${Number(top.responseRatePct || 0).toLocaleString("fr-FR")} %).`,
        );
      }
      if (
        low &&
        Number(low.responseRatePct || 0) < Number(top?.responseRatePct || 0)
      ) {
        lines.push(
          `Question la moins suivie : ${questionTitleShort(low)} (${Number(low.responseRatePct || 0).toLocaleString("fr-FR")} %).`,
        );
      }
    }
  } else if (qCount > 0 && Number.isFinite(Number(summary.avgResponseRatePct))) {
    lines.push(
      `Taux moyen de participation mesuré : ${Number(summary.avgResponseRatePct).toLocaleString("fr-FR")} %.`,
    );
  }

  const peaks = formatPeakLines(timeline);
  for (const p of peaks) lines.push(p);

  if (!lines.length) {
    return ["Données de participation présentes, sans écart notable à signaler."];
  }

  return lines;
}

/**
 * Compte les filtres Analyse actifs (hors valeurs par défaut).
 */
export function countActiveAnalysisFilters(filters = {}) {
  let n = 0;
  if (filters.filterFrom) n += 1;
  if (filters.filterTo) n += 1;
  if (filters.filterPollId && filters.filterPollId !== "ALL") n += 1;
  if (filters.filterType && filters.filterType !== "ALL") n += 1;
  if (filters.filterStatus && filters.filterStatus !== "ALL") n += 1;
  if (filters.filterLiveState && filters.filterLiveState !== "ALL") n += 1;
  if (filters.underThresholdPct && filters.underThresholdPct !== "30") n += 1;
  if (filters.topThresholdPct && filters.topThresholdPct !== "60") n += 1;
  return n;
}

/** @param {string | null | undefined} iso */
export function formatBucketShort(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** @param {number} ms */
export function formatDurationMs(ms) {
  const totalSec = Math.max(0, Math.round(Number(ms) / 1000));
  if (totalSec < 60) return `${totalSec} s`;
  const mins = Math.floor(totalSec / 60);
  if (mins < 60) {
    const s = totalSec % 60;
    return s ? `${mins} min ${s} s` : `${mins} min`;
  }
  const hours = Math.floor(mins / 60);
  const remMin = mins % 60;
  if (hours < 48) {
    return remMin ? `${hours} h ${remMin} min` : `${hours} h`;
  }
  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  return remH ? `${days} j ${remH} h` : `${days} j`;
}

/**
 * Options triées pour cartes résultats (votes desc, puis order).
 * @param {Array<{ voteCount?: number; order?: number; label?: string }>} options
 */
export function sortResultOptions(options) {
  const list = Array.isArray(options) ? [...options] : [];
  return list.sort((a, b) => {
    const dv = (b.voteCount || 0) - (a.voteCount || 0);
    if (dv !== 0) return dv;
    return (a.order || 0) - (b.order || 0);
  });
}

/**
 * Protège les cellules texte contre l’injection de formules (Lot 2B)
 * tout en laissant passer les nombres négatifs légitimes.
 * @param {unknown} v
 */
export function sanitizeAnalyticsExportCell(v) {
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "boolean") return v;
  const s = String(v);
  if (s === "") return "";
  if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(s.trim())) {
    const n = Number(s);
    return Number.isFinite(n) ? n : 0;
  }
  const trimmed = s.replace(/^\uFEFF/, "");
  if (/^[=+\-@]/.test(trimmed) || trimmed.startsWith("\t")) {
    return `'${trimmed}`;
  }
  return s;
}

/**
 * Échappe un champ CSV délimité par `;` (Lot 1 ter #07 / Lot 2B).
 * Protège quotes, `;`, retours ligne et formules.
 * @param {unknown} v
 */
export function escapeAnalyticsCsvField(v) {
  const sanitized = sanitizeAnalyticsExportCell(v);
  const s =
    typeof sanitized === "number" || typeof sanitized === "boolean"
      ? String(sanitized)
      : String(sanitized ?? "");
  if (/[;"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * @param {unknown[]} cols
 */
export function joinAnalyticsCsvRow(cols) {
  return (Array.isArray(cols) ? cols : []).map(escapeAnalyticsCsvField).join(";");
}

/**
 * Parse une ligne CSV `;` en respectant les guillemets.
 * @param {string} line
 * @returns {string[]}
 */
export function parseAnalyticsCsvRow(line) {
  const raw = String(line ?? "");
  /** @type {string[]} */
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ";") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}
