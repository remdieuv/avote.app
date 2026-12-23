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

/** Lien d’ancre homepage — uniquement injecté sur `/`. */
export const HOME_FEATURES_NAV_ITEM = Object.freeze({
  href: "/#fonctionnalites",
  label: "Fonctionnalités",
  match: "none",
});

/**
 * Insère « Fonctionnalités » après « Les événements » sans changer le reste de la nav.
 * @param {SiteNavItem[]} items
 * @returns {SiteNavItem[]}
 */
export function insertHomeFeaturesNav(items) {
  const list = Array.isArray(items) ? items.map((item) => ({ ...item })) : [];
  if (list.some((item) => item.href === HOME_FEATURES_NAV_ITEM.href)) {
    return list;
  }
  const idx = list.findIndex((item) => item.label === "Les événements");
  const featureItem = { ...HOME_FEATURES_NAV_ITEM };
  if (idx < 0) return [featureItem, ...list];
  return [...list.slice(0, idx + 1), featureItem, ...list.slice(idx + 1)];
}

/** @type {readonly SiteNavItem[]} */
export const PERSONAL_NAV_ITEMS = Object.freeze([
  { href: "/admin/events", label: "Mes événements", match: "prefix" },
  { href: "/admin/leads", label: "Mes contacts", match: "prefix" },
  { href: "/admin/analytics", label: "Tableau de bord", match: "prefix" },
  { href: "/admin", label: "Créer", match: "exact" },
]);

/**
 * Navigation principale espace participant.
 * @type {readonly SiteNavItem[]}
 */
export const PARTICIPANT_MAIN_NAV_ITEMS = Object.freeze([
  { href: "/discover", label: "Les événements", match: "prefix" },
  { href: "/participant/favorites", label: "Mes favoris", match: "prefix" },
  {
    href: "/participant/participations",
    label: "Mes participations",
    match: "prefix",
  },
  {
    href: "/participant/invitations",
    label: "Mes invitations",
    match: "prefix",
  },
]);

/**
 * @param {boolean} isAuthed
 * @param {unknown} [space]
 * @returns {SiteNavItem[]}
 */
export function siteNavItems(isAuthed, space) {
  if (!isAuthed) return [...PUBLIC_NAV_ITEMS];
  if (String(space || "").toUpperCase() === "PARTICIPANT") {
    const [first, ...rest] = PARTICIPANT_MAIN_NAV_ITEMS;
    return [
      { ...first },
      ...rest.map((item, index) =>
        index === 0 ? { ...item, separatorBefore: true } : { ...item },
      ),
    ];
  }
  const [firstPersonal, ...restPersonal] = PERSONAL_NAV_ITEMS;
  return [
    ...PUBLIC_NAV_ITEMS,
    { ...firstPersonal, separatorBefore: true },
    ...restPersonal,
  ];
}
