/**
 * L4 — CRM Mes leads : CSV colonnes/champ + détail réponses (D6 / D9 / O4).
 * Libs pures, sans React.
 */

import { canEditFormDefinitionField } from "./formTemplates.js";
import {
  answersToCsvColumns,
  resolveAnswersForDisplay,
} from "./formValidation.js";
import {
  marketingConsentStatus,
  marketingConsentStatusLabel,
} from "./rgpdConsent.js";

/**
 * @param {unknown} type
 * @returns {"contest"|"lead"}
 */
export function leadSourceFromPollType(type) {
  return String(type || "").toUpperCase() === "CONTEST_ENTRY"
    ? "contest"
    : "lead";
}

/**
 * Prefixe colonne CSV multi-questions (O4).
 * @param {{ pollOrder?: number|null; pollQuestion?: string|null }} row
 */
export function csvColumnPrefixForLead(row) {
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
 * Union ordonnée des clés de colonnes champs pour un export.
 * @param {Array<{
 *   formDefinition?: unknown;
 *   answers?: unknown;
 *   pollOrder?: number|null;
 *   pollQuestion?: string|null;
 *   pollId?: string|null;
 * }>} rows
 * @param {{ multiPoll?: boolean }} [opts]
 * @returns {string[]}
 */
export function collectLeadCsvFieldColumns(rows, opts = {}) {
  const pollIds = new Set(
    (rows || []).map((r) => r.pollId).filter((id) => id != null && id !== ""),
  );
  const multiPoll =
    opts.multiPoll != null ? Boolean(opts.multiPoll) : pollIds.size > 1;
  /** @type {string[]} */
  const ordered = [];
  const seen = new Set();
  for (const row of rows || []) {
    const prefix = multiPoll ? csvColumnPrefixForLead(row) : "";
    const cols = answersToCsvColumns(row.formDefinition, row.answers, {
      columnPrefix: prefix,
    });
    for (const key of Object.keys(cols)) {
      if (seen.has(key)) continue;
      seen.add(key);
      ordered.push(key);
    }
  }
  return ordered;
}

/**
 * Construit un CSV leads (D6) : métadonnées + 1 colonne par champ (labels).
 * @param {Array<Record<string, unknown>>} rows
 * @param {{
 *   includeEventTitle?: boolean;
 *   separator?: string;
 *   bom?: boolean;
 * }} [opts]
 * @returns {string}
 */
export function buildLeadsCsv(rows, opts = {}) {
  const sep = opts.separator || ";";
  const includeEvent = opts.includeEventTitle !== false;
  const list = Array.isArray(rows) ? rows : [];
  const fieldCols = collectLeadCsvFieldColumns(list);
  const pollIds = new Set(
    list.map((r) => r.pollId).filter((id) => id != null && id !== ""),
  );
  const multiPoll = pollIds.size > 1;

  /** @type {string[]} */
  const header = ["Date", "Événement", "Source", "Question"];
  if (!includeEvent) {
    // Harmonisé Lot 2 : colonne Événement toujours présente (peut être vide).
  }
  header.push("Prénom", "Nom", "Téléphone", "E-mail", "Consentement", ...fieldCols);

  const escape = (v) => {
    const s = String(v ?? "");
    if (/^[=+\-@]/.test(s) || s.startsWith("\t")) {
      const quoted = `'${s}`;
      if (quoted.includes(sep) || quoted.includes('"') || quoted.includes("\n")) {
        return `"${quoted.replace(/"/g, '""')}"`;
      }
      return quoted;
    }
    if (s.includes(sep) || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [header.join(sep)];
  for (const r of list) {
    const prefix = multiPoll ? csvColumnPrefixForLead(r) : "";
    const fieldMap = answersToCsvColumns(r.formDefinition, r.answers, {
      columnPrefix: prefix,
    });
    const source =
      leadSourceFromPollType(r.pollType) === "contest" ? "Concours" : "Formulaire";
    const dateStr =
      r.createdAt != null
        ? new Date(/** @type {string|number|Date} */ (r.createdAt)).toLocaleString(
            "fr-FR",
            { timeZone: "Europe/Paris" },
          )
        : "";
    const consent = marketingConsentStatusLabel(
      typeof r.marketingConsentStatus === "string"
        ? r.marketingConsentStatus
        : marketingConsentStatus(r.consents),
    );
    /** @type {unknown[]} */
    const cells = [
      dateStr,
      r.eventTitle || "",
      source,
      r.pollQuestion ||
        (typeof r.pollOrder === "number"
          ? `Question ${r.pollOrder + 1}`
          : ""),
      r.firstName || "",
      r.lastName || "",
      r.phone || "",
      r.email || "",
      consent,
      ...fieldCols.map((k) => fieldMap[k] ?? ""),
    ];
    lines.push(cells.map(escape).join(sep));
  }

  const body = lines.join("\n");
  return opts.bom === false ? body : `\ufeff${body}`;
}

const PRIMARY_SLOTS = Object.freeze({
  firstName: "Prénom",
  lastName: "Nom",
  phone: "Téléphone",
  email: "E-mail",
});

/**
 * @param {unknown} v
 * @returns {string}
 */
function nonEmptyString(v) {
  if (v == null) return "";
  return String(v).trim();
}

/**
 * Coordonnées principales depuis colonnes LeadCapture (pas answers JSON).
 * @param {Record<string, unknown> | null | undefined} lead
 */
export function leadPrimaryDetailRows(lead) {
  /** @type {{ label: string; value: string; fieldId?: string; kind: "primary" }[]} */
  const rows = [];
  for (const [key, label] of Object.entries(PRIMARY_SLOTS)) {
    const value = nonEmptyString(lead?.[key]);
    if (!value) continue;
    rows.push({ label, value, fieldId: `leadcapture_${key}`, kind: "primary" });
  }
  return rows;
}

/**
 * @param {unknown} def
 * @param {string} fieldId
 * @returns {string | null}
 */
function slotForFieldId(def, fieldId) {
  if (!def || typeof def !== "object") return null;
  const fields = /** @type {{ fields?: { id?: string; slot?: string|null }[] }} */ (def)
    .fields;
  if (!Array.isArray(fields)) return null;
  const f = fields.find((x) => x && x.id === fieldId);
  const slot = f?.slot != null ? String(f.slot) : "";
  return slot && PRIMARY_SLOTS[slot] ? slot : null;
}

/**
 * Lot 1 bis — sections fiche : principales LeadCapture + complémentaires answers.
 * Cause bug HabitantFictif82 : answersDisplay renvoyait des lignes vides (schéma
 * présent, answers JSON vide/`{}`) et masquait le fallback colonnes LeadCapture.
 *
 * @param {{
 *   answersDisplay?: { label?: string; value?: string; fieldId?: string }[] | null;
 *   formDefinition?: unknown;
 *   answers?: unknown;
 *   firstName?: unknown;
 *   lastName?: unknown;
 *   phone?: unknown;
 *   email?: unknown;
 * }} lead
 */
export function leadDetailSections(lead) {
  const primary = leadPrimaryDetailRows(lead);
  const primaryValues = new Set(primary.map((r) => `${r.label}::${r.value}`));
  const primarySlotsCovered = new Set(
    Object.keys(PRIMARY_SLOTS).filter((k) => nonEmptyString(lead?.[k])),
  );

  /** @type {{ fieldId?: string; label: string; value: string }[]} */
  let rawComplement = [];
  if (Array.isArray(lead?.answersDisplay) && lead.answersDisplay.length > 0) {
    rawComplement = lead.answersDisplay.map((row) => ({
      fieldId: row.fieldId,
      label: String(row.label || row.fieldId || "Champ"),
      value: String(row.value ?? ""),
    }));
  } else {
    const resolved = resolveAnswersForDisplay(lead?.formDefinition, lead?.answers);
    rawComplement = resolved.map((row) => ({
      fieldId: row.fieldId,
      label: row.label,
      value: row.value,
    }));
  }

  /** @type {{ label: string; value: string; fieldId?: string; kind: "complementary" }[]} */
  const complementary = [];
  for (const row of rawComplement) {
    const value = nonEmptyString(row.value);
    if (!value) continue;
    const slot = slotForFieldId(lead?.formDefinition, String(row.fieldId || ""));
    if (slot && primarySlotsCovered.has(slot)) continue;
    const label = String(row.label || "Champ");
    if (primaryValues.has(`${label}::${value}`)) continue;
    complementary.push({
      fieldId: row.fieldId,
      label,
      value,
      kind: "complementary",
    });
  }

  return { primary, complementary };
}

/**
 * Lignes détail — primary puis complémentaires, sans vides.
 * @param {Parameters<typeof leadDetailSections>[0]} lead
 */
export function leadDetailRows(lead) {
  const { primary, complementary } = leadDetailSections(lead);
  return [...primary, ...complementary];
}

/**
 * Soft lock helper builder (D4) — délègue à canEditFormDefinitionField.
 * @param {Parameters<typeof canEditFormDefinitionField>[0]} input
 */
export function assertFormFieldEditAllowed(input) {
  return canEditFormDefinitionField(input);
}

export { resolveAnswersForDisplay, answersToCsvColumns, canEditFormDefinitionField };
