/**
 * Lot 6.1 — pages légales publiques + footer.
 * Exécution : node frontend/scripts/test-legal-pages-lot61.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LEGAL_DOCUMENTS_UPDATED_AT,
  CGU_UPDATED_AT,
  CGV_UPDATED_AT,
  PRIVACY_UPDATED_AT,
  CURRENT_CGU_VERSION,
  CURRENT_CGV_VERSION,
  LEGAL_NAV_ITEMS,
  LEGAL_OPERATOR,
  LEGAL_OTHER_PROCESSORS,
  LEGAL_TECH_PROCESSORS,
} from "../lib/legalSite.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;
/** @param {string} name @param {() => void} fn */
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

/** @param {string} rel */
function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("Identité exploitant fournie (pas inventée)", () => {
  assert.equal(LEGAL_OPERATOR.legalName, "DUVAL REMI ANDRE EI");
  assert.equal(LEGAL_OPERATOR.tradeName, "AVOTE");
  assert.equal(LEGAL_OPERATOR.siren, "420817496");
  assert.equal(LEGAL_OPERATOR.siret, "42081749600037");
  assert.equal(LEGAL_OPERATOR.rcs, "Rennes A 420 817 496");
  assert.equal(LEGAL_OPERATOR.vatNumber, "FR22420817496");
  assert.equal(LEGAL_OPERATOR.email, "contact@avote.app");
  assert.equal(LEGAL_OPERATOR.communicationEmail, "communication@avote.app");
  assert.equal(LEGAL_OPERATOR.pressEmail, undefined);
  assert.equal(LEGAL_OPERATOR.phoneDisplay, "09 72 12 95 42");
  assert.equal(LEGAL_OPERATOR.phoneDisplayIntl, "+33 9 72 12 95 42");
  assert.equal(LEGAL_OPERATOR.phoneTel, "+33972129542");
  assert.equal(LEGAL_OPERATOR.whatsappUrl, "https://wa.me/33972129542");
  assert.equal(LEGAL_OPERATOR.siteUrl, "https://www.avote.app");
  assert.equal(LEGAL_OPERATOR.publicationDirector, "Rémi DUVAL");
  assert.match(LEGAL_OPERATOR.vatRegime, /franchise/i);
  assert.equal(LEGAL_DOCUMENTS_UPDATED_AT, "30 décembre 2026");
  assert.equal(PRIVACY_UPDATED_AT, "31 décembre 2026");
  assert.equal(CGU_UPDATED_AT, "31 décembre 2026");
  assert.equal(CGV_UPDATED_AT, "30 décembre 2026");
  assert.equal(CURRENT_CGU_VERSION, "cgu-2026-12-31-2");
  assert.equal(CURRENT_CGV_VERSION, "cgv-2026-12-30-2");
  assert.equal(LEGAL_NAV_ITEMS.length, 4);
  assert.ok(LEGAL_TECH_PROCESSORS.length >= 5);
  assert.doesNotMatch(
    JSON.stringify(LEGAL_OPERATOR),
    /06 45 57 67 02|0645576702|\+33645576702/,
  );
  assert.doesNotMatch(JSON.stringify(LEGAL_OPERATOR), /press@avote\.app|hello@avote\.app/);
});

test("Hébergeurs : adresses officielles renseignées", () => {
  for (const p of LEGAL_TECH_PROCESSORS) {
    assert.ok(p.name, `name manquant pour ${p.role}`);
    assert.ok(p.address && p.address.length > 10, `adresse manquante pour ${p.role}`);
  }
  const blob = LEGAL_TECH_PROCESSORS.map((p) => `${p.name} ${p.address}`).join(
    " | ",
  );
  assert.match(blob, /Vercel/);
  assert.match(blob, /Covina/);
  assert.match(blob, /Railway/);
  assert.match(blob, /Supabase/);
  assert.match(blob, /Cloudinary/);
  assert.match(blob, /Stripe Payments Europe/);
  assert.match(blob, /Dublin/);
  assert.match(blob, /Resend|Plus Five Five/);
});

test("Quatre routes page.jsx présentes", () => {
  const paths = [
    "app/mentions-legales/page.jsx",
    "app/politique-de-confidentialite/page.jsx",
    "app/cgu/page.jsx",
    "app/cgv/page.jsx",
  ];
  for (const p of paths) {
    assert.ok(existsSync(join(root, p)), `manque ${p}`);
  }
});

test("Mentions légales : exploitant + hébergeurs + directeur", () => {
  const src = read("app/mentions-legales/page.jsx");
  assert.match(src, /LEGAL_OPERATOR/);
  assert.match(src, /LEGAL_TECH_PROCESSORS/);
  assert.match(src, /LEGAL_OTHER_PROCESSORS/);
  assert.match(src, /Directeur de la publication/);
  assert.match(src, /tel:\$\{o\.phoneTel\}/);
  assert.match(src, /o\.whatsappUrl/);
  assert.match(src, /o\.communicationEmail/);
  assert.match(src, /Autres prestataires/);
  assert.doesNotMatch(src, /À valider/);
  assert.doesNotMatch(src, /av-legal-callout/);
  assert.doesNotMatch(src, /06 45 57 67 02|0645576702|\+33645576702/);
});

test("Politique confidentialité : traitements réels + pas de DPO inventé", () => {
  const src = read("app/politique-de-confidentialite/page.jsx");
  assert.match(src, /voterSessionId/);
  assert.match(src, /pseudonymis/);
  assert.match(src, /non anonymis/);
  assert.match(src, /organisateur/);
  assert.match(src, /avote_token/);
  assert.match(src, /Aucun délégué à la protection des données/);
  assert.match(src, /Durée de conservation/);
  assert.match(src, /retirer ce consentement/);
  assert.match(src, /\/admin\/account\/donnees/);
  assert.match(src, /export ZIP/);
  assert.match(src, /demande de suppression de compte/);
  assert.match(src, /siège publié hors/);
  assert.match(src, /vérification contractuelle distincte/);
  assert.doesNotMatch(src, /chapitre\s+V\s+du\s+RGPD/);
  assert.match(src, /pseudonymis/);
  assert.match(src, /90 jours/);
  assert.match(src, /10 ans/);
  assert.match(src, /sessions déjà révoquées/);
  assert.match(src, /jetons déjà expirés ou utilisés/);
  assert.match(src, /un délai d’un mois|un délai d'un mois/);
  assert.match(src, /prolongation/);
  assert.match(src, /supprimer un contact/);
  assert.doesNotMatch(src, /lot ultérieur/);
  assert.doesNotMatch(src, /JUR\./);
  assert.match(src, /MFA/);
  assert.match(src, /sous-traitant/);
  assert.doesNotMatch(src, /Hostinger/);
  assert.match(src, /Google Analytics/);
  assert.match(src, /n’intègre|n'intègre/);
  assert.match(src, /CNIL/);
  assert.match(src, /LEGAL_OTHER_PROCESSORS/);
  assert.match(src, /tel:\$\{o\.phoneTel\}/);
  assert.match(src, /o\.whatsappUrl/);
  assert.doesNotMatch(
    src,
    /ne propose pas d’interface en libre-service de\s+suppression de compte/,
  );
  assert.doesNotMatch(src, /À valider/);
  assert.doesNotMatch(src, /av-legal-callout/);
  assert.doesNotMatch(src, /06 45 57 67 02|0645576702|\+33645576702/);
});

test("CGU : comptes, événements, pseudonymisation, responsabilités conso", () => {
  const src = read("app/cgu/page.jsx");
  assert.match(src, /visibilité/);
  assert.match(src, /Discover/);
  assert.match(src, /pseudonymis/);
  assert.match(src, /non anonymis/);
  assert.match(src, /Responsabilité de l’organisateur|Responsabilité de l'organisateur/);
  assert.match(src, /irréductibles du consommateur/);
  assert.match(src, /Aucun plafond contractuel/);
  assert.match(src, /tel:\$\{o\.phoneTel\}/);
  assert.match(src, /o\.whatsappUrl/);
  assert.match(src, /\/admin\/account\/donnees/);
  assert.match(src, /Mes données personnelles/);
  assert.match(src, /manuellement/);
  assert.match(src, /article 28/);
  assert.match(src, /conditions de l’article 13|conditions de l'article 13/);
  assert.match(src, /Contenus, échanges et modération/);
  assert.match(src, /signaler-contenu-illicite/);
  assert.match(src, /sous-traitant/);
  assert.match(src, /instructions documentées/);
  assert.match(src, /sous-traitants ultérieurs|Sous-traitants ultérieurs/);
  assert.match(src, /Violations de données/);
  assert.match(src, /Audits/);
  assert.match(src, /Restitution ou suppression/);
  assert.match(src, /articles 32 à 36/);
  assert.match(src, /sous-traitant ultérieur/);
  assert.match(src, /supprimer unitairement un contact|supprimer un contact/);
  assert.doesNotMatch(src, /n’est pas encore proposé|n'est pas encore proposé/);
  assert.doesNotMatch(src, /JUR\./);
  assert.doesNotMatch(src, /Hostinger/);
  assert.doesNotMatch(
    src,
    /aucune\s+interface de suppression en libre-service n’est proposée/,
  );
  assert.doesNotMatch(src, /À valider/);
  assert.doesNotMatch(src, /av-legal-callout/);
  assert.doesNotMatch(src, /06 45 57 67 02|0645576702|\+33645576702/);
});

test("CGV : rétractation, formulaire type, garanties numériques, sans ODR", () => {
  const src = read("app/cgv/page.jsx");
  assert.match(src, /Activations/);
  assert.match(src, /Recharges|top-up/i);
  assert.match(src, /9,49/);
  assert.match(src, /22,99/);
  assert.match(src, /44,99/);
  assert.match(src, /79,99/);
  assert.doesNotMatch(src, /9,99&nbsp;€ \/ 19,99/);
  assert.match(src, /o\.vatRegime/);
  assert.match(LEGAL_OPERATOR.vatRegime, /franchise/i);
  assert.match(src, /293/);
  assert.match(src, /TVA non applicable/);
  assert.match(src, /MODE TEST/);
  assert.match(src, /rétractation/i);
  assert.match(src, /Formulaire type de rétractation/);
  assert.match(src, /Rayez la mention inutile/);
  assert.match(src, /L224-25-12/);
  assert.match(src, /garantie légale de conformité/);
  assert.match(src, /n’est donc pas écarté|n'est donc pas écarté/);
  assert.match(src, /aucun médiateur/i);
  assert.match(src, /irréductibles du consommateur/);
  assert.match(src, /CURRENT_CGV_VERSION/);
  assert.match(src, /J&apos;ai lu et/);
  assert.match(src, /j&apos;accepte les Conditions générales de vente/);
  assert.match(src, /n’excluent pas automatiquement un/);
  assert.match(src, /Aucune case de/);
  assert.match(src, /o\.communicationEmail/);
  assert.match(src, /acheteurs particuliers/);
  assert.match(src, /obligation de/);
  assert.match(src, /paiement du prix total affiché/);
  assert.doesNotMatch(src, /press@avote\.app|hello@avote\.app|o\.pressEmail/);
  assert.doesNotMatch(src, /ec\.europa\.eu\/consumers\/odr/);
  assert.doesNotMatch(src, /plateforme européenne de règlement/);
  assert.match(src, /tel:\$\{o\.phoneTel\}/);
  assert.match(src, /o\.whatsappUrl/);
  assert.doesNotMatch(src, /À valider/);
  assert.doesNotMatch(src, /av-legal-callout/);
  assert.doesNotMatch(src, /06 45 57 67 02|0645576702|\+33645576702/);
});

test("Prestataires hors hébergement : OVHcloud et Meta", () => {
  assert.equal(LEGAL_OTHER_PROCESSORS.length, 2);
  const blob = LEGAL_OTHER_PROCESSORS.map(
    (p) => `${p.role} ${p.name} ${p.address} ${p.extra || ""}`,
  ).join(" | ");
  assert.match(blob, /OVHcloud|OVH SAS/);
  assert.match(blob, /Roubaix/);
  assert.match(blob, /Meta Platforms Ireland Limited/);
  assert.match(blob, /WhatsApp Business/);
  assert.match(blob, /Téléphonie professionnelle/);
  const mentions = read("app/mentions-legales/page.jsx");
  assert.match(mentions, /LEGAL_OTHER_PROCESSORS/);
  const privacy = read("app/politique-de-confidentialite/page.jsx");
  assert.match(privacy, /LEGAL_OTHER_PROCESSORS/);
  assert.match(privacy, /distincts des/);
});

test("Mentions hébergeurs : téléphone ou e-mail de contact", () => {
  const src = read("app/mentions-legales/page.jsx");
  assert.match(src, /p\.phone/);
  assert.match(src, /p\.email/);
  assert.match(src, /identification des hébergeurs/);
  const withContact = LEGAL_TECH_PROCESSORS.filter((p) => p.phone || p.email);
  assert.ok(withContact.length === LEGAL_TECH_PROCESSORS.length);
});

test("Shell légal + footer public branchés", () => {
  const shell = read("components/legal/LegalDocumentShell.jsx");
  assert.match(shell, /LandingHeader/);
  assert.match(shell, /PublicSiteFooter/);
  assert.match(shell, /marketingContentShellStyle/);
  assert.match(shell, /LEGAL_DOCUMENTS_UPDATED_AT/);
  assert.match(shell, /updatedAt/);
  assert.match(shell, /Dernière mise à jour/);
  const cgu = read("app/cgu/page.jsx");
  assert.match(cgu, /CGU_UPDATED_AT/);
  const cgv = read("app/cgv/page.jsx");
  assert.doesNotMatch(cgv, /CGU_UPDATED_AT/);
  assert.match(cgv, /CGV_UPDATED_AT/);
  // AV-290 — même largeur que pages marketing (pas de plafond interne type 46rem)
  assert.doesNotMatch(shell, /max-width:\s*46rem/);
  assert.match(shell, /\.av-legal-doc\s*\{[^}]*max-width:\s*none/s);

  const footer = read("components/landing/PublicSiteFooter.jsx");
  assert.match(footer, /LEGAL_NAV_ITEMS/);
  assert.match(footer, /HELP_FOOTER_ITEM/);
  assert.match(footer, /Aide et documents légaux/);
  assert.deepEqual(
    LEGAL_NAV_ITEMS.map((i) => i.href),
    [
      "/mentions-legales",
      "/politique-de-confidentialite",
      "/cgu",
      "/cgv",
    ],
  );

  const home = read("app/page.js");
  assert.match(home, /PublicSiteFooter/);
  assert.doesNotMatch(home, /© \{new Date\(\)\.getFullYear\(\)\} Avote/);

  const pricing = read("app/pricing/page.js");
  assert.match(pricing, /PublicSiteFooter/);

  const discover = read("components/discover/DiscoverPageClient.jsx");
  assert.match(discover, /PublicSiteFooter/);
});

test("Sitemap inclut les 4 documents légaux", () => {
  const sitemap = read("app/sitemap.js");
  assert.match(sitemap, /\/mentions-legales/);
  assert.match(sitemap, /\/politique-de-confidentialite/);
  assert.match(sitemap, /\/cgu/);
  assert.match(sitemap, /\/cgv/);
  assert.match(sitemap, /\/aide/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll legal Lot 6.1 checks passed");
