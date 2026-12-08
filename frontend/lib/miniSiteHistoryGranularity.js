/**
 * Libellés / formatage de l’historique temporel mini-site (Lot 5 / Lot 6).
 */

/** @typedef {"10s" | "1m" | "5m" | "15m" | "1h" | "1d" | "hour" | "day"} HistoryGranularityLike */

/**
 * @param {unknown} raw
 * @returns {"10s" | "1m" | "5m" | "15m" | "1h" | "1d"}
 */
export function normalizeHistoryGranularity(raw) {
  const g = String(raw || "").trim();
  if (g === "hour") return "1h";
  if (g === "day") return "1d";
  if (
    g === "10s" ||
    g === "1m" ||
    g === "5m" ||
    g === "15m" ||
    g === "1h" ||
    g === "1d"
  ) {
    return g;
  }
  return "1m";
}

/**
 * @param {unknown} raw
 */
export function historyGranularityLabelFr(raw) {
  switch (normalizeHistoryGranularity(raw)) {
    case "10s":
      return "10 secondes";
    case "1m":
      return "1 minute";
    case "5m":
      return "5 minutes";
    case "15m":
      return "15 minutes";
    case "1h":
      return "1 heure";
    case "1d":
      return "1 jour";
    default:
      return "automatique";
  }
}

/**
 * Libellé dashboard : « Intervalle de mesure : … » (Lot 1 ter).
 * @param {unknown} raw
 */
export function historyMeasureIntervalLabelFr(raw) {
  return `Intervalle de mesure : ${historyGranularityLabelFr(raw)}`;
}

/**
 * @param {string | null | undefined} iso
 */
function parseBucketDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * True si tous les buckets tombent le même jour civil (fuseau local).
 * @param {Array<string | null | undefined>} buckets
 */
export function historyBucketsShareSameDay(buckets) {
  const list = Array.isArray(buckets) ? buckets : [];
  /** @type {string | null} */
  let dayKey = null;
  for (const iso of list) {
    const d = parseBucketDate(iso);
    if (!d) continue;
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (dayKey == null) dayKey = key;
    else if (dayKey !== key) return false;
  }
  return dayKey != null;
}

/**
 * Libellé court d’axe X — adapté à la durée et à la granularité.
 * Même journée : heures seules (+ secondes si granularité 10s).
 * Plusieurs journées : date courte, ou date+heure selon la granularité.
 *
 * @param {string | null | undefined} iso
 * @param {unknown} granularity
 * @param {{ sameDay?: boolean }} [opts]
 */
export function formatHistoryBucketAxis(iso, granularity, opts = {}) {
  const d = parseBucketDate(iso);
  if (!d) return "";
  const g = normalizeHistoryGranularity(granularity);
  const sameDay = opts.sameDay === true;

  if (g === "1d") {
    return d.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
    });
  }

  const timeOpts =
    g === "10s"
      ? { hour: "2-digit", minute: "2-digit", second: "2-digit" }
      : { hour: "2-digit", minute: "2-digit" };
  const time = d.toLocaleTimeString("fr-FR", timeOpts);

  if (sameDay) {
    return time;
  }

  if (g === "1h") {
    return d.toLocaleString("fr-FR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
    });
  }

  const day = d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
  return `${day} · ${time}`;
}

/**
 * @param {string | null | undefined} iso
 * @param {unknown} granularity
 */
export function formatHistoryBucketTooltip(iso, granularity) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const g = normalizeHistoryGranularity(granularity);
  if (g === "1d") {
    return d.toLocaleDateString("fr-FR", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  return d.toLocaleString("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...(g === "10s" ? { second: "2-digit" } : null),
  });
}

/**
 * Plafond Y serré pour le dashboard analytics (pas le mini-site).
 * Ex. max 2 → 2 (pas 5) ; 1008 → ~1250 (pas 2000) ; 3008 → ~3250 (pas 5000).
 * @param {number} max
 * @returns {number}
 */
export function niceCeilDashboardCounts(max) {
  const raw = Number(max);
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const ceil = Math.max(1, Math.ceil(raw));
  if (ceil <= 12) return ceil;
  const target = Math.ceil(ceil * 1.06);
  const mag = 10 ** Math.floor(Math.log10(target));
  const step = mag >= 100 ? mag / 4 : mag >= 10 ? mag / 2 : 1;
  return Math.ceil(target / step) * step;
}

/**
 * Graduations Y entières, régulières, sans doublon.
 * @param {number} yMax
 * @returns {number[]}
 */
export function buildIntegerYTicks(yMax) {
  const max = Math.max(0, Math.ceil(Number(yMax) || 0));
  if (max <= 0) return [0];
  if (max === 1) return [0, 1];

  const preferredSteps = [4, 5, 3, 2];
  for (const steps of preferredSteps) {
    if (max % steps === 0) {
      /** @type {number[]} */
      const ticks = [];
      const step = max / steps;
      for (let i = 0; i <= steps; i += 1) {
        ticks.push(i * step);
      }
      return ticks;
    }
  }

  // Cherche un plafond « nice » divisible proprement.
  const niceSteps = [5, 4, 2];
  for (const steps of niceSteps) {
    const step = Math.ceil(max / steps);
    const top = step * steps;
    /** @type {number[]} */
    const ticks = [];
    for (let i = 0; i <= steps; i += 1) {
      ticks.push(i * step);
    }
    if (top >= max) return ticks;
  }

  return [0, max];
}

/** Secondes par granularité (miroir backend). */
export const HISTORY_GRANULARITY_SECONDS = Object.freeze({
  "10s": 10,
  "1m": 60,
  "5m": 5 * 60,
  "15m": 15 * 60,
  "1h": 60 * 60,
  "1d": 24 * 60 * 60,
});

/** Plafond de points synthétiques (évite explosion sur longues durées). */
export const HISTORY_TIME_GRID_MAX_POINTS = 180;

/**
 * @param {unknown} granularity
 * @returns {number}
 */
export function historyGranularitySeconds(granularity) {
  const g = normalizeHistoryGranularity(granularity);
  return HISTORY_GRANULARITY_SECONDS[g] || 60;
}

/**
 * Aligne un timestamp sur le début de bucket (epoch UTC, comme le SQL backend).
 * @param {number} ms
 * @param {number} stepSec
 */
export function alignHistoryBucketMs(ms, stepSec) {
  const sec = Math.floor(Number(ms) / 1000);
  const step = Math.max(1, Math.floor(Number(stepSec) || 60));
  return Math.floor(sec / step) * step * 1000;
}

/**
 * Remplit les buckets manquants entre first et last à la granularité donnée.
 * - period : 0 sur les trous
 * - cumulative : maintien de la dernière valeur
 * Si trop de points (> maxPoints), retourne la série sparse inchangée
 * (le rendu bascule alors sur une échelle X temporelle proportionnelle).
 *
 * @param {Array<Record<string, unknown>>} points
 * @param {unknown} granularity
 * @param {{
 *   mode?: "period" | "cumulative";
 *   maxPoints?: number;
 *   valueKeys?: string[];
 * }} [opts]
 */
export function expandHistoryPointsToTimeGrid(points, granularity, opts = {}) {
  const list = Array.isArray(points) ? points : [];
  if (list.length <= 1) return list;

  const stepSec = historyGranularitySeconds(granularity);
  const maxPoints = Math.max(
    2,
    Number(opts.maxPoints) || HISTORY_TIME_GRID_MAX_POINTS,
  );
  const mode = opts.mode === "period" ? "period" : "cumulative";
  const valueKeys = Array.isArray(opts.valueKeys)
    ? opts.valueKeys
    : Object.keys(list[0] || {}).filter((k) => k !== "bucketStart");

  const times = list
    .map((p) => {
      const d = parseBucketDate(
        typeof p?.bucketStart === "string" ? p.bucketStart : null,
      );
      return d ? d.getTime() : NaN;
    })
    .filter((t) => Number.isFinite(t));
  if (times.length <= 1) return list;

  const first = alignHistoryBucketMs(Math.min(...times), stepSec);
  const last = alignHistoryBucketMs(Math.max(...times), stepSec);
  if (!(last > first)) return list;

  const expected =
    Math.floor((last - first) / (stepSec * 1000)) + 1;
  if (expected > maxPoints) {
    // Trop dense : garder sparse — l’axe X temporel proportionnel gère l’espacement.
    return list;
  }

  /** @type {Map<number, Record<string, unknown>>} */
  const byMs = new Map();
  for (const p of list) {
    const d = parseBucketDate(
      typeof p?.bucketStart === "string" ? p.bucketStart : null,
    );
    if (!d) continue;
    byMs.set(alignHistoryBucketMs(d.getTime(), stepSec), p);
  }

  /** @type {Record<string, unknown>} */
  let lastKnown = { ...list[0] };
  /** @type {Record<string, unknown>[]} */
  const out = [];
  for (let t = first; t <= last; t += stepSec * 1000) {
    const hit = byMs.get(t);
    if (hit) {
      lastKnown = { ...hit };
      out.push({ ...hit, bucketStart: new Date(t).toISOString() });
      continue;
    }
    /** @type {Record<string, unknown>} */
    const row = { bucketStart: new Date(t).toISOString() };
    for (const key of valueKeys) {
      if (mode === "period") {
        const sample = list[0]?.[key];
        row[key] =
          typeof sample === "number"
            ? 0
            : Array.isArray(sample)
              ? []
              : sample && typeof sample === "object"
                ? null
                : 0;
      } else {
        row[key] = lastKnown[key];
      }
    }
    out.push(row);
  }
  return out;
}

/**
 * Remplit optionsSeries (proportions) : maintien des dernières proportions.
 * @param {Array<{
 *   bucketStart?: string;
 *   options?: Array<{ optionId?: string; cumulativePercent?: number; cumulativeAnswers?: number }>;
 *   [k: string]: unknown;
 * }>} series
 * @param {unknown} granularity
 * @param {{ maxPoints?: number }} [opts]
 */
export function expandProportionsHistoryToTimeGrid(series, granularity, opts = {}) {
  const list = Array.isArray(series) ? series : [];
  if (list.length <= 1) return list;

  const stepSec = historyGranularitySeconds(granularity);
  const maxPoints = Math.max(
    2,
    Number(opts.maxPoints) || HISTORY_TIME_GRID_MAX_POINTS,
  );
  const times = list
    .map((p) => {
      const d = parseBucketDate(p?.bucketStart);
      return d ? d.getTime() : NaN;
    })
    .filter((t) => Number.isFinite(t));
  if (times.length <= 1) return list;

  const first = alignHistoryBucketMs(Math.min(...times), stepSec);
  const last = alignHistoryBucketMs(Math.max(...times), stepSec);
  if (!(last > first)) return list;
  const expected = Math.floor((last - first) / (stepSec * 1000)) + 1;
  if (expected > maxPoints) return list;

  /** @type {Map<number, (typeof list)[number]>} */
  const byMs = new Map();
  for (const p of list) {
    const d = parseBucketDate(p?.bucketStart);
    if (!d) continue;
    byMs.set(alignHistoryBucketMs(d.getTime(), stepSec), p);
  }

  let lastKnown = list[0];
  /** @type {typeof list} */
  const out = [];
  for (let t = first; t <= last; t += stepSec * 1000) {
    const hit = byMs.get(t);
    if (hit) {
      lastKnown = hit;
      out.push({ ...hit, bucketStart: new Date(t).toISOString() });
    } else {
      out.push({
        ...lastKnown,
        bucketStart: new Date(t).toISOString(),
        options: Array.isArray(lastKnown?.options)
          ? lastKnown.options.map((o) => ({ ...o }))
          : [],
      });
    }
  }
  return out;
}

/**
 * Position X (0…1) d’un bucket sur une échelle temporelle réelle.
 * @param {Array<string | null | undefined>} buckets
 * @param {number} index
 */
export function historyTimeScaleRatio(buckets, index) {
  const list = Array.isArray(buckets) ? buckets : [];
  const n = list.length;
  if (n <= 1) return 0.5;
  if (index <= 0) return 0;
  if (index >= n - 1) return 1;

  const times = list.map((iso) => {
    const d = parseBucketDate(iso);
    return d ? d.getTime() : NaN;
  });
  if (times.some((t) => !Number.isFinite(t))) {
    return index / Math.max(1, n - 1);
  }
  const t0 = times[0];
  const t1 = times[n - 1];
  if (!(t1 > t0)) return index / Math.max(1, n - 1);
  return (times[index] - t0) / (t1 - t0);
}

/**
 * Index de graduations X selon le nombre de points et la largeur utile.
 * @param {number} n
 * @param {{ chartWidthPx?: number; narrow?: boolean }} [opts]
 */
export function pickHistoryXTickIndexes(n, opts = {}) {
  if (n <= 0) return [];
  if (n === 1) return [0];
  if (n === 2) return [0, 1];

  const width = Number(opts.chartWidthPx) || (opts.narrow ? 320 : 720);
  const labelBudget = opts.narrow ? 72 : 96;
  const maxTicks = Math.max(
    2,
    Math.min(n, Math.floor(Math.max(160, width) / labelBudget)),
  );

  if (n <= maxTicks) {
    return Array.from({ length: n }, (_, i) => i);
  }

  /** @type {number[]} */
  const out = [];
  const last = n - 1;
  for (let t = 0; t < maxTicks; t += 1) {
    const idx = Math.round((t / (maxTicks - 1)) * last);
    if (out.length === 0 || out[out.length - 1] !== idx) out.push(idx);
  }
  if (out[0] !== 0) out.unshift(0);
  if (out[out.length - 1] !== last) out.push(last);
  return [...new Set(out)].sort((a, b) => a - b);
}
