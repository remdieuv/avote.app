/**
 * V1A Lot 1 — navigation espace personnel (/admin/account).
 * Uniquement sections opérationnelles existantes (pas d’aide/RGPD/modèles/factures PDF).
 */

/** @typedef {{ id: string; href: string; label: string; match?: "exact" | "prefix" }} AccountNavItem */

/** @type {readonly AccountNavItem[]} */
export const ACCOUNT_NAV_ITEMS = Object.freeze([
  {
    id: "overview",
    href: "/admin/account",
    label: "Vue d’ensemble",
    match: "exact",
  },
  {
    id: "info",
    href: "/admin/account/info",
    label: "Mes informations",
    match: "prefix",
  },
  {
    id: "profiles",
    href: "/admin/account/profiles",
    label: "Mes profils organisateurs",
    match: "prefix",
  },
  {
    id: "activations",
    href: "/admin/account/activations",
    label: "Mes activations",
    match: "prefix",
  },
  {
    id: "purchases",
    href: "/admin/account/purchases",
    label: "Achats et factures",
    match: "prefix",
  },
  {
    id: "security",
    href: "/admin/account/security",
    label: "Connexion et sécurité",
    match: "prefix",
  },
  {
    id: "following",
    href: "/admin/following",
    label: "Organisateurs suivis",
    match: "prefix",
  },
]);

/**
 * Entrées menu header « Mon compte » (libellés produit exacts).
 * Aide absente : aucune destination opérationnelle (/help n’existe pas).
 * @type {readonly { href: string; label: string }[]}
 */
export const ACCOUNT_HEADER_MENU_ITEMS = Object.freeze([
  { href: "/admin/account", label: "Mon espace personnel" },
  { href: "/admin/account/profiles", label: "Mes profils organisateurs" },
  { href: "/admin/account/activations", label: "Mes activations" },
  { href: "/admin/account/purchases", label: "Achats et factures" },
  { href: "/admin/account/security", label: "Connexion et sécurité" },
]);

/** CTA achat depuis le menu (section activations opérationnelle). */
export const ACCOUNT_PURCHASE_HREF = "/admin/account/activations";

/**
 * @param {string} pathname
 * @param {AccountNavItem} item
 */
export function isAccountNavActive(pathname, item) {
  const path = String(pathname || "");
  if (item.match === "exact") {
    return path === item.href || path === `${item.href}/`;
  }
  return path === item.href || path.startsWith(`${item.href}/`);
}

/**
 * Initiales affichables (prénom+nom, sinon e-mail).
 * @param {{ firstName?: string | null; lastName?: string | null; email?: string | null } | null | undefined} user
 */
export function accountUserInitials(user) {
  const first = String(user?.firstName || "").trim();
  const last = String(user?.lastName || "").trim();
  if (first || last) {
    const a = first.charAt(0);
    const b = last.charAt(0);
    return `${a}${b}`.toUpperCase() || "?";
  }
  const email = String(user?.email || "").trim();
  if (email) return email.charAt(0).toUpperCase();
  return "?";
}

/**
 * Libellé menu : « Prénom Nom » ou e-mail.
 * @param {{ firstName?: string | null; lastName?: string | null; email?: string | null } | null | undefined} user
 */
export function accountUserDisplayName(user) {
  const first = String(user?.firstName || "").trim();
  const last = String(user?.lastName || "").trim();
  const full = `${first} ${last}`.trim();
  if (full) return full;
  return String(user?.email || "").trim() || "Mon compte";
}
