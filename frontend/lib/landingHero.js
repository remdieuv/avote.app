/**
 * Contenu Hero landing HOME.5 — plateforme d’événements participatifs.
 * Features affichées plus bas : uniquement celles réellement disponibles.
 */

/** @typedef {{ id: string; label: string; icon: "poll" | "quiz" | "contest" | "lead" }} HeroFeatureCategory */

/**
 * Features opérationnelles en création d’événement / live.
 * Conservé pour compatibilité des tests et du catalogue métier.
 *
 * @type {readonly HeroFeatureCategory[]}
 */
export const HERO_FEATURE_CATEGORIES = Object.freeze([
  { id: "poll", label: "Sondages", icon: "poll" },
  { id: "quiz", label: "Quiz", icon: "quiz" },
  { id: "contest", label: "Concours", icon: "contest" },
  { id: "lead", label: "Collecte de contacts", icon: "lead" },
]);

export const HERO_EYEBROW = "Plateforme d’événements participatifs";

export const HERO_TITLE = "Chaque voix compte.";

export const HERO_TITLE_LINE_1 = "Chaque voix compte.";
export const HERO_TITLE_LINE_2 = "Participez. Organisez. Rassemblez.";

export const HERO_SIGNATURE = "Participez. Organisez. Rassemblez.";

export const HERO_SUPPORT_TEXT =
  "Votes, sondages, quiz, concours et consultations : découvrez une nouvelle façon de vivre vos événements, en direct ou à votre rythme.";

export const HERO_REASSURANCE =
  "Sans application à télécharger. Accessible depuis votre navigateur.";

export const HERO_CTA_DISCOVER = "Découvrir les événements";
export const HERO_CTA_CREATE = "Créer un événement";

/**
 * Texte support dérivé des catégories affichées + promesse QR (fallback / tests).
 * @param {readonly HeroFeatureCategory[]} [categories]
 */
export function buildHeroSupportText(
  categories = HERO_FEATURE_CATEGORIES,
) {
  const labels = categories.map((c) => c.label.toLowerCase());
  if (labels.length === 0) {
    return "Un QR code suffit pour lancer l’interaction en direct.";
  }
  const head =
    labels.length === 1
      ? capitalize(labels[0])
      : `${capitalize(labels.slice(0, -1).join(", "))}, ${labels[labels.length - 1]}…`;
  return `${head} Un QR code suffit pour lancer l’interaction en direct.`;
}

/** @param {string} s */
function capitalize(s) {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
