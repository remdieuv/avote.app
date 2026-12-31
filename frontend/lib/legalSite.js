/**
 * Identité éditeur / vendeur AVOTE pour pages légales publiques.
 * Source : données Lot 6.1 + coordonnées prestataires (sources officielles).
 */

/** Date affichée « Dernière mise à jour » des mentions et CGV (Europe/Paris). */
export const LEGAL_DOCUMENTS_UPDATED_AT = "30 décembre 2026";

/** Date affichée de la politique de confidentialité. */
export const PRIVACY_UPDATED_AT = "31 décembre 2026";

/** Date affichée des CGU, indépendante des autres documents légaux. */
export const CGU_UPDATED_AT = "31 décembre 2026";

/**
 * Identifiant stable de la version CGU publiée.
 * Doit rester aligné avec backend/lib/cguAcceptance.js.
 * Version additive cgu-2026-12-31-2. Les archives cgu-2026-12-29,
 * cgu-2026-12-30 et cgu-2026-12-31 sont conservées.
 */
export const CURRENT_CGU_VERSION = "cgu-2026-12-31-2";

/** Date affichée des CGV (JUR.3). */
export const CGV_UPDATED_AT = "30 décembre 2026";

/**
 * Identifiant stable de la version CGV publiée (JUR.3).
 * Doit rester aligné avec backend/lib/cgvAcceptance.js.
 */
export const CURRENT_CGV_VERSION = "cgv-2026-12-30-2";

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
  phoneDisplay: "09 72 12 95 42",
  phoneDisplayIntl: "+33 9 72 12 95 42",
  phoneTel: "+33972129542",
  whatsappUrl: "https://wa.me/33972129542",
  email: "contact@avote.app",
  communicationEmail: "communication@avote.app",
  siteUrl: "https://www.avote.app",
  siteDisplay: "www.avote.app",
  publicationDirector: "Rémi DUVAL",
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

/** Lien public stable du formulaire de signalement de contenu potentiellement illicite. */
export const ILLICIT_REPORT_NAV_ITEM = Object.freeze({
  href: "/signaler-contenu-illicite",
  label: "Signaler un contenu illicite",
});

/**
 * Hébergeurs / sous-traitants techniques (code produit + sources officielles).
 * Téléphone / e-mail : uniquement s’ils figurent dans les sources officielles du prestataire.
 * @type {readonly {
 *  role: string;
 *  name: string;
 *  address: string;
 *  website?: string;
 *  phone?: string;
 *  email?: string;
 *  extra?: string;
 * }[]}
 */
export const LEGAL_TECH_PROCESSORS = Object.freeze([
  {
    role: "Hébergement du site (front)",
    name: "Vercel Inc.",
    address: "440 N Barranca Ave #4133, Covina, CA 91723, United States",
    website: "https://vercel.com",
    email: "privacy@vercel.com",
  },
  {
    role: "Hébergement de l’API",
    name: "Railway Corporation",
    address: "548 Market St PMB 68956, San Francisco, CA 94104, United States",
    website: "https://railway.com",
    phone: "+1 (415) 707-7675",
    email: "privacy@railway.com",
  },
  {
    role: "Base de données (PostgreSQL)",
    name: "Supabase Pte. Ltd. / Supabase, Inc.",
    address:
      "65 Chulia Street #38-02/03, OCBC Centre, Singapore 049513",
    website: "https://supabase.com",
    phone: "+1 (469) 317-3436",
  },
  {
    role: "Hébergement et diffusion de médias",
    name: "Cloudinary Ltd.",
    address:
      "20 Aharon Bart St., Building C, 2nd floor, Petah Tikva, 4951448, Israel",
    website: "https://cloudinary.com",
    email: "support@cloudinary.com",
  },
  {
    role: "Paiements en ligne",
    name: "Stripe Payments Europe, Limited",
    address: "One Wilton Park, Wilton Place, Dublin 2, D02 FX04, Ireland",
    website: "https://stripe.com",
    email: "notices@stripe.com",
    extra:
      "Les paiements AVOTE sont actuellement opérés en MODE TEST Stripe uniquement.",
  },
  {
    role: "Envoi d’e-mails transactionnels",
    name: "Plus Five Five, Inc. (Resend)",
    address: "2261 Market Street #5039, San Francisco, CA 94114, United States",
    website: "https://resend.com",
    email: "support@resend.com",
    extra:
      "Lorsque Resend n’est pas utilisé, les e-mails peuvent être envoyés via un serveur SMTP configuré par l’éditeur.",
  },
]);

/**
 * Prestataires hors hébergement technique (téléphonie, messagerie).
 * Distincts de LEGAL_TECH_PROCESSORS. Mention factuelle uniquement (analyse RGPD : JUR.4).
 * Identités reprises des sources officielles des prestataires.
 * @type {readonly {
 *  role: string;
 *  name: string;
 *  address: string;
 *  website?: string;
 *  phone?: string;
 *  email?: string;
 *  extra?: string;
 * }[]}
 */
export const LEGAL_OTHER_PROCESSORS = Object.freeze([
  {
    role: "Téléphonie professionnelle",
    name: "OVH SAS (OVHcloud)",
    address: "2 rue Kellermann, 59100 Roubaix, France",
    website: "https://www.ovhcloud.com",
    phone: "1007",
    extra:
      "Prestataire de la ligne professionnelle AVOTE (09 72 12 95 42).",
  },
  {
    role: "Messagerie WhatsApp Business",
    name: "Meta Platforms Ireland Limited",
    address: "Merrion Road, Dublin 4, D04 X2K5, Ireland",
    website: "https://www.whatsapp.com",
    extra:
      "Prestataire du canal WhatsApp Business utilisé comme contact professionnel AVOTE.",
  },
]);
