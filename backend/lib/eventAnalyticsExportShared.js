/**
 * Lot 2B / 2B bis — helpers partagés exports stats (CSV + Excel).
 * Aucune PII ; protection injection formules ; % sans NaN/Inf.
 */

const AVOTE_PURPLE = "7C3AED";
const AVOTE_PURPLE_DARK = "5B21B6";
const AVOTE_HEADER_FG = "FFFFFF";
const AVOTE_ZEBRA = "F5F3FF";

/** Fuseau d’affichage exports — aligné dashboard FR (navigateur orga). */
const EXPORT_DISPLAY_TZ = "Europe/Paris";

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
        ? formatExportDateTimeFr(sanitized)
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
 * @param {{ eventTitle?: string; kind: "results"|"analysis"|"excel"|"pdf"; generatedAt?: Date }} opts
 */
function buildExportFilename(opts = {}) {
  const slug = slugifyFilenamePart(opts.eventTitle);
  const d = opts.generatedAt instanceof Date ? opts.generatedAt : new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const stamp = `${y}${m}${day}`;
  if (opts.kind === "pdf") return `avote-${slug}-${stamp}-rapport.pdf`;
  if (opts.kind === "excel") return `avote-${slug}-${stamp}-rapport.xlsx`;
  if (opts.kind === "results") return `avote-${slug}-${stamp}-resultats.csv`;
  return `avote-${slug}-${stamp}-statistiques.csv`;
}

/**
 * Date/heure lisible Europe/Paris (dashboard FR).
 * Cause du décalage ~1h Lot 2B : cellules Excel Date en UTC affichées
 * hors fuseau orga ; on formate explicitement en Europe/Paris.
 * @param {string|Date|null|undefined} value
 * @param {{ dateOnly?: boolean }} [opts]
 */
function formatExportDateTimeFr(value, opts = {}) {
  if (value == null || value === "") return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  if (opts.dateOnly) {
    return d.toLocaleDateString("fr-FR", {
      timeZone: EXPORT_DISPLAY_TZ,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }
  return d.toLocaleString("fr-FR", {
    timeZone: EXPORT_DISPLAY_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function questionTypeLabelFr(type) {
  const t = String(type || "").toLowerCase();
  const map = {
    single: "Choix unique",
    multiple: "Choix multiples",
    quiz: "Quiz",
    lead: "Formulaire",
    contest: "Concours",
    rating: "Échelle de notation",
    ranking: "Classement par préférence",
    open_text: "Texte libre",
    word_cloud: "Nuage de mots",
  };
  if (map[t]) return map[t];
  const u = String(type || "").toUpperCase();
  if (u === "SINGLE_CHOICE" || u === "YES_NO" || u === "SINGLE") return "Choix unique";
  if (u === "MULTIPLE_CHOICE" || u === "MULTIPLE") return "Choix multiples";
  if (u === "QUIZ") return "Quiz";
  if (u === "RATING") return "Échelle de notation";
  if (u === "RANKING") return "Classement par préférence";
  if (u === "OPEN_TEXT") return "Texte libre";
  if (u === "WORD_CLOUD") return "Nuage de mots";
  if (u === "LEAD" || u === "CONTEST_ENTRY" || u === "CONTEST") {
    return u.startsWith("LEAD") ? "Formulaire" : "Concours";
  }
  return String(type || "—");
}

function questionStatusLabelFr(status) {
  const s = String(status || "").toUpperCase();
  const map = {
    DRAFT: "Brouillon",
    SCHEDULED: "Planifiée",
    ACTIVE: "Ouverte",
    CLOSED: "Clôturée",
    ARCHIVED: "Archivée",
  };
  return map[s] || s || "—";
}

function liveStateLabelFr(state) {
  const s = String(state || "").toUpperCase();
  const map = {
    WAITING: "En attente",
    LIVE: "En cours",
    PAUSED: "En pause",
    FINISHED: "Terminé",
  };
  return map[s] || s || "—";
}

/**
 * Parse seuil % : chaîne vide / absente → défaut (évite Number("") === 0).
 * @param {unknown} raw
 * @param {number} fallback
 */
function parseThresholdPct(raw, fallback) {
  if (raw == null) return fallback;
  const s = String(raw).trim();
  if (s === "") return fallback;
  const n = Number(s);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, n));
}

/**
 * Résume les filtres réellement actifs (seuils par défaut exclus).
 * @param {Record<string, unknown>|null|undefined} filters
 * @param {{ questionLabelById?: Record<string, string> }} [opts]
 */
function describeExportScope(filters, opts = {}) {
  const f = filters && typeof filters === "object" ? filters : {};
  /** @type {string[]} */
  const parts = [];

  const from = f.from ? String(f.from) : "";
  const to = f.to ? String(f.to) : "";
  if (from || to) {
    const fromFr = from ? formatExportDateTimeFr(from) : "…";
    const toFr = to ? formatExportDateTimeFr(to) : "…";
    if (from && to) parts.push(`Période : du ${fromFr} au ${toFr}`);
    else if (from) parts.push(`Période : à partir du ${fromFr}`);
    else parts.push(`Période : jusqu’au ${toFr}`);
  }

  if (f.pollId) {
    const labels = opts.questionLabelById || {};
    const qLabel = labels[String(f.pollId)];
    parts.push(
      qLabel
        ? `Question : ${qLabel}`
        : `Question : ${String(f.pollId)}`,
    );
  }

  if (f.type && String(f.type).toUpperCase() !== "ALL") {
    parts.push(`Type de question : ${questionTypeLabelFr(f.type)}`);
  }
  if (f.status && String(f.status).toUpperCase() !== "ALL") {
    parts.push(`État : ${questionStatusLabelFr(f.status)}`);
  }
  if (f.liveState && String(f.liveState).toUpperCase() !== "ALL") {
    parts.push(`État live : ${liveStateLabelFr(f.liveState)}`);
  }

  if (
    f.underThresholdPct != null &&
    String(f.underThresholdPct).trim() !== "" &&
    Number(f.underThresholdPct) !== 30
  ) {
    parts.push(
      `Seuil participation faible : ${Number(f.underThresholdPct)} %`,
    );
  }
  if (
    f.topThresholdPct != null &&
    String(f.topThresholdPct).trim() !== "" &&
    Number(f.topThresholdPct) !== 60
  ) {
    parts.push(
      `Seuil forte participation : ${Number(f.topThresholdPct)} %`,
    );
  }

  const scope = parts.length ? "selection" : "complet";
  return {
    scope,
    scopeLabel: scope === "complet" ? "Événement complet" : "Sélection actuelle",
    filtersSummary: parts.length ? parts.join(" · ") : "Aucun",
    hasActiveFilters: parts.length > 0,
  };
}

/**
 * Aligne un instant sur le début de bucket (même logique export dataset).
 * @param {string|Date} value
 * @param {number} bucketMinutes
 */
function alignBucketStartIso(value, bucketMinutes) {
  const mins = Math.max(1, Number(bucketMinutes) || 1);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  d.setSeconds(0, 0);
  const m = d.getMinutes();
  d.setMinutes(Math.floor(m / mins) * mins);
  return d.toISOString();
}

/**
 * Libellé court axe temporel (Europe/Paris).
 * @param {string|Date} value
 */
function formatExportAxisLabelFr(value) {
  if (value == null || value === "") return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("fr-FR", {
    timeZone: EXPORT_DISPLAY_TZ,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Insère les buckets à 0 votes entre le premier et le dernier point.
 * Cause Lot 3 final : le dataset n’émet que les buckets ayant des votes
 * (Map agrégée) — les creux disparaissent avant le graphe PDF.
 * À n’utiliser que pour le PDF (Excel/CSV inchangés).
 *
 * @param {Array<{ bucketStart?: string; voteCount?: number }>} series
 * @param {number} bucketMinutes
 * @returns {Array<{ bucketStart: string; voteCount: number }>}
 */
function fillTimelineGapBuckets(series, bucketMinutes) {
  const mins = Math.max(1, Number(bucketMinutes) || 1);
  const stepMs = mins * 60 * 1000;
  const cleaned = (Array.isArray(series) ? series : [])
    .map((p) => {
      const raw =
        typeof p?.bucketStart === "string" ? p.bucketStart : "";
      const bucketStart = raw ? alignBucketStartIso(raw, mins) : "";
      return {
        bucketStart,
        voteCount: Number(p?.voteCount || 0) || 0,
      };
    })
    .filter(
      (p) =>
        p.bucketStart && !Number.isNaN(new Date(p.bucketStart).getTime()),
    )
    .sort((a, b) => a.bucketStart.localeCompare(b.bucketStart));

  if (cleaned.length <= 1) return cleaned;

  /** @type {Map<string, number>} */
  const map = new Map();
  for (const p of cleaned) {
    map.set(p.bucketStart, (map.get(p.bucketStart) || 0) + p.voteCount);
  }

  const firstMs = new Date(cleaned[0].bucketStart).getTime();
  const lastMs = new Date(cleaned[cleaned.length - 1].bucketStart).getTime();
  /** @type {Array<{ bucketStart: string; voteCount: number }>} */
  const out = [];
  for (let t = firstMs; t <= lastMs; t += stepMs) {
    const iso = new Date(t).toISOString();
    out.push({ bucketStart: iso, voteCount: map.get(iso) || 0 });
  }
  return out;
}

/**
 * Chronologie enrichie (cumul, pics) — timestamps réels uniquement.
 * Conserves les voteCount 0 s’ils sont présents dans `series`.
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
      bucketLabel: formatExportDateTimeFr(p.bucketStart),
      axisLabel: formatExportAxisLabelFr(p.bucketStart),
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
  EXPORT_DISPLAY_TZ,
  sanitizeExportCell,
  pctRespondents,
  pctSelections,
  pctRatio,
  escapeCsvField,
  joinCsvRow,
  parseCsvRow,
  slugifyFilenamePart,
  buildExportFilename,
  formatExportDateTimeFr,
  questionTypeLabelFr,
  questionStatusLabelFr,
  liveStateLabelFr,
  parseThresholdPct,
  describeExportScope,
  alignBucketStartIso,
  formatExportAxisLabelFr,
  fillTimelineGapBuckets,
  buildChronologyRows,
};
