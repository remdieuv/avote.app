/**
 * Identité éditeur / vendeur AVOTE pour pages légales publiques.
 * Source : données fournies Lot 6.1 (ne pas inventer d’autres valeurs).
 */

/** Date affichée « Dernière mise à jour » (Europe/Paris). */
export const LEGAL_DOCUMENTS_UPDATED_AT = "16 décembre 2026";

export const LEGAL_OPERATOR = Object.freeze({
  legalName: "DUVAL REMI ANDRE EI",
  tradeName: "AVOTE",
  siren: "420817496",
  siret: "42081749600037",
  rcs: "Rennes A 420 817 496",
  addressLines: [
    "6 rue de la Noue",
    "35530 Servon-sur-Vilaine",
    "France",
  ],
  addressOneLine: "6 rue de la Noue, 35530 Servon-sur-Vilaine, France",
  vatNumber: "FR22420817496",
  vatRegime: "franchise en base de TVA",
  phoneDisplay: "06 45 57 67 02",
  phoneTel: "+33645576702",
  email: "contact@avote.app",
  siteUrl: "https://www.avote.app",
  siteDisplay: "www.avote.app",
  /** Directeur de la publication : entrepreneur individuel (à confirmer si besoin). */
  publicationDirector: "Rémi Duval",
});

/** @typedef {{ href: string; label: string }} LegalNavItem */

/** @type {readonly LegalNavItem[]} */
export const LEGAL_NAV_ITEMS = Object.freeze([
  { href: "/mentions-legales", label: "Mentions légales" },
  {
    href: "/politique-de-confidentialite",
    label: "Politique de confidentialité",
  },
  { href: "/cgu", label: "CGU" },
  { href: "/cgv", label: "CGV" },
]);

/**
 * Hébergeurs / sous-traitants techniques identifiés dans le code produit.
 * Adresses légales complètes non versionnées dans le dépôt → à valider.
 * @type {readonly { role: string; name: string; note: string }[]}
 */
export const LEGAL_TECH_PROCESSORS = Object.freeze([
  {
    role: "Hébergement du site (front)",
    name: "Vercel Inc.",
    note: "Adresse légale complète à confirmer depuis les mentions du prestataire.",
  },
  {
    role: "Hébergement de l’API",
    name: "Railway",
    note: "Adresse légale complète à confirmer depuis les mentions du prestataire.",
  },
  {
    role: "Base de données (PostgreSQL)",
    name: "Supabase",
    note: "Adresse légale complète à confirmer depuis les mentions du prestataire.",
  },
  {
    role: "Hébergement / diffusion de médias",
    name: "Cloudinary",
    note: "Adresse légale complète à confirmer depuis les mentions du prestataire.",
  },
  {
    role: "Paiements en ligne",
    name: "Stripe",
    note: "Paiements actuellement en MODE TEST uniquement. Adresse légale à confirmer.",
  },
  {
    role: "Envoi d’e-mails transactionnels",
    name: "Resend et/ou SMTP configuré",
    note: "Prestataire effectif selon configuration serveur ; à préciser en production.",
  },
]);
