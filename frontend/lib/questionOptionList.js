/**
 * GQ.2.2 / GQ.2.3 — ajout en masse, réorganisation et comptage des réponses.
 * Les index quiz / déclencheur suivent la réponse logique, pas l’ancien rang.
 * Aucune troncature silencieuse. Les lignes vides du brouillon ne consomment
 * pas la capacité d’ajout. Un champ vide déjà présent peut être renseigné
 * sans créer un nouveau champ ; l’accumulation de champs vides reste bornée.
 */

import { moveItem } from "./createEventForm.js";
import { POLL_OPTIONS_MAX } from "./pollOptionsForm.js";
import { optionDraftRows } from "./questionEditor.js";

/**
 * Conserve les identifiants locaux des lignes tant que leur nombre ne change pas.
 * Le contenu d’une réponse ne participe pas à l’identité de la ligne.
 *
 * @param {unknown} keys
 * @param {unknown} length
 * @param {() => string} createKey
 * @returns {string[]}
 */
export function retainOptionRowKeys(keys, length, createKey) {
  const current = Array.isArray(keys) ? keys : [];
  const size = Math.max(0, Math.floor(Number(length) || 0));
  if (
    current.length === size &&
    current.every((key) => typeof key === "string")
  ) {
    return /** @type {string[]} */ (current);
  }
  const next = current.slice(0, size).map((key) => String(key));
  while (next.length < size) next.push(createKey());
  return next;
}

/**
 * @param {unknown} maxOptions
 * @returns {number}
 */
export function resolveOptionCapacity(maxOptions) {
  const n = Math.floor(Number(maxOptions));
  if (!Number.isFinite(n) || n < 1) return POLL_OPTIONS_MAX;
  return Math.max(POLL_OPTIONS_MAX, n);
}

/**
 * @param {unknown} rows
 * @returns {number}
 */
export function countFilledOptionRows(rows) {
  return optionDraftRows(rows).filter((row) => row.trim()).length;
}

/**
 * @param {unknown} rows
 * @returns {number}
 */
export function countEmptyOptionRows(rows) {
  return optionDraftRows(rows).filter((row) => !row.trim()).length;
}

/**
 * Comptage commun : réponses renseignées, places disponibles, capacité restante.
 * @param {unknown} rows
 * @param {unknown} maxOptions
 */
export function getOptionSlotUsage(rows, maxOptions) {
  const filled = countFilledOptionRows(rows);
  const empty = countEmptyOptionRows(rows);
  const capacity = resolveOptionCapacity(maxOptions);
  const remaining = Math.max(0, capacity - filled);
  return {
    filled,
    empty,
    maxOptions: capacity,
    remaining,
    canAdd: remaining > 0 && empty < remaining,
  };
}

/**
 * @param {unknown} rows
 * @param {unknown} maxOptions
 * @returns {number}
 */
export function remainingOptionSlots(rows, maxOptions) {
  return getOptionSlotUsage(rows, maxOptions).remaining;
}

/**
 * @param {unknown} rows
 * @param {unknown} maxOptions
 * @returns {number}
 */
export function remainingBulkOptionSlots(rows, maxOptions) {
  return remainingOptionSlots(rows, maxOptions);
}

/**
 * Ajout individuel d’un champ : autorisé seulement s’il reste de la capacité
 * et si un champ vide n’occupe pas déjà une place encore disponible.
 * @param {unknown} rows
 * @param {unknown} maxOptions
 * @returns {boolean}
 */
export function canAddIndividualOption(rows, maxOptions) {
  return getOptionSlotUsage(rows, maxOptions).canAdd;
}

/**
 * Recalcule un index après déplacement de `from` vers `to`.
 * @param {unknown} order
 * @param {number} from
 * @param {number} to
 * @returns {number}
 */
export function remapIndexAfterMove(order, from, to) {
  const n = Math.floor(Number(order));
  const idx = Number.isFinite(n) ? n : 0;
  if (from === to) return idx;
  if (idx === from) return to;
  if (from < to) {
    if (idx > from && idx <= to) return idx - 1;
    return idx;
  }
  if (idx >= to && idx < from) return idx + 1;
  return idx;
}

/**
 * Recalcule un index après suppression d’une ligne.
 * Aligné sur le comportement actuel : si la ligne pointée disparaît, retour à 0.
 * @param {unknown} order
 * @param {number} removedIndex
 * @param {number} nextLength
 * @returns {number}
 */
export function remapIndexAfterRemove(order, removedIndex, nextLength) {
  const n = Math.floor(Number(order));
  const idx = Number.isFinite(n) ? n : 0;
  const len = Math.max(0, Math.floor(Number(nextLength) || 0));
  if (idx === removedIndex) return 0;
  if (idx > removedIndex) return Math.max(0, idx - 1);
  return Math.min(idx, Math.max(0, len - 1));
}

/**
 * Recalcule une liste d’index (plusieurs bonnes réponses) après déplacement.
 * @param {unknown} orders
 * @param {number} from
 * @param {number} to
 * @returns {number[]}
 */
export function remapIndexListAfterMove(orders, from, to) {
  const list = Array.isArray(orders) ? orders : [];
  return [
    ...new Set(
      list
        .map((order) => remapIndexAfterMove(order, from, to))
        .filter((order) => Number.isFinite(order) && order >= 0),
    ),
  ].sort((a, b) => a - b);
}

/**
 * Recalcule une liste d’index après suppression d’une ligne.
 * La ligne retirée sort de la sélection ; les suivantes reculent d’un cran.
 * @param {unknown} orders
 * @param {number} removedIndex
 * @returns {number[]}
 */
export function remapIndexListAfterRemove(orders, removedIndex) {
  const list = Array.isArray(orders) ? orders : [];
  return [
    ...new Set(
      list
        .map((order) => Math.floor(Number(order)))
        .filter((order) => Number.isFinite(order) && order >= 0 && order !== removedIndex)
        .map((order) => (order > removedIndex ? order - 1 : order)),
    ),
  ].sort((a, b) => a - b);
}

/**
 * Recalcule une liste d’index après compactage des lignes vides.
 * @param {unknown} rows
 * @param {unknown} orders
 * @returns {number[]}
 */
export function remapIndexListAfterCompact(rows, orders) {
  const list = optionDraftRows(rows);
  /** @type {number[]} */
  const map = [];
  let kept = 0;
  for (let i = 0; i < list.length; i += 1) {
    if (!list[i].trim()) {
      map[i] = -1;
      continue;
    }
    map[i] = kept;
    kept += 1;
  }
  const source = Array.isArray(orders) ? orders : [];
  return [
    ...new Set(
      source
        .map((order) => {
          const idx = Math.floor(Number(order));
          if (!Number.isFinite(idx) || idx < 0 || idx >= map.length) return -1;
          return map[idx];
        })
        .filter((order) => order >= 0),
    ),
  ].sort((a, b) => a - b);
}

/**
 * Retire les lignes vides du brouillon et rattache les index aux réponses restantes.
 * @param {unknown} rows
 * @param {unknown} quizCorrectOrder
 * @param {unknown} leadTriggerOrder
 */
export function compactEmptyOptionRows(rows, quizCorrectOrder, leadTriggerOrder) {
  const list = optionDraftRows(rows);
  /** @type {string[]} */
  const kept = [];
  /** @type {number[]} */
  const map = [];
  for (let i = 0; i < list.length; i += 1) {
    if (!list[i].trim()) {
      map[i] = -1;
      continue;
    }
    map[i] = kept.length;
    kept.push(list[i]);
  }

  /**
   * @param {unknown} order
   */
  function remap(order) {
    const idx = Math.floor(Number(order));
    if (!Number.isFinite(idx) || idx < 0 || idx >= map.length) return 0;
    if (map[idx] < 0) return 0;
    return map[idx];
  }

  return {
    options: kept,
    quizCorrectOrder: remap(quizCorrectOrder),
    leadTriggerOrder: remap(leadTriggerOrder),
    removedEmpty: list.length - kept.length,
  };
}

/**
 * @param {unknown} text
 */
export function parseBulkOptionLines(text) {
  const lines = String(text ?? "").split(/\r?\n/);
  /** @type {string[]} */
  const unique = [];
  const seen = new Set();
  let emptyIgnored = 0;
  let duplicateInPaste = 0;
  for (const line of lines) {
    const label = line.trim();
    if (!label) {
      emptyIgnored += 1;
      continue;
    }
    if (seen.has(label)) {
      duplicateInPaste += 1;
      continue;
    }
    seen.add(label);
    unique.push(label);
  }
  return {
    unique,
    emptyIgnored,
    duplicateInPaste,
    lineCount: lines.length,
  };
}

/**
 * @param {{
 *   text?: unknown;
 *   options?: unknown;
 *   maxOptions?: unknown;
 * }} [input]
 */
export function analyzeBulkOptionImport(input = {}) {
  const parsed = parseBulkOptionLines(input.text);
  const existing = new Set();
  for (const row of optionDraftRows(input.options)) {
    const label = row.trim();
    if (label) existing.add(label);
  }
  /** @type {string[]} */
  const toAdd = [];
  let duplicateExisting = 0;
  for (const label of parsed.unique) {
    if (existing.has(label)) {
      duplicateExisting += 1;
      continue;
    }
    toAdd.push(label);
  }
  const slots = getOptionSlotUsage(input.options, input.maxOptions);
  const maxOptions = slots.maxOptions;
  const filled = slots.filled;
  const remaining = slots.remaining;
  const overflow = toAdd.length > remaining;
  const ignored = parsed.emptyIgnored + parsed.duplicateInPaste + duplicateExisting;
  const hasContent = Boolean(String(input.text ?? "").trim());
  /** @type {string[]} */
  const messages = [];
  if (hasContent && parsed.emptyIgnored > 0) {
    messages.push(
      parsed.emptyIgnored === 1
        ? "1 ligne vide ignorée."
        : `${parsed.emptyIgnored} lignes vides ignorées.`,
    );
  }
  const duplicates = parsed.duplicateInPaste + duplicateExisting;
  if (duplicates > 0) {
    messages.push(
      duplicates === 1 ? "1 doublon ignoré." : `${duplicates} doublons ignorés.`,
    );
  }
  if (overflow) {
    messages.push(
      maxOptions > POLL_OPTIONS_MAX
        ? `Impossible d’ajouter ${toAdd.length} réponse${toAdd.length > 1 ? "s" : ""} : il reste ${remaining} place${remaining > 1 ? "s" : ""}. Cette question historique compte déjà ${maxOptions} réponses.`
        : `Impossible d’ajouter ${toAdd.length} réponse${toAdd.length > 1 ? "s" : ""} : il reste ${remaining} place${remaining > 1 ? "s" : ""} sur ${maxOptions}.`,
    );
  } else if (toAdd.length === 0 && String(input.text ?? "").trim()) {
    messages.push("Aucune réponse valide à ajouter.");
  }
  return {
    toAdd,
    validCount: toAdd.length,
    remaining,
    maxOptions,
    filled,
    emptyIgnored: parsed.emptyIgnored,
    duplicateInPaste: parsed.duplicateInPaste,
    duplicateExisting,
    ignored,
    overflow,
    canApply: toAdd.length > 0 && !overflow,
    messages,
  };
}

/**
 * @param {{
 *   options?: unknown;
 *   quizCorrectOrder?: unknown;
 *   leadTriggerOrder?: unknown;
 *   text?: unknown;
 *   maxOptions?: unknown;
 * }} [draft]
 */
export function applyBulkOptionImport(draft = {}) {
  const analysis = analyzeBulkOptionImport(draft);
  if (!analysis.canApply) {
    return {
      ok: false,
      error: analysis.messages[analysis.messages.length - 1] || "Aucune réponse valide à ajouter.",
      analysis,
      options: optionDraftRows(draft.options),
      quizCorrectOrder: Math.max(0, Math.floor(Number(draft.quizCorrectOrder) || 0)),
      leadTriggerOrder: Math.max(0, Math.floor(Number(draft.leadTriggerOrder) || 0)),
    };
  }
  const compacted = compactEmptyOptionRows(
    draft.options,
    draft.quizCorrectOrder,
    draft.leadTriggerOrder,
  );
  return {
    ok: true,
    error: null,
    analysis,
    options: [...compacted.options, ...analysis.toAdd],
    quizCorrectOrder: compacted.quizCorrectOrder,
    leadTriggerOrder: compacted.leadTriggerOrder,
  };
}

/**
 * @param {{
 *   options?: unknown;
 *   quizCorrectOrder?: unknown;
 *   leadTriggerOrder?: unknown;
 * }} draft
 * @param {number} from
 * @param {number} to
 */
export function moveQuestionOption(draft, from, to) {
  const options = optionDraftRows(draft?.options);
  const len = options.length;
  if (
    from < 0 ||
    to < 0 ||
    from >= len ||
    to >= len ||
    from === to
  ) {
    return {
      moved: false,
      options,
      quizCorrectOrder: Math.max(0, Math.floor(Number(draft?.quizCorrectOrder) || 0)),
      leadTriggerOrder: Math.max(0, Math.floor(Number(draft?.leadTriggerOrder) || 0)),
    };
  }
  return {
    moved: true,
    options: moveItem(options, from, to),
    quizCorrectOrder: remapIndexAfterMove(draft?.quizCorrectOrder, from, to),
    leadTriggerOrder: remapIndexAfterMove(draft?.leadTriggerOrder, from, to),
  };
}

/**
 * @param {number} count
 * @returns {string}
 */
export function bulkAddButtonLabel(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n <= 0) return "Ajouter les réponses";
  if (n === 1) return "Ajouter la réponse";
  return `Ajouter les ${n} réponses`;
}
