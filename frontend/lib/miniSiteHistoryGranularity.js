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
