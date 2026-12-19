/**
 * V1A Lot 1 / 1 bis — navigation espace personnel (/admin/account).
 * V1B Lot 1–3 — navigation espace participant.
 * Sections opérationnelles de l’espace personnel (V1A).
 */

/** @typedef {{ id: string; href: string; label: string; match?: "exact" | "prefix"; iconId: string }} AccountNavItem */

/** @type {readonly AccountNavItem[]} */
export const ACCOUNT_NAV_ITEMS = Object.freeze([
  {
    id: "overview",
    href: "/admin/account",
    label: "Vue d’ensemble",
    match: "exact",
    iconId: "overview",
  },
  {
    id: "info",
    href: "/admin/account/info",
    label: "Mes informations",
    match: "prefix",
    iconId: "info",
  },
  {
    id: "profiles",
    href: "/admin/account/profiles",
    label: "Mes profils organisateurs",
    match: "prefix",
    iconId: "profiles",
  },
  {
    id: "templates",
    href: "/admin/account/templates",
    label: "Mes modèles",
    match: "prefix",
    iconId: "templates",
  },
  {
    id: "activations",
    href: "/admin/account/activations",
    label: "Mes activations",
    match: "prefix",
    iconId: "activations",
  },
  {
    id: "purchases",
    href: "/admin/account/purchases",
    label: "Achats et factures",
    match: "prefix",
    iconId: "purchases",
  },
  {
    id: "security",
    href: "/admin/account/security",
    label: "Connexion et sécurité",
    match: "prefix",
    iconId: "security",
  },
  {
    id: "following",
    href: "/admin/following",
    label: "Organisateurs suivis",
    match: "prefix",
    iconId: "following",
  },
  {
    id: "personal-data",
    href: "/admin/account/donnees",
    label: "Mes données personnelles",
    match: "prefix",
    iconId: "personalData",
  },
  {
    id: "moderation-appeals",
    href: "/admin/account/recours",
    label: "Recours de modération",
    match: "prefix",
    iconId: "security",
  },
  {
    id: "help",
    href: "/aide",
    label: "Aide et assistance",
    match: "exact",
    iconId: "help",
  },
]);

/**
 * Navigation interne espace participant — rubriques livrées.
 * @type {readonly AccountNavItem[]}
 */
export const PARTICIPANT_NAV_ITEMS = Object.freeze([
  {
    id: "overview",
    href: "/participant",
    label: "Vue d’ensemble",
    match: "exact",
    iconId: "overview",
  },
  {
    id: "favorites",
    href: "/participant/favorites",
    label: "Mes favoris",
    match: "prefix",
    iconId: "favorites",
  },
  {
    id: "participations",
    href: "/participant/participations",
    label: "Mes participations",
    match: "prefix",
    iconId: "participations",
  },
  {
    id: "invitations",
    href: "/participant/invitations",
    label: "Mes invitations",
    match: "prefix",
    iconId: "invitations",
  },
  {
    id: "contributions",
    href: "/participant/contributions",
    label: "Mes contributions",
    match: "prefix",
    iconId: "contributions",
  },
  {
    id: "following",
    href: "/admin/following",
    label: "Organisateurs suivis",
    match: "prefix",
    iconId: "following",
  },
  {
    id: "info",
    href: "/admin/account/info",
    label: "Mes informations",
    match: "prefix",
    iconId: "info",
  },
  {
    id: "security",
    href: "/admin/account/security",
    label: "Connexion et sécurité",
    match: "prefix",
    iconId: "security",
  },
  {
    id: "personal-data",
    href: "/admin/account/donnees",
    label: "Mes données personnelles",
    match: "prefix",
    iconId: "personalData",
  },
  {
    id: "moderation-appeals",
    href: "/admin/account/recours",
    label: "Recours de modération",
    match: "prefix",
    iconId: "security",
  },
  {
    id: "help",
    href: "/aide",
    label: "Aide et assistance",
    match: "exact",
    iconId: "help",
  },
]);

/**
 * Entrées menu header « Mon compte » (libellés produit exacts).
 * @type {readonly { href: string; label: string; iconId: string }[]}
 */
export const ACCOUNT_HEADER_MENU_ITEMS = Object.freeze([
  { href: "/admin/account", label: "Mon espace personnel", iconId: "overview" },
  {
    href: "/admin/account/profiles",
    label: "Mes profils organisateurs",
    iconId: "profiles",
  },
  {
    href: "/admin/account/templates",
    label: "Mes modèles",
    iconId: "templates",
  },
  {
    href: "/admin/account/activations",
    label: "Mes activations",
    iconId: "activations",
  },
  {
    href: "/admin/account/purchases",
    label: "Achats et factures",
    iconId: "purchases",
  },
  {
    href: "/admin/account/security",
    label: "Connexion et sécurité",
    iconId: "security",
  },
  {
    href: "/admin/following",
    label: "Organisateurs suivis",
    iconId: "following",
  },
  {
    href: "/admin/account/donnees",
    label: "Mes données personnelles",
    iconId: "personalData",
  },
  {
    href: "/admin/account/recours",
    label: "Recours de modération",
    iconId: "security",
  },
  {
    href: "/aide",
    label: "Aide et assistance",
    iconId: "help",
  },
]);

/**
 * Menu Mon compte — espace participant (rubriques livrées uniquement).
 * @type {readonly { href: string; label: string; iconId: string }[]}
 */
export const PARTICIPANT_HEADER_MENU_ITEMS = Object.freeze([
  { href: "/participant", label: "Mon espace participant", iconId: "overview" },
  {
    href: "/participant/favorites",
    label: "Mes favoris",
    iconId: "favorites",
  },
  {
    href: "/participant/participations",
    label: "Mes participations",
    iconId: "participations",
  },
  {
    href: "/participant/invitations",
    label: "Mes invitations",
    iconId: "invitations",
  },
  {
    href: "/participant/contributions",
    label: "Mes contributions",
    iconId: "contributions",
  },
  {
    href: "/admin/following",
    label: "Organisateurs suivis",
    iconId: "following",
  },
  {
    href: "/admin/account/info",
    label: "Mes informations",
    iconId: "info",
  },
  {
    href: "/admin/account/security",
    label: "Connexion et sécurité",
    iconId: "security",
  },
  {
    href: "/admin/account/donnees",
    label: "Mes données personnelles",
    iconId: "personalData",
  },
  {
    href: "/admin/account/recours",
    label: "Recours de modération",
    iconId: "security",
  },
  {
    href: "/aide",
    label: "Aide et assistance",
    iconId: "help",
  },
]);

/** CTA achat depuis le menu (section activations opérationnelle). */
export const ACCOUNT_PURCHASE_HREF = "/admin/account/activations";

/**
 * @param {unknown} space
 * @returns {readonly AccountNavItem[]}
 */
export function accountNavItemsForSpace(space) {
  return String(space || "").toUpperCase() === "PARTICIPANT"
    ? PARTICIPANT_NAV_ITEMS
    : ACCOUNT_NAV_ITEMS;
}

/**
 * @param {unknown} space
 */
export function accountHeaderMenuItemsForSpace(space) {
  return String(space || "").toUpperCase() === "PARTICIPANT"
    ? PARTICIPANT_HEADER_MENU_ITEMS
    : ACCOUNT_HEADER_MENU_ITEMS;
}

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
 * @param {{ firstName?: string | null; lastName?: string | null } | null | undefined} user
 */
export function accountUserHasPersonName(user) {
  const first = String(user?.firstName || "").trim();
  const last = String(user?.lastName || "").trim();
  return Boolean(first || last);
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
