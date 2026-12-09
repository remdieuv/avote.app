/**
 * Lot 2B — helpers partagés exports stats (CSV + Excel).
 * Aucune PII ; protection injection formules ; % sans NaN/Inf.
 */

const AVOTE_PURPLE = "7C3AED";
const AVOTE_PURPLE_DARK = "5B21B6";
const AVOTE_HEADER_FG = "FFFFFF";
const AVOTE_ZEBRA = "F5F3FF";

/**
 * Protège les cellules texte contre l’injection de formules Excel/CSV
 * tout en laissant passer les nombres négatifs légitimes.
 * @param {unknown} value
 * @returns {string|number|boolean|Date|null}
 */
function sanitizeExportCell(value) {
  if (value == null) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return 0;
    return value;
  }
  if (typeof value === "boolean") return value;
  if (value instanceof Date) return value;
  const s = String(value);
  if (s === "") return "";
  // Nombres légitimes (y compris négatifs / décimaux FR non — on garde point)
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
 * % répondants = sélections option / répondants distincts question.
 * @param {number} selections
 * @param {number} respondents
 */
function pctRespondents(selections, respondents) {
  const num = Number(selections) || 0;
  const den = Number(respondents) || 0;
  if (den <= 0) return 0;
  const v = (num / den) * 100;
  return Number.isFinite(v) ? Math.round(v * 10) / 10 : 0;
}

/**
 * % sélections = sélections option / total sélections question.
 * @param {number} selections
 * @param {number} totalSelections
 */
function pctSelections(selections, totalSelections) {
  const num = Number(selections) || 0;
  const den = Number(totalSelections) || 0;
  if (den <= 0) return 0;
  const v = (num / den) * 100;
  return Number.isFinite(v) ? Math.round(v * 10) / 10 : 0;
}

/** Ratio 0–1 pour format Excel % natif. */
function pctRatio(pctValue) {
  const n = Number(pctValue);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n / 100) * 10000) / 10000;
}

/**
 * @param {unknown} v
 */
function escapeCsvField(v) {
  const sanitized = sanitizeExportCell(v);
  const s =
    typeof sanitized === "number" || typeof sanitized === "boolean"
      ? String(sanitized)
      : sanitized instanceof Date
        ? sanitized.toISOString()
        : String(sanitized ?? "");
  if (/[;"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * @param {unknown[]} cols
 */
function joinCsvRow(cols) {
  return (Array.isArray(cols) ? cols : []).map(escapeCsvField).join(";");
}

/**
 * Parse une ligne CSV `;` (tests + validation).
 * @param {string} line
 * @returns {string[]}
 */
function parseCsvRow(line) {
  const raw = String(line ?? "").replace(/^\uFEFF/, "");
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

/**
 * @param {string} title
 */
function slugifyFilenamePart(title) {
  const raw = String(title || "evenement")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return (raw || "evenement").toLowerCase();
}

/**
 * @param {{ eventTitle?: string; kind: "results"|"analysis"|"excel"; generatedAt?: Date }} opts
 */
function buildExportFilename(opts = {}) {
  const slug = slugifyFilenamePart(opts.eventTitle);
  const d = opts.generatedAt instanceof Date ? opts.generatedAt : new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const stamp = `${y}${m}${day}`;
  if (opts.kind === "excel") return `avote-${slug}-${stamp}-rapport.xlsx`;
  if (opts.kind === "results") return `avote-${slug}-${stamp}-resultats.csv`;
  return `avote-${slug}-${stamp}-statistiques.csv`;
}

/**
 * Résume les filtres actifs pour traçabilité dans les fichiers.
 * @param {Record<string, unknown>|null|undefined} filters
 */
function describeExportScope(filters) {
  const f = filters && typeof filters === "object" ? filters : {};
  const parts = [];
  if (f.from) parts.push(`from=${f.from}`);
  if (f.to) parts.push(`to=${f.to}`);
  if (f.pollId) parts.push(`pollId=${f.pollId}`);
  if (f.type && String(f.type).toUpperCase() !== "ALL") parts.push(`type=${f.type}`);
  if (f.status && String(f.status).toUpperCase() !== "ALL") {
    parts.push(`status=${f.status}`);
  }
  if (f.liveState && String(f.liveState).toUpperCase() !== "ALL") {
    parts.push(`liveState=${f.liveState}`);
  }
  if (f.underThresholdPct != null && Number(f.underThresholdPct) !== 30) {
    parts.push(`underThresholdPct=${f.underThresholdPct}`);
  }
  if (f.topThresholdPct != null && Number(f.topThresholdPct) !== 60) {
    parts.push(`topThresholdPct=${f.topThresholdPct}`);
  }
  const scope = parts.length ? "selection" : "complet";
  return {
    scope,
    scopeLabel: scope === "complet" ? "Événement complet" : "Sélection actuelle",
    filtersSummary: parts.length ? parts.join(" | ") : "aucun filtre",
    hasActiveFilters: parts.length > 0,
  };
}

/**
 * Chronologie enrichie (cumul, pics) — timestamps réels uniquement.
 * @param {Array<{ bucketStart?: string; voteCount?: number }>} series
 * @param {number} bucketMinutes
 */
function buildChronologyRows(series, bucketMinutes) {
  const list = (Array.isArray(series) ? series : [])
    .map((p) => ({
      bucketStart: typeof p?.bucketStart === "string" ? p.bucketStart : "",
      voteCount: Number(p?.voteCount || 0) || 0,
    }))
    .filter((p) => p.bucketStart && !Number.isNaN(new Date(p.bucketStart).getTime()))
    .sort((a, b) => a.bucketStart.localeCompare(b.bucketStart));

  let cumulative = 0;
  const rows = list.map((p) => {
    cumulative += p.voteCount;
    return {
      bucketStart: p.bucketStart,
      voteCount: p.voteCount,
      cumulative,
      bucketMinutes: Number(bucketMinutes) || 1,
    };
  });

  const active = rows.filter((r) => r.voteCount > 0);
  const maxVotes = active.length ? Math.max(...active.map((r) => r.voteCount)) : 0;
  const peaks = active.filter((r) => r.voteCount === maxVotes && maxVotes > 0);
  return { rows, peaks, maxVotes, totalVotes: cumulative };
}

module.exports = {
  AVOTE_PURPLE,
  AVOTE_PURPLE_DARK,
  AVOTE_HEADER_FG,
  AVOTE_ZEBRA,
  sanitizeExportCell,
  pctRespondents,
  pctSelections,
  pctRatio,
  escapeCsvField,
  joinCsvRow,
  parseCsvRow,
  slugifyFilenamePart,
  buildExportFilename,
  describeExportScope,
  buildChronologyRows,
};
