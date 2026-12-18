/**
 * Libellés français des statuts Échanges / modération.
 * Les valeurs techniques restent celles du backend.
 */

const COMMENT_STATUS_LABELS = {
  PUBLISHED: "Publié",
  HIDDEN: "Masqué",
  PENDING: "En attente",
  REJECTED: "Refusé",
  DELETED: "Supprimé",
};

const REPORT_STATUS_LABELS = {
  OPEN: "Ouvert",
  REVIEWED: "Traité",
  DISMISSED: "Ignoré",
};

const APPEAL_STATUS_LABELS = {
  OPEN: "Ouvert",
  UNDER_REVIEW: "En examen",
  UPHELD: "Confirmé",
  OVERTURNED: "Infirmé",
  CLOSED: "Clôturé",
};

const ILLICIT_STATUS_LABELS = {
  RECEIVED: "Reçu",
  UNDER_REVIEW: "En examen",
  DECIDED: "Décidé",
  CLOSED: "Clôturé",
};

const CONTEXT_LABELS = {
  EVENT: "Discussion générale",
  ARTICLE: "Article",
  PHOTO: "Moment",
};

/** @param {unknown} status */
export function commentStatusLabel(status) {
  const key = String(status || "");
  return COMMENT_STATUS_LABELS[key] || key || "—";
}

/** @param {unknown} status */
export function reportStatusLabel(status) {
  const key = String(status || "");
  return REPORT_STATUS_LABELS[key] || key || "—";
}

/** @param {unknown} status */
export function appealStatusLabel(status) {
  const key = String(status || "");
  return APPEAL_STATUS_LABELS[key] || key || "—";
}

/** @param {unknown} status */
export function illicitStatusLabel(status) {
  const key = String(status || "");
  return ILLICIT_STATUS_LABELS[key] || key || "—";
}

/** @param {unknown} context */
export function commentContextLabel(context) {
  const key = String(context || "");
  return CONTEXT_LABELS[key] || key || "—";
}

/**
 * Nom affichable côté gestion, sans donnée privée.
 * @param {any} comment
 */
export function moderationAuthorLabel(comment) {
  const official =
    comment?.isOfficial === true || comment?.authorKind === "ORGANIZER";
  if (official) {
    const name =
      typeof comment?.author?.displayName === "string"
        ? comment.author.displayName.trim()
        : "";
    if (name) return name;
    if (comment?.author?.profileUnavailable) {
      return "Profil organisateur indisponible";
    }
    return "Organisateur";
  }
  const publicName =
    typeof comment?.author?.publicDisplayName === "string"
      ? comment.author.publicDisplayName.trim()
      : "";
  return publicName || "Participant";
}

/**
 * @param {any} comment
 * @returns {string | null}
 */
export function moderationAuthorInitials(comment) {
  if (comment?.isOfficial === true || comment?.authorKind === "ORGANIZER") {
    return null;
  }
  const initials =
    typeof comment?.author?.publicAvatarInitials === "string"
      ? comment.author.publicAvatarInitials.trim()
      : "";
  return initials || null;
}
