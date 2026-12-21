/**
 * Identification visuelle des publications du Journal public (V1F.2).
 * Correspondance type API → icône, couleurs et libellé.
 * Les types hors charte (ex. auto_question) n’ont pas de traitement dédié.
 */

/** @typedef {"article" | "news" | "photo" | "auto_result"} JournalPublicationTypeId */

/**
 * @typedef {{
 *   id: JournalPublicationTypeId;
 *   itemType: JournalPublicationTypeId;
 *   label: string;
 *   icon: "Newspaper" | "Megaphone" | "Camera" | "Chart";
 *   color: string;
 *   background: string;
 *   labelColor: string;
 * }} JournalPublicationTypeMeta
 */

/** @type {Readonly<Record<JournalPublicationTypeId, JournalPublicationTypeMeta>>} */
export const JOURNAL_PUBLICATION_TYPES = Object.freeze({
  article: Object.freeze({
    id: "article",
    itemType: "article",
    label: "Article",
    icon: "Newspaper",
    color: "#7C3AED",
    background: "#EDE9FE",
    labelColor: "#7C3AED",
  }),
  news: Object.freeze({
    id: "news",
    itemType: "news",
    label: "Actualité",
    icon: "Megaphone",
    color: "#2563EB",
    background: "#DBEAFE",
    // Libellé assombri : #2563EB sur #DBEAFE reste sous 4,5:1.
    labelColor: "#1D4ED8",
  }),
  photo: Object.freeze({
    id: "photo",
    itemType: "photo",
    label: "Moment",
    icon: "Camera",
    color: "#EA580C",
    background: "#FFEDD5",
    // Libellé assombri : #EA580C sur #FFEDD5 reste sous 4,5:1.
    labelColor: "#C2410C",
  }),
  auto_result: Object.freeze({
    id: "auto_result",
    itemType: "auto_result",
    label: "Résultat publié",
    icon: "Chart",
    color: "#059669",
    background: "#D1FAE5",
    // Libellé assombri : #059669 sur #D1FAE5 reste sous 4,5:1.
    labelColor: "#047857",
  }),
});

export const JOURNAL_PUBLICATION_TYPE_IDS = Object.freeze(
  /** @type {JournalPublicationTypeId[]} */ (Object.keys(JOURNAL_PUBLICATION_TYPES)),
);

/**
 * @param {unknown} itemType
 * @returns {JournalPublicationTypeMeta | null}
 */
export function journalPublicationTypeMeta(itemType) {
  const key = String(itemType || "").trim();
  if (!key) return null;
  return JOURNAL_PUBLICATION_TYPES[/** @type {JournalPublicationTypeId} */ (key)] || null;
}
