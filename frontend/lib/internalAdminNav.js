/**
 * V1C.3.01A — navigation définitive de l’administration générale.
 * Leads reste hors navigation principale ; la page et l’API sont conservées.
 */

export const INTERNAL_ADMIN_NAV_GROUPS = [
  {
    id: "pilotage",
    label: "Pilotage",
    items: [
      { href: "/admin-internal", label: "Tableau de bord" },
      { href: "/admin-internal/statistiques", label: "Statistiques" },
    ],
  },
  {
    id: "gestion",
    label: "Gestion",
    items: [
      { href: "/admin-internal/users", label: "Utilisateurs" },
      { href: "/admin-internal/organisateurs", label: "Organisateurs" },
      { href: "/admin-internal/events", label: "Événements" },
      { href: "/admin-internal/achats-activations", label: "Achats et activations" },
      { href: "/admin-internal/moderation", label: "Modération", moderation: true },
    ],
  },
  {
    id: "plateforme",
    label: "Plateforme",
    items: [
      { href: "/admin-internal/configuration", label: "Configuration générale" },
      { href: "/admin-internal/donnees-personnelles", label: "Données personnelles — RGPD" },
      { href: "/admin-internal/journal", label: "Journal administratif" },
    ],
  },
];

/**
 * @param {boolean} showModerationNav
 */
export function internalAdminNavItems(showModerationNav) {
  return INTERNAL_ADMIN_NAV_GROUPS.flatMap((group) =>
    group.items.filter((item) => !item.moderation || showModerationNav),
  );
}

/**
 * Rubrique active. Une page hors navigation (ex. Leads) n’active aucune rubrique.
 * @param {string | null | undefined} pathname
 * @param {{ href: string }[]} items
 */
export function internalAdminActiveHref(pathname, items) {
  const path = pathname || "";
  const exact = items.find((item) => item.href === path);
  if (exact) return exact.href;
  const nested = items
    .filter((item) => item.href !== "/admin-internal" && path.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return nested?.href || null;
}
