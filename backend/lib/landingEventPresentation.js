/**
 * Présentation Landing « ✨ L'événement » — helpers purs (tri programme, légendes, messages V3).
 */

const CAPTION_MAX = 200;
const PROGRAM_TITLE_MAX = 120;
const PROGRAM_TIME_MAX = 40;
const META_DATE_MAX = 120;
const META_VENUE_MAX = 200;
const META_HOURS_MAX = 120;
const PROGRAM_MAX_ITEMS = 40;
const MESSAGE_TITLE_MAX = 200;
const MESSAGE_BODY_MAX = 4000;
const MESSAGE_PHOTOS_MAX = 8;
/** sortOrder pour horaires non parsables (fin de liste, ordre stable via createdAt). */
const UNPARSED_SORT_BASE = 10_000;

/**
 * @param {unknown} raw
 * @returns {number | null} minutes depuis minuit
 */
function parseProgramTimeToMinutes(raw) {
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
 * @returns {number}
 */
function programSortOrderFromTimeLabel(timeLabel) {
  const mins = parseProgramTimeToMinutes(timeLabel);
  if (mins == null) return UNPARSED_SORT_BASE;
  return mins;
}

/**
 * Normalise une heure saisie vers le libellé stocké (ex. 18h00).
 * @param {number} hours
 * @param {number} minutes
 * @returns {string | null}
 */
function formatProgramTimeLabel(hours, minutes) {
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
 * Titre d'étape exploitable (pas vide, pas seulement séparateurs).
 * @param {unknown} raw
 * @returns {boolean}
 */
function isValidProgramTitle(raw) {
  const title = String(raw || "").trim();
  if (!title) return false;
  if (/^[-–—\s.:]+$/.test(title)) return false;
  return true;
}

/**
 * Normalise un timeLabel API : "" autorisé ; non vide doit être une heure 00–23.
 * @param {unknown} raw
 * @returns {string | undefined} undefined = invalide
 */
function normalizeProgramTimeLabelInput(raw) {
  if (raw === null) return "";
  if (raw === undefined) return "";
  if (typeof raw !== "string" && typeof raw !== "number") return undefined;
  const t = String(raw).trim();
  if (t === "") return "";
  const mins = parseProgramTimeToMinutes(t);
  if (mins == null) return undefined;
  return formatProgramTimeLabel(Math.floor(mins / 60), mins % 60) || undefined;
}

/**
 * Parse une ligne collée (ajout en masse).
 * @param {unknown} line
 * @returns {{
 *   status: "empty" | "ok" | "invalid";
 *   timeLabel?: string;
 *   title?: string;
 *   raw?: string;
 *   reason?: string;
 * }}
 */
function parseProgramBulkLine(line) {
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
    if (title.length > PROGRAM_TITLE_MAX) {
      return { status: "invalid", raw, reason: "titre_trop_long" };
    }
    return {
      status: "ok",
      timeLabel,
      title: title.slice(0, PROGRAM_TITLE_MAX),
    };
  }

  // Préfixe horaire sans titre réel (ex. « 11h00 - », « 09h ») :
  // ne jamais rétrograder silencieusement en titre sans horaire.
  if (/^\d{1,2}\s*[hH:]/.test(raw)) {
    return { status: "invalid", raw, reason: "heure_ou_titre" };
  }

  if (!isValidProgramTitle(raw)) {
    return { status: "invalid", raw, reason: "titre" };
  }
  if (raw.length > PROGRAM_TITLE_MAX) {
    return { status: "invalid", raw, reason: "titre_trop_long" };
  }
  return { status: "ok", timeLabel: "", title: raw.slice(0, PROGRAM_TITLE_MAX) };
}

/**
 * @param {unknown} text
 * @returns {{
 *   items: Array<{ timeLabel: string; title: string }>;
 *   invalidLines: Array<{ raw: string; reason?: string }>;
 *   emptySkipped: number;
 * }}
 */
function parseProgramBulkText(text) {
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
 * @param {Array<{ timeLabel?: string; sortOrder?: number; createdAt?: string | Date; id?: string; title?: string }>} items
 */
function sortLandingProgramItems(items) {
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
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (ta !== tb) return ta - tb;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
}

/**
 * @param {unknown} raw
 * @param {number} max
 * @returns {string | null | undefined} null = clear ; undefined = invalid
 */
function normalizeOptionalBoundedText(raw, max) {
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (t === "") return null;
  return t.slice(0, max);
}

/**
 * @param {unknown} raw
 * @returns {string | null | undefined}
 */
function normalizeLandingCaption(raw) {
  return normalizeOptionalBoundedText(raw, CAPTION_MAX);
}

/**
 * IDs de photos showcase pour illustrer un message.
 * @param {unknown} raw
 * @param {Set<string> | string[] | null | undefined} [allowedIds]
 * @returns {string[] | null | undefined} null = clear ; undefined = invalid
 */
function normalizeLandingMessagePhotoIds(raw, allowedIds) {
  if (raw === null) return null;
  if (raw === undefined) return undefined;
  let list = raw;
  if (typeof raw === "string") {
    const t = raw.trim();
    if (t === "") return null;
    try {
      list = JSON.parse(t);
    } catch {
      return undefined;
    }
  }
  if (!Array.isArray(list)) return undefined;
  const allowed =
    allowedIds instanceof Set
      ? allowedIds
      : Array.isArray(allowedIds)
        ? new Set(allowedIds.map(String))
        : null;
  /** @type {string[]} */
  const out = [];
  const seen = new Set();
  for (const item of list) {
    if (typeof item !== "string" && typeof item !== "number") continue;
    const id = String(item).trim();
    if (!id || seen.has(id)) continue;
    if (allowed && !allowed.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MESSAGE_PHOTOS_MAX) break;
  }
  return out.length ? out : null;
}

/**
 * @param {unknown} raw
 * @returns {string[]}
 */
function parseStoredLandingPhotoIds(raw) {
  const normalized = normalizeLandingMessagePhotoIds(raw, null);
  return Array.isArray(normalized) ? normalized : [];
}

/**
 * Retire un id des listes intro/thanks (sans toucher au fichier).
 * @param {string[]} ids
 * @param {string} photoId
 * @returns {string[]}
 */
function removePhotoIdFromList(ids, photoId) {
  const pid = String(photoId || "").trim();
  if (!pid || !Array.isArray(ids)) return Array.isArray(ids) ? [...ids] : [];
  return ids.filter((id) => String(id) !== pid);
}

/**
 * @param {{ landingIntroPhotoIds?: unknown; landingThanksPhotoIds?: unknown }} eventLike
 * @returns {Set<string>}
 */
function collectReferencedMessagePhotoIds(eventLike = {}) {
  const out = new Set();
  for (const id of parseStoredLandingPhotoIds(eventLike.landingIntroPhotoIds)) {
    out.add(id);
  }
  for (const id of parseStoredLandingPhotoIds(eventLike.landingThanksPhotoIds)) {
    out.add(id);
  }
  return out;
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
function shouldShowLandingEvenementSection(input = {}) {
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
 * Infos pratiques = textes/liens complémentaires uniquement (pas méta structurée).
 * @param {{
 *   infoSectionTitle?: string | null;
 *   infoSectionText?: string | null;
 *   infoPrimaryCtaLabel?: string | null;
 *   infoPrimaryCtaUrl?: string | null;
 *   infoSecondaryCtaLabel?: string | null;
 *   infoSecondaryCtaUrl?: string | null;
 * }} input
 */
function hasLandingComplementaryInfo(input = {}) {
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
function splitLandingMessageParagraphs(body) {
  const raw = String(body || "").replace(/\r\n/g, "\n").trim();
  if (!raw) return [];
  return raw
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

module.exports = {
  CAPTION_MAX,
  PROGRAM_TITLE_MAX,
  PROGRAM_TIME_MAX,
  META_DATE_MAX,
  META_VENUE_MAX,
  META_HOURS_MAX,
  PROGRAM_MAX_ITEMS,
  MESSAGE_TITLE_MAX,
  MESSAGE_BODY_MAX,
  MESSAGE_PHOTOS_MAX,
  UNPARSED_SORT_BASE,
  parseProgramTimeToMinutes,
  programSortOrderFromTimeLabel,
  formatProgramTimeLabel,
  isValidProgramTitle,
  normalizeProgramTimeLabelInput,
  parseProgramBulkLine,
  parseProgramBulkText,
  sortLandingProgramItems,
  normalizeOptionalBoundedText,
  normalizeLandingCaption,
  normalizeLandingMessagePhotoIds,
  parseStoredLandingPhotoIds,
  removePhotoIdFromList,
  collectReferencedMessagePhotoIds,
  shouldShowLandingEvenementSection,
  hasLandingComplementaryInfo,
  splitLandingMessageParagraphs,
};
