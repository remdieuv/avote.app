/**
 * Lot 2 Contacts — helpers partagés exports CSV / Excel.
 * PII uniquement dans le buffer réponse (pas de log contenu).
 */

const {
  sanitizeExportCell,
  escapeCsvField,
  joinCsvRow,
  parseCsvRow,
  slugifyFilenamePart,
  formatExportDateTimeFr,
  EXPORT_DISPLAY_TZ,
  AVOTE_PURPLE,
  AVOTE_PURPLE_DARK,
  AVOTE_HEADER_FG,
  AVOTE_ZEBRA,
} = require("./eventAnalyticsExportShared");

const PRIMARY_SLOTS = Object.freeze({
  firstName: "Prénom",
  lastName: "Nom",
  phone: "Téléphone",
  email: "E-mail",
});

const BASE_HEADERS = Object.freeze([
  "Date",
  "Événement",
  "Source",
  "Question",
  "Prénom",
  "Nom",
  "Téléphone",
  "E-mail",
  "Consentement",
]);

/**
 * @param {unknown} type
 * @returns {"Formulaire"|"Concours"}
 */
function contactSourceLabel(type) {
  return String(type || "").toUpperCase() === "CONTEST_ENTRY"
    ? "Concours"
    : "Formulaire";
}

/**
 * @param {unknown} consents
 * @param {string|null|undefined} statusHint
 * @returns {"Accord"|"Refus"|"Non recueilli"}
 */
function consentLabelFromLead(consents, statusHint) {
  if (
    statusHint === "accepted" ||
    statusHint === "refused" ||
    statusHint === "not_collected"
  ) {
    if (statusHint === "accepted") return "Accord";
    if (statusHint === "refused") return "Refus";
    return "Non recueilli";
  }
  if (!consents || typeof consents !== "object") return "Non recueilli";
  const m = /** @type {{ marketing?: { accepted?: boolean } }} */ (consents)
    .marketing;
  if (!m || typeof m !== "object") return "Non recueilli";
  if (m.accepted === true) return "Accord";
  if (m.accepted === false) return "Refus";
  return "Non recueilli";
}

/**
 * Prefixe colonnes complémentaires multi-questions.
 * @param {{ pollOrder?: number|null; pollQuestion?: string|null }} row
 */
function complementaryColumnPrefix(row) {
  const order =
    typeof row?.pollOrder === "number" && Number.isFinite(row.pollOrder)
      ? row.pollOrder + 1
      : null;
  if (order != null) return `Q${order} — `;
  const q = String(row?.pollQuestion || "").trim();
  if (q) return `${q.slice(0, 40)} — `;
  return "";
}

/**
 * @param {unknown} def
 * @param {string} fieldId
 */
function slotForFieldId(def, fieldId) {
  if (!def || typeof def !== "object") return null;
  const fields = /** @type {{ fields?: { id?: string; slot?: string|null }[] }} */ (
    def
  ).fields;
  if (!Array.isArray(fields)) return null;
  const f = fields.find((x) => x && x.id === fieldId);
  const slot = f?.slot != null ? String(f.slot) : "";
  return slot && PRIMARY_SLOTS[slot] ? slot : null;
}

/**
 * Map label → valeur pour réponses complémentaires (hors slots LeadCapture).
 * @param {Record<string, unknown>} row — mapLeadRow
 * @param {{ multiPoll?: boolean }} [opts]
 * @returns {Record<string, string>}
 */
function complementaryFieldMap(row, opts = {}) {
  const prefix = opts.multiPoll ? complementaryColumnPrefix(row) : "";
  /** @type {Record<string, string>} */
  const out = {};
  const primaryCovered = new Set(
    Object.keys(PRIMARY_SLOTS).filter((k) =>
      String(row?.[k] ?? "")
        .trim()
        .length,
    ),
  );

  /** @type {{ fieldId?: string; label?: string; value?: string }[]} */
  let display = [];
  if (Array.isArray(row?.answersDisplay) && row.answersDisplay.length > 0) {
    display = row.answersDisplay;
  }

  for (const item of display) {
    const value = String(item?.value ?? "").trim();
    if (!value) continue;
    const slot = slotForFieldId(row?.formDefinition, String(item?.fieldId || ""));
    if (slot && primaryCovered.has(slot)) continue;
    const label = String(item?.label || item?.fieldId || "Champ").trim() || "Champ";
    const key = prefix ? `${prefix}${label}` : label;
    if (!(key in out)) out[key] = value;
  }
  return out;
}

/**
 * Union ordonnée des colonnes complémentaires.
 * @param {Array<Record<string, unknown>>} rows
 * @returns {string[]}
 */
function collectComplementaryColumns(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const pollIds = new Set(
    list.map((r) => r.pollId).filter((id) => id != null && id !== ""),
  );
  const multiPoll = pollIds.size > 1;
  /** @type {string[]} */
  const ordered = [];
  const seen = new Set();
  for (const row of list) {
    const map = complementaryFieldMap(row, { multiPoll });
    for (const key of Object.keys(map)) {
      if (seen.has(key)) continue;
      seen.add(key);
      ordered.push(key);
    }
  }
  return ordered;
}

/**
 * @param {Array<Record<string, unknown>>} rows
 * @returns {string[]}
 */
function buildContactsExportHeaders(rows) {
  return [...BASE_HEADERS, ...collectComplementaryColumns(rows)];
}

/**
 * Une ligne export (valeurs brutes string / date ISO).
 * @param {Record<string, unknown>} row
 * @param {string[]} complementaryKeys
 * @param {{ multiPoll?: boolean }} [opts]
 * @returns {unknown[]}
 */
function buildContactsExportRowValues(row, complementaryKeys, opts = {}) {
  const multiPoll = Boolean(opts.multiPoll);
  const fieldMap = complementaryFieldMap(row, { multiPoll });
  const question =
    String(row.pollQuestion || "").trim() ||
    (typeof row.pollOrder === "number"
      ? `Question ${row.pollOrder + 1}`
      : "");
  return [
    row.createdAt || "",
    row.eventTitle || "",
    contactSourceLabel(row.pollType),
    question,
    row.firstName || "",
    row.lastName || "",
    row.phone || "",
    row.email || "",
    consentLabelFromLead(row.consents, row.marketingConsentStatus),
    ...complementaryKeys.map((k) => fieldMap[k] ?? ""),
  ];
}

/**
 * Date calendaire Europe/Paris → AAAA-MM-JJ.
 * @param {Date} [d]
 */
function parisDateStamp(d = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: EXPORT_DISPLAY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(d instanceof Date ? d : new Date());
}

/**
 * @param {{
 *   eventTitle?: string | null;
 *   filtered?: boolean;
 *   kind: "csv" | "xlsx";
 *   generatedAt?: Date;
 * }} opts
 */
function buildContactsExportFilename(opts = {}) {
  const stamp = parisDateStamp(opts.generatedAt);
  const filtered = opts.filtered ? "-filtres" : "";
  const ext = opts.kind === "xlsx" ? "xlsx" : "csv";
  const title = opts.eventTitle != null ? String(opts.eventTitle).trim() : "";
  if (title) {
    const slug = slugifyFilenamePart(title);
    return `avote-contacts-${slug}-${stamp}${filtered}.${ext}`;
  }
  return `avote-contacts-${stamp}${filtered}.${ext}`;
}

/**
 * True si la query porte un filtre organisateur (hors scope/export flags).
 * @param {ReturnType<typeof import("./organizerLeadsQuery").parseLeadsListQuery>} parsed
 */
function leadsQueryHasFilters(parsed) {
  if (!parsed) return false;
  if (parsed.sourceFilter) return true;
  if (parsed.consentFilter) return true;
  if (parsed.qRaw) return true;
  if (parsed.questionId) return true;
  if (parsed.eventIdFilter) return true;
  if (parsed.fromDate) return true;
  if (parsed.toDate) return true;
  return false;
}

/**
 * Téléphone forcé en texte (préserve zéros ; sanitize formules).
 * @param {unknown} phone
 * @returns {string}
 */
function phoneAsExportText(phone) {
  const s = String(phone ?? "").trim();
  if (!s) return "";
  const trimmed = s.replace(/^\uFEFF/, "");
  if (/^[=+\-@]/.test(trimmed) || trimmed.startsWith("\t")) {
    return `'${trimmed}`;
  }
  return s;
}

/**
 * Sanitize générique hors téléphone (évite coercition numérique des tél).
 * @param {unknown} value
 */
function sanitizeContactsCell(value) {
  if (value == null) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return 0;
    return value;
  }
  if (typeof value === "boolean") return value;
  if (value instanceof Date) return value;
  const s = String(value);
  if (s === "") return "";
  const trimmed = s.replace(/^\uFEFF/, "");
  if (/^[=+\-@]/.test(trimmed) || trimmed.startsWith("\t")) {
    return `'${trimmed}`;
  }
  return s;
}

module.exports = {
  PRIMARY_SLOTS,
  BASE_HEADERS,
  contactSourceLabel,
  consentLabelFromLead,
  complementaryColumnPrefix,
  complementaryFieldMap,
  collectComplementaryColumns,
  buildContactsExportHeaders,
  buildContactsExportRowValues,
  parisDateStamp,
  buildContactsExportFilename,
  leadsQueryHasFilters,
  phoneAsExportText,
  sanitizeContactsCell,
  sanitizeExportCell,
  escapeCsvField,
  joinCsvRow,
  parseCsvRow,
  formatExportDateTimeFr,
  EXPORT_DISPLAY_TZ,
  AVOTE_PURPLE,
  AVOTE_PURPLE_DARK,
  AVOTE_HEADER_FG,
  AVOTE_ZEBRA,
};
