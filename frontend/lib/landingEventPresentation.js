/**
 * Présentation Landing « ✨ L'événement » — helpers front (miroir backend).
 */

export const LANDING_CAPTION_MAX = 200;
export const LANDING_PROGRAM_TITLE_MAX = 120;
export const LANDING_PROGRAM_TIME_MAX = 40;
export const LANDING_META_DATE_MAX = 120;
export const LANDING_META_VENUE_MAX = 200;
export const LANDING_META_HOURS_MAX = 120;

/** Valeurs canoniques du champ Format (stocké en `landingHours`). */
export const LANDING_FORMAT_BLANK_LABEL = "Non renseigné";
export const LANDING_FORMAT_VALUES = Object.freeze([
  "Présentiel",
  "Distanciel",
  "Hybride",
]);

/**
 * Options de la liste déroulante Format (admin Accueil).
 * @returns {{ value: string; label: string }[]}
 */
export function getLandingFormatSelectOptions(currentValue = "") {
  const current =
    typeof currentValue === "string" ? currentValue.trim() : "";
  /** @type {{ value: string; label: string }[]} */
  const options = [
    { value: "", label: LANDING_FORMAT_BLANK_LABEL },
    ...LANDING_FORMAT_VALUES.map((v) => ({ value: v, label: v })),
  ];
  // Rétrocompatibilité : conserver une valeur libre existante sans l’effacer.
  if (
    current &&
    !LANDING_FORMAT_VALUES.includes(current) &&
    !options.some((o) => o.value === current)
  ) {
    options.push({ value: current, label: current });
  }
  return options;
}

/**
 * @param {unknown} raw
 * @returns {"presentiel" | "distanciel" | "hybride" | "legacy" | "empty"}
 */
export function resolveLandingFormatKind(raw) {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (!v) return "empty";
  if (v === "Présentiel") return "presentiel";
  if (v === "Distanciel") return "distanciel";
  if (v === "Hybride") return "hybride";
  return "legacy";
}
export const LANDING_MESSAGE_TITLE_MAX = 200;
export const LANDING_MESSAGE_BODY_MAX = 4000;
export const LANDING_MESSAGE_PHOTOS_MAX = 8;

const UNPARSED_SORT_BASE = 10_000;

/**
 * @param {unknown} raw
 * @returns {number | null}
 */
export function parseProgramTimeToMinutes(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return null;
  let m = s.match(/^(\d{1,2})\s*[h:]\s*(\d{2})\s*$/);
  if (m) {
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) return h * 60 + min;
    return null;
  }
  m = s.match(/^(\d{1,2})\s*h\s*$/);
  if (m) {
    const h = Number(m[1]);
    if (h >= 0 && h <= 23) return h * 60;
    return null;
  }
  m = s.match(/^(\d{1,2})\s*:\s*(\d{2})\s*$/);
  if (m) {
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) return h * 60 + min;
  }
  return null;
}

/**
 * @param {string} timeLabel
 */
export function programSortOrderFromTimeLabel(timeLabel) {
  const mins = parseProgramTimeToMinutes(timeLabel);
  if (mins == null) return UNPARSED_SORT_BASE;
  return mins;
}

/**
 * @param {number} hours
 * @param {number} minutes
 * @returns {string | null}
 */
export function formatProgramTimeLabel(hours, minutes) {
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return `${String(hours).padStart(2, "0")}h${String(minutes).padStart(2, "0")}`;
}

/**
 * @param {unknown} raw
 */
export function isValidProgramTitle(raw) {
  const title = String(raw || "").trim();
  if (!title) return false;
  if (/^[-–—\s.:]+$/.test(title)) return false;
  return true;
}

/**
 * @param {unknown} raw
 * @returns {string | undefined}
 */
export function normalizeProgramTimeLabelInput(raw) {
  if (raw === null || raw === undefined) return "";
  if (typeof raw !== "string" && typeof raw !== "number") return undefined;
  const t = String(raw).trim();
  if (t === "") return "";
  const mins = parseProgramTimeToMinutes(t);
  if (mins == null) return undefined;
  return formatProgramTimeLabel(Math.floor(mins / 60), mins % 60) || undefined;
}

/**
 * Convertit une valeur `input[type=time]` (HH:MM) vers le libellé stocké.
 * @param {string} value
 */
export function timeInputValueToLabel(value) {
  const s = String(value || "").trim();
  if (!s) return "";
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return "";
  return formatProgramTimeLabel(Number(m[1]), Number(m[2])) || "";
}

/**
 * Convertit un libellé stocké vers `input[type=time]`.
 * @param {string} label
 */
export function timeLabelToInputValue(label) {
  const mins = parseProgramTimeToMinutes(label);
  if (mins == null) return "";
  const hours = Math.floor(mins / 60);
  const minutes = mins % 60;
  if (hours > 23) return "";
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/**
 * @param {unknown} line
 * @returns {{
 *   status: "empty" | "ok" | "invalid";
 *   timeLabel?: string;
 *   title?: string;
 *   raw?: string;
 *   reason?: string;
 * }}
 */
export function parseProgramBulkLine(line) {
  const raw = String(line || "").replace(/\s+/g, " ").trim();
  if (!raw) return { status: "empty" };

  /** @type {{ hours: number; minutes: number; title: string } | null} */
  let timed = null;
  let m = raw.match(/^(\d{1,2})\s*[hH:]\s*(\d{2})\s*[-–—:]\s*(.+)$/);
  if (m) {
    timed = { hours: Number(m[1]), minutes: Number(m[2]), title: m[3] };
  } else if ((m = raw.match(/^(\d{1,2})\s*[hH]\s*[-–—:]\s*(.+)$/))) {
    timed = { hours: Number(m[1]), minutes: 0, title: m[2] };
  } else if ((m = raw.match(/^(\d{1,2})\s*[hH:]\s*(\d{2})\s+(.+)$/))) {
    timed = { hours: Number(m[1]), minutes: Number(m[2]), title: m[3] };
  } else if ((m = raw.match(/^(\d{1,2})\s*[hH]\s+(.+)$/))) {
    timed = { hours: Number(m[1]), minutes: 0, title: m[2] };
  }

  if (timed) {
    const title = String(timed.title || "").trim();
    const timeLabel = formatProgramTimeLabel(timed.hours, timed.minutes);
    if (timeLabel == null) {
      return { status: "invalid", raw, reason: "heure" };
    }
    if (!isValidProgramTitle(title)) {
      return { status: "invalid", raw, reason: "titre" };
    }
    if (title.length > LANDING_PROGRAM_TITLE_MAX) {
      return { status: "invalid", raw, reason: "titre_trop_long" };
    }
    return {
      status: "ok",
      timeLabel,
      title: title.slice(0, LANDING_PROGRAM_TITLE_MAX),
    };
  }

  if (/^\d{1,2}\s*[hH:]/.test(raw)) {
    return { status: "invalid", raw, reason: "heure_ou_titre" };
  }
  if (!isValidProgramTitle(raw)) {
    return { status: "invalid", raw, reason: "titre" };
  }
  if (raw.length > LANDING_PROGRAM_TITLE_MAX) {
    return { status: "invalid", raw, reason: "titre_trop_long" };
  }
  return {
    status: "ok",
    timeLabel: "",
    title: raw.slice(0, LANDING_PROGRAM_TITLE_MAX),
  };
}

/**
 * @param {unknown} text
 */
export function parseProgramBulkText(text) {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  /** @type {Array<{ timeLabel: string; title: string }>} */
  const items = [];
  /** @type {Array<{ raw: string; reason?: string }>} */
  const invalidLines = [];
  let emptySkipped = 0;
  for (const line of lines) {
    const parsed = parseProgramBulkLine(line);
    if (parsed.status === "empty") {
      emptySkipped += 1;
      continue;
    }
    if (parsed.status === "invalid") {
      invalidLines.push({
        raw: parsed.raw || String(line),
        reason: parsed.reason,
      });
      continue;
    }
    items.push({
      timeLabel: parsed.timeLabel || "",
      title: parsed.title || "",
    });
  }
  return { items, invalidLines, emptySkipped };
}

/**
 * @param {Array<{ timeLabel?: string; sortOrder?: number; createdAt?: string; id?: string }>} items
 */
export function sortLandingProgramItems(items) {
  if (!Array.isArray(items)) return [];
  return [...items].sort((a, b) => {
    const sa =
      typeof a.sortOrder === "number"
        ? a.sortOrder
        : programSortOrderFromTimeLabel(a.timeLabel || "");
    const sb =
      typeof b.sortOrder === "number"
        ? b.sortOrder
        : programSortOrderFromTimeLabel(b.timeLabel || "");
    if (sa !== sb) return sa - sb;
    const ta = a.createdAt ? Date.parse(a.createdAt) || 0 : 0;
    const tb = b.createdAt ? Date.parse(b.createdAt) || 0 : 0;
    if (ta !== tb) return ta - tb;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
}

/**
 * @param {{
 *   landingEventDate?: string | null;
 *   landingVenue?: string | null;
 *   landingHours?: string | null;
 *   programItems?: unknown[];
 *   showcasePhotos?: unknown[];
 *   landingIntroBody?: string | null;
 *   landingThanksBody?: string | null;
 *   afterLive?: boolean;
 * }} input
 */
export function shouldShowLandingEvenementSection(input = {}) {
  const hasMeta =
    Boolean(String(input.landingEventDate || "").trim()) ||
    Boolean(String(input.landingVenue || "").trim()) ||
    Boolean(String(input.landingHours || "").trim());
  const hasProgram =
    Array.isArray(input.programItems) && input.programItems.length > 0;
  const hasGallery =
    Array.isArray(input.showcasePhotos) && input.showcasePhotos.length > 0;
  const hasIntro = Boolean(String(input.landingIntroBody || "").trim());
  const hasThanks =
    Boolean(input.afterLive) &&
    Boolean(String(input.landingThanksBody || "").trim());
  return hasMeta || hasProgram || hasGallery || hasIntro || hasThanks;
}

/**
 * @param {{
 *   infoSectionTitle?: string | null;
 *   infoSectionText?: string | null;
 *   infoPrimaryCtaLabel?: string | null;
 *   infoPrimaryCtaUrl?: string | null;
 *   infoSecondaryCtaLabel?: string | null;
 *   infoSecondaryCtaUrl?: string | null;
 * }} input
 */
export function hasLandingComplementaryInfo(input = {}) {
  const title = String(input.infoSectionTitle || "").trim();
  const text = String(input.infoSectionText || "").trim();
  const pL = String(input.infoPrimaryCtaLabel || "").trim();
  const pU = String(input.infoPrimaryCtaUrl || "").trim();
  const sL = String(input.infoSecondaryCtaLabel || "").trim();
  const sU = String(input.infoSecondaryCtaUrl || "").trim();
  return Boolean(title || text || (pL && pU) || (sL && sU));
}

/**
 * @param {string | null | undefined} body
 * @returns {string[]}
 */
export function splitLandingMessageParagraphs(body) {
  const raw = String(body || "").replace(/\r\n/g, "\n").trim();
  if (!raw) return [];
  return raw
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * @param {unknown} raw
 * @returns {string[]}
 */
export function parseLandingMessagePhotoIds(raw) {
  if (raw == null) return [];
  let list = raw;
  if (typeof raw === "string") {
    const t = raw.trim();
    if (!t) return [];
    try {
      list = JSON.parse(t);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const item of list) {
    const id = String(item || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= LANDING_MESSAGE_PHOTOS_MAX) break;
  }
  return out;
}
