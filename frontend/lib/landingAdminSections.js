/**
 * Admin mini-site — rubriques (Lots 1–2).
 * Navigation interne via ?section= — pas de routes indépendantes.
 */

/** @typedef {"general"|"questions"|"accueil"|"participer"|"resultats"|"journal"|"galerie"|"a-propos"|"confidentialite"|"partage"|"echanges"} LandingAdminSectionId */

/** @typedef {"event"|"minisite"} LandingAdminNavGroupId */

/** @typedef {"articles"|"actualites"|"moments"} LandingJournalTabId */

/** @type {{ id: LandingAdminNavGroupId; label: string }[]} */
export const LANDING_ADMIN_NAV_GROUPS = [
  { id: "event", label: "Administration de l’événement" },
  { id: "minisite", label: "Administration du mini-site" },
];

/** @type {{ id: LandingAdminSectionId; label: string; description: string; icon: string; group: LandingAdminNavGroupId }[]} */
export const LANDING_ADMIN_SECTIONS = [
  {
    id: "general",
    label: "Configuration générale",
    description:
      "Informations de l’événement, activation du mini-site, navigation et identité partagée.",
    icon: "⚙",
    group: "event",
  },
  {
    id: "questions",
    label: "Gestion des questions",
    description:
      "Préparez, organisez et gérez les questions de votre événement.",
    icon: "≡",
    group: "event",
  },
  {
    id: "accueil",
    label: "Accueil",
    description:
      "Couverture, textes, chiffres clés, programme et messages de l’accueil.",
    icon: "⌂",
    group: "minisite",
  },
  {
    id: "participer",
    label: "Participer",
    description:
      "Fonctionnement de la participation (lecture seule) et raccourcis utiles.",
    icon: "▣",
    group: "minisite",
  },
  {
    id: "resultats",
    label: "Résultats",
    description:
      "Visibilité des résultats sur le mini-site et conservation après l’événement.",
    icon: "▤",
    group: "minisite",
  },
  {
    id: "journal",
    label: "Journal",
    description:
      "Gérez et publiez les contenus de votre événement : articles, actualités et Moments.",
    icon: "☰",
    group: "minisite",
  },
  {
    id: "echanges",
    label: "Échanges",
    description:
      "Modes de discussion, prémodération et teaser Accueil des commentaires.",
    icon: "💬",
    group: "minisite",
  },
  {
    id: "galerie",
    label: "Galerie",
    description: "Photos showcase de l’onglet Galerie (distinctes des Moments).",
    icon: "▦",
    group: "minisite",
  },
  {
    id: "a-propos",
    label: "À propos",
    description: "Organisateur, coordonnées, réseaux et partenaires.",
    icon: "ℹ",
    group: "minisite",
  },
  {
    id: "confidentialite",
    label: "Confidentialité",
    description: "Protection sur invitation, codes et accès invités.",
    icon: "⬡",
    group: "minisite",
  },
  {
    id: "partage",
    label: "Partage et QR codes",
    description: "Liens et QR du mini-site et de la participation directe.",
    icon: "⤢",
    group: "minisite",
  },
];

export const LANDING_ADMIN_DEFAULT_SECTION = /** @type {LandingAdminSectionId} */ (
  "general"
);

export const LANDING_JOURNAL_TABS = /** @type {{ id: LandingJournalTabId; label: string }[]} */ ([
  { id: "articles", label: "Articles" },
  { id: "actualites", label: "Actualités" },
  { id: "moments", label: "Moments" },
]);

export const LANDING_JOURNAL_DEFAULT_TAB = /** @type {LandingJournalTabId} */ (
  "articles"
);

/**
 * @param {unknown} raw
 * @param {{ sections?: typeof LANDING_ADMIN_SECTIONS }} [opts]
 */
export function parseLandingAdminSection(raw, opts = {}) {
  const id = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  const catalog = Array.isArray(opts.sections)
    ? opts.sections
    : LANDING_ADMIN_SECTIONS;
  if (catalog.some((s) => s.id === id)) {
    return /** @type {LandingAdminSectionId} */ (id);
  }
  return LANDING_ADMIN_DEFAULT_SECTION;
}

/**
 * Sections visibles orga — « Échanges » si l’API settings est disponible.
 * EE.6 : plus de verrou global ; available reste le contrat API orga.
 * @param {boolean} exchangesAvailable
 */
export function landingAdminSectionsForOrga(exchangesAvailable) {
  if (exchangesAvailable) return LANDING_ADMIN_SECTIONS;
  return LANDING_ADMIN_SECTIONS.filter((s) => s.id !== "echanges");
}

/**
 * Regroupe le catalogue visible sans changer les ids ni l’ordre interne.
 * @param {typeof LANDING_ADMIN_SECTIONS} [sections]
 */
export function groupLandingAdminSections(sections = LANDING_ADMIN_SECTIONS) {
  const catalog = Array.isArray(sections) ? sections : LANDING_ADMIN_SECTIONS;
  return LANDING_ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    sections: catalog.filter(
      (section) => (section.group || "minisite") === group.id,
    ),
  })).filter((group) => group.sections.length > 0);
}

/**
 * Normalise le hash d’URL (évite #articles#articles).
 * @param {unknown} raw
 * @returns {string} ex. "" | "#articles" | "#actualites" | "#moments"
 */
export function normalizeLandingAdminHash(raw) {
  const s = String(raw || "")
    .trim()
    .replace(/^#/, "");
  if (!s) return "";
  // Prend le premier segment utile (corrige les hash dupliqués).
  const parts = s
    .split("#")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  for (const p of parts) {
    if (p === "articles" || p === "actualites" || p === "moments") {
      return `#${p}`;
    }
  }
  return "";
}

/** @param {unknown} raw */
export function parseLandingJournalTab(raw) {
  const h = normalizeLandingAdminHash(raw).replace(/^#/, "");
  if (h === "actualites" || h === "moments" || h === "articles") {
    return /** @type {LandingJournalTabId} */ (h);
  }
  return LANDING_JOURNAL_DEFAULT_TAB;
}

/**
 * Construit le chemin admin landing avec section (+ hash optionnel).
 * @param {string} eventId
 * @param {LandingAdminSectionId | string} [section]
 * @param {string} [hash] sans #
 */
export function landingAdminHref(
  eventId,
  section = LANDING_ADMIN_DEFAULT_SECTION,
  hash,
) {
  const sid = parseLandingAdminSection(section);
  const base = `/admin/events/${encodeURIComponent(eventId)}/landing?section=${encodeURIComponent(sid)}`;
  const norm = normalizeLandingAdminHash(hash ? `#${String(hash).replace(/^#/, "")}` : "");
  return norm ? `${base}${norm}` : base;
}

/** Lien historique articles → Journal / onglet Articles. */
export function landingAdminArticlesHref(eventId) {
  return landingAdminHref(eventId, "journal", "articles");
}
