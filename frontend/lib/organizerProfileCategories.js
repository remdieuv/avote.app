/**
 * Lot 2 — catégories d’organisation (alignées sur l’enum Prisma).
 */

/** @typedef {{ key: string; label: string }} OrgCategoryOption */

/** @type {readonly OrgCategoryOption[]} */
export const ORGANIZATION_CATEGORY_OPTIONS = Object.freeze([
  { key: "COMPANY", label: "Entreprise" },
  { key: "ASSOCIATION", label: "Association" },
  { key: "LOCAL_AUTHORITY", label: "Collectivité territoriale" },
  { key: "PUBLIC_INSTITUTION", label: "Institution publique" },
  { key: "POLITICAL_ORGANIZATION", label: "Organisation politique" },
  { key: "MEDIA", label: "Média" },
  { key: "CONTENT_CREATOR", label: "Créateur de contenu" },
  { key: "OTHER", label: "Autre" },
]);

/**
 * @param {string | null | undefined} key
 * @returns {string | null}
 */
export function organizationCategoryLabel(key) {
  const k = String(key || "").trim().toUpperCase();
  if (!k) return null;
  const hit = ORGANIZATION_CATEGORY_OPTIONS.find((o) => o.key === k);
  return hit?.label || null;
}

/** Réseaux sociaux (même liste que mini-site À propos). */
export const PROFILE_SOCIAL_NETWORKS = Object.freeze([
  { key: "facebook", label: "Facebook" },
  { key: "instagram", label: "Instagram" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "x", label: "X" },
  { key: "youtube", label: "YouTube" },
  { key: "tiktok", label: "TikTok" },
  { key: "other", label: "Autre" },
]);
