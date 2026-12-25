/**
 * Contenu Hero landing — pastilles éditoriales HOME.11.2
 * et texte descriptif définitif.
 */

/** @typedef {{ id: string; label: string; icon: "poll" | "quiz" | "wordcloud" | "contest" | "consult" | "lead" }} HeroFeatureCategory */

/**
 * Pastilles du Hero, dans l’ordre validé.
 *
 * @type {readonly HeroFeatureCategory[]}
 */
export const HERO_FEATURE_CATEGORIES = Object.freeze([
  { id: "poll", label: "Votes & sondages", icon: "poll" },
  { id: "quiz", label: "Quiz & challenges", icon: "quiz" },
  { id: "wordcloud", label: "Nuages de mots", icon: "wordcloud" },
  { id: "contest", label: "Concours", icon: "contest" },
  { id: "consult", label: "Consultations", icon: "consult" },
  { id: "lead", label: "Collecte de contacts", icon: "lead" },
]);

export const HERO_EYEBROW = "Plateforme événementielle interactive";

export const HERO_TITLE =
  "Faites participer votre public. Faites vivre votre événement.";

export const HERO_TITLE_LINE_1 = "Faites participer votre public.";
export const HERO_TITLE_LINE_2 = "Faites vivre votre événement.";

export const HERO_SUPPORT_TEXT =
  "Créez des événements interactifs, en direct ou à votre rythme, pour toutes vos occasions : professionnelles, associatives ou privées.";

export const HERO_ILLUSTRATION_SRC = "/marketing/home-hero-premium.webp";
export const HERO_ILLUSTRATION_WIDTH = 1448;
export const HERO_ILLUSTRATION_HEIGHT = 1086;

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
