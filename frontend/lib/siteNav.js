/**
 * Navigation unifiée pages classiques (public + espace connecté).
 * Hors scope : régie, vote, projection, parcours auth.
 */

/**
 * @typedef {{
 *  href: string;
 *  label: string;
 *  match?: "exact" | "prefix" | "none";
 *  separatorBefore?: boolean;
 * }} SiteNavItem
 */

/** @type {readonly SiteNavItem[]} */
export const PUBLIC_NAV_ITEMS = Object.freeze([
  { href: "/discover", label: "Les événements", match: "prefix" },
  { href: "/pricing", label: "Tarifs", match: "exact" },
]);

/** @type {readonly SiteNavItem[]} */
export const PERSONAL_NAV_ITEMS = Object.freeze([
  { href: "/admin/events", label: "Mes événements", match: "prefix" },
  { href: "/admin/leads", label: "Mes contacts", match: "prefix" },
  { href: "/admin/analytics", label: "Tableau de bord", match: "prefix" },
  { href: "/admin", label: "Créer", match: "exact" },
]);

/**
 * Navigation principale espace participant — rubriques Lot 1 uniquement.
 * Mes participations / Mes invitations : Lot 2 (pas de lien inactif).
 * @type {readonly SiteNavItem[]}
 */
export const PARTICIPANT_MAIN_NAV_ITEMS = Object.freeze([
  { href: "/discover", label: "Les événements", match: "prefix" },
  { href: "/participant/favorites", label: "Mes favoris", match: "prefix" },
]);

/**
 * @param {boolean} isAuthed
 * @param {unknown} [space]
 * @returns {SiteNavItem[]}
 */
export function siteNavItems(isAuthed, space) {
  if (!isAuthed) return [...PUBLIC_NAV_ITEMS];
  if (String(space || "").toUpperCase() === "PARTICIPANT") {
    return [
      { ...PARTICIPANT_MAIN_NAV_ITEMS[0] },
      { ...PARTICIPANT_MAIN_NAV_ITEMS[1], separatorBefore: true },
    ];
  }
  const [firstPersonal, ...restPersonal] = PERSONAL_NAV_ITEMS;
  return [
    ...PUBLIC_NAV_ITEMS,
    { ...firstPersonal, separatorBefore: true },
    ...restPersonal,
  ];
}
