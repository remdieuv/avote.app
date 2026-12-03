/**
 * Admin salle live — rubriques (Lot 2).
 * Navigation interne via ?section= — pas de routes indépendantes.
 */

/** @typedef {"identite"|"infos"|"apparence"} LiveAdminSectionId */

/** @type {{ id: LiveAdminSectionId; label: string; description: string; icon: string; previewDefault: boolean }[]} */
export const LIVE_ADMIN_SECTIONS = [
  {
    id: "identite",
    label: "Identité",
    description:
      "Titre, description de la salle et logo partagé avec le mini-site.",
    icon: "◉",
    previewDefault: false,
  },
  {
    id: "infos",
    label: "Infos & liens",
    description:
      "Bloc infos pratiques et boutons complémentaires affichés dans la salle.",
    icon: "↗",
    previewDefault: false,
  },
  {
    id: "apparence",
    label: "Apparence",
    description:
      "Fond, couleurs, thème et assombrissement de la salle /join.",
    icon: "◐",
    previewDefault: true,
  },
];

export const LIVE_ADMIN_DEFAULT_SECTION = /** @type {LiveAdminSectionId} */ (
  "identite"
);

/** @param {unknown} raw */
export function parseLiveAdminSection(raw) {
  const id = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (LIVE_ADMIN_SECTIONS.some((s) => s.id === id)) {
    return /** @type {LiveAdminSectionId} */ (id);
  }
  return LIVE_ADMIN_DEFAULT_SECTION;
}

/** @param {string} eventId @param {LiveAdminSectionId | string} [section] */
export function liveAdminHref(eventId, section = LIVE_ADMIN_DEFAULT_SECTION) {
  const sid = parseLiveAdminSection(section);
  return `/admin/events/${encodeURIComponent(eventId)}/live?section=${encodeURIComponent(sid)}`;
}

/** @param {unknown} sectionId */
export function liveAdminPreviewDefault(sectionId) {
  const id = parseLiveAdminSection(sectionId);
  const meta = LIVE_ADMIN_SECTIONS.find((s) => s.id === id);
  return Boolean(meta?.previewDefault);
}
