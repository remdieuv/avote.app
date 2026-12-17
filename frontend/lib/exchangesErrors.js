/**
 * EE.3 — messages participant (codes API EE.1, jamais les codes bruts).
 */

/** @type {Record<string, string>} */
const CODE_MESSAGES = {
  AUTH_REQUIRED: "Connectez-vous pour continuer.",
  EMAIL_NOT_VERIFIED:
    "Vérifiez votre adresse e-mail pour pouvoir participer aux échanges.",
  PUBLIC_IDENTITY_REQUIRED: "Choisissez votre nom public pour publier.",
  PUBLIC_IDENTITY_INVALID: "Ce nom public n’est pas valide.",
  CONTRIBUTION_RULES_REQUIRED:
    "Acceptez les règles de contribution pour publier.",
  CONTRIBUTIONS_SUSPENDED:
    "Vos contributions sont temporairement suspendues. Les autres usages d’AVOTE restent disponibles.",
  EVENT_COMMENT_BLOCKED:
    "Vous ne pouvez pas commenter sur cet événement pour le moment.",
  EXCHANGES_RUNTIME_DISABLED: "Les échanges ne sont pas disponibles.",
  EXCHANGES_OFF: "Les échanges ne sont pas activés sur cet événement.",
  EXCHANGES_CLOSED: "Les échanges sont fermés.",
  EXCHANGES_NOT_OPEN: "La discussion n’est pas ouverte à la contribution.",
  COMMENTS_CLOSED: "La discussion est fermée sur cette publication.",
  ARTICLE_NOT_FOUND: "Cet article n’est plus accessible.",
  ARTICLE_NOT_PUBLIC: "Cet article n’est plus accessible.",
  PHOTO_NOT_FOUND: "Ce Moment n’est plus accessible.",
  PARENT_NOT_FOUND: "Le commentaire parent n’est plus accessible.",
  PARENT_NOT_REPLYABLE: "Impossible de répondre à ce commentaire.",
  NESTING_FORBIDDEN: "Un seul niveau de réponse est autorisé.",
  BODY_REQUIRED: "Écrivez un commentaire avant de publier.",
  BODY_EMPTY: "Le commentaire ne peut pas être vide.",
  BODY_TOO_LONG: "Le commentaire ne peut pas dépasser 500 caractères.",
  BODY_HTML_FORBIDDEN: "Le HTML n’est pas autorisé.",
  BODY_CONTROL_CHARS: "Caractères non autorisés dans le commentaire.",
  BODY_INVALID: "Contenu invalide.",
  COMMENT_RATE_LIMIT_BURST:
    "Patientez quelques secondes avant de publier à nouveau.",
  COMMENT_RATE_LIMIT_HOUR:
    "Vous avez atteint la limite de contributions pour cette heure.",
  COMMENT_DUPLICATE: "Ce commentaire vient déjà d’être publié.",
  EDIT_RATE_LIMIT: "Patientez quelques secondes avant de modifier à nouveau.",
  NOT_AUTHOR: "Action non autorisée.",
  NOT_EDITABLE: "Ce commentaire ne peut plus être modifié.",
  NOT_FOUND: "Élément introuvable.",
  ALREADY_REPORTED: "Vous avez déjà signalé ce commentaire.",
  REASON_REQUIRED: "Indiquez un motif de signalement.",
  REASON_TOO_LONG: "Le motif de signalement est trop long.",
  REASON_INVALID: "Motif de signalement invalide.",
  INVITE_REQUIRED: "Une invitation est requise pour accéder à cet événement.",
  EMAIL_VERIFY_COOLDOWN: "Patientez avant de renvoyer l’e-mail de vérification.",
  EMAIL_VERIFY_HOUR_LIMIT:
    "Trop de demandes de vérification. Réessayez dans une heure.",
  PUBLIC_DISPLAY_NAME_COOLDOWN:
    "Vous pourrez modifier votre nom public ultérieurement.",
  REJECTED: "Requête invalide.",
  VERSION_UNKNOWN: "Version des règles inconnue.",
  VERSION_REQUIRED: "Version des règles requise.",
};

/**
 * @param {{ code?: unknown; error?: unknown; retryAfterSec?: unknown } | null | undefined} body
 * @param {string} [fallback]
 */
export function exchangesErrorMessage(body, fallback = "Une erreur est survenue.") {
  const code = typeof body?.code === "string" ? body.code : "";
  if (code && CODE_MESSAGES[code]) {
    if (
      (code === "COMMENT_RATE_LIMIT_BURST" || code === "EMAIL_VERIFY_COOLDOWN") &&
      typeof body?.retryAfterSec === "number" &&
      body.retryAfterSec > 0
    ) {
      return `Patientez ${body.retryAfterSec} s avant de réessayer.`;
    }
    return CODE_MESSAGES[code];
  }
  if (typeof body?.error === "string" && body.error.trim()) {
    return body.error.trim();
  }
  return fallback;
}
