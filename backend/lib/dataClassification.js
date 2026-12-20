/**
 * V1C.3.02 — classification administrative.
 * Indépendante du mode TEST / LIVE, de isLiveConsumed, de la visibilité et du cycle de vie.
 * Les profils organisateur héritent de la classification du compte propriétaire :
 * aucune colonne dédiée sur OrganizerProfile.
 * Les paiements et remboursements restent hors de ce périmètre.
 */

const { recordAdminJournal } = require("./adminJournal");

const DATA_CLASSIFICATIONS = ["REAL", "INTERNAL_TEST", "DEMO", "UNCLASSIFIED"];
const CLASSIFICATION_SET = new Set(DATA_CLASSIFICATIONS);
const BULK_LIMIT = 500;

const LABELS = {
  REAL: "Réel",
  INTERNAL_TEST: "Test interne",
  DEMO: "Démonstration",
  UNCLASSIFIED: "Non classé",
};

/**
 * @param {unknown} value
 * @returns {value is "REAL" | "INTERNAL_TEST" | "DEMO" | "UNCLASSIFIED"}
 */
function isDataClassification(value) {
  return typeof value === "string" && CLASSIFICATION_SET.has(value);
}

/**
 * @param {unknown} value
 */
function parseDataClassification(value) {
  if (!isDataClassification(value)) {
    return {
      ok: false,
      status: 400,
      error: "Classification invalide.",
      code: "CLASSIFICATION_INVALID",
    };
  }
  return { ok: true, classification: value };
}

/**
 * Filtre de liste admin. Absent ou ALL : toutes les classifications.
 * @param {unknown} value
 */
function parseClassificationFilter(value) {
  if (value == null || value === "" || value === "ALL") {
    return { ok: true, classification: null };
  }
  return parseDataClassification(value);
}

/**
 * @param {unknown} value
 * @returns {string[]}
 */
function parseClassificationIds(value) {
  if (!Array.isArray(value)) return [];
  const ids = [];
  const seen = new Set();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (!id || id.length > 80 || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

/**
 * Périmètre des futures statistiques.
 * Défaut : activité réelle. Ne s’applique pas aux paiements.
 * @param {unknown} scope
 */
function statisticalClassificationWhere(scope) {
  if (scope == null || scope === "" || scope === "REAL") {
    return { dataClassification: "REAL" };
  }
  if (scope === "ALL") return {};
  if (!isDataClassification(scope)) {
    return { dataClassification: "REAL" };
  }
  return { dataClassification: scope };
}

/**
 * Classification administrative d’un profil organisateur : celle du compte propriétaire.
 * @param {unknown} ownerClassification
 */
function organizerProfileClassification(ownerClassification) {
  return isDataClassification(ownerClassification) ? ownerClassification : "UNCLASSIFIED";
}

/**
 * Applique une classification aux identifiants explicitement fournis.
 * Chaque élément modifié est journalisé dans la même transaction.
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   kind: "user" | "event",
 *   ids: string[],
 *   classification: string,
 *   actorUserId: string,
 *   reason: string,
 * }} input
 */
async function applyDataClassification(prisma, input) {
  const kind = input.kind === "event" ? "event" : "user";
  const ids = parseClassificationIds(input.ids);
  if (ids.length === 0) {
    const err = new Error("Sélection vide.");
    err.status = 400;
    err.code = "SELECTION_REQUIRED";
    throw err;
  }
  if (ids.length > BULK_LIMIT) {
    const err = new Error(`Sélection limitée à ${BULK_LIMIT} éléments.`);
    err.status = 400;
    err.code = "SELECTION_TOO_LARGE";
    throw err;
  }
  const parsed = parseDataClassification(input.classification);
  if (!parsed.ok) {
    const err = new Error(parsed.error);
    err.status = parsed.status;
    err.code = parsed.code;
    throw err;
  }

  const targetType = kind === "event" ? "EVENT" : "USER";
  const action = kind === "event" ? "EVENT_CLASSIFICATION" : "USER_CLASSIFICATION";
  const batchRef = `cls_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

  return prisma.$transaction(async (tx) => {
    const model = kind === "event" ? tx.event : tx.user;
    const rows = await model.findMany({
      where: { id: { in: ids } },
      select: { id: true, dataClassification: true },
    });
    if (rows.length !== ids.length) {
      const err = new Error(kind === "event" ? "Événement introuvable." : "Utilisateur introuvable.");
      err.status = 404;
      err.code = "NOT_FOUND";
      throw err;
    }

    const byId = new Map(rows.map((row) => [row.id, row]));
    const changed = [];
    let unchanged = 0;

    for (const id of ids) {
      const row = byId.get(id);
      const previous = row.dataClassification;
      if (previous === parsed.classification) {
        unchanged += 1;
        continue;
      }
      const saved = await model.update({
        where: { id },
        data: { dataClassification: parsed.classification },
        select: { id: true, dataClassification: true },
      });
      await recordAdminJournal(tx, {
        actorUserId: input.actorUserId,
        action,
        targetType,
        targetId: id,
        previousValue: previous,
        newValue: saved.dataClassification,
        reason: input.reason,
        result: "SUCCESS",
        technicalRef: ids.length > 1 ? batchRef : null,
      });
      changed.push({
        id: saved.id,
        previous,
        classification: saved.dataClassification,
      });
    }

    return {
      classification: parsed.classification,
      requested: ids.length,
      updated: changed.length,
      unchanged,
      batchRef: ids.length > 1 ? batchRef : null,
      items: changed,
    };
  });
}

module.exports = {
  DATA_CLASSIFICATIONS,
  BULK_LIMIT,
  LABELS,
  isDataClassification,
  parseDataClassification,
  parseClassificationFilter,
  parseClassificationIds,
  statisticalClassificationWhere,
  organizerProfileClassification,
  applyDataClassification,
};
