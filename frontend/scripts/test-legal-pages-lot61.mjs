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
  LEGAL_NAV_ITEMS,
  LEGAL_OPERATOR,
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
  assert.equal(LEGAL_OPERATOR.siteUrl, "https://www.avote.app");
  assert.equal(LEGAL_OPERATOR.publicationDirector, "Rémi DUVAL");
  assert.match(LEGAL_OPERATOR.vatRegime, /franchise/i);
  assert.ok(LEGAL_DOCUMENTS_UPDATED_AT.length > 0);
  assert.equal(LEGAL_NAV_ITEMS.length, 4);
  assert.ok(LEGAL_TECH_PROCESSORS.length >= 5);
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
  assert.match(src, /Directeur de la publication/);
  assert.doesNotMatch(src, /À valider/);
  assert.doesNotMatch(src, /av-legal-callout/);
});

test("Politique confidentialité : traitements réels + pas de DPO inventé", () => {
  const src = read("app/politique-de-confidentialite/page.jsx");
  assert.match(src, /voterSessionId/);
  assert.match(src, /organisateur/);
  assert.match(src, /avote_token/);
  assert.match(src, /Aucun délégué à la protection des données/);
  assert.match(src, /Durée de conservation/);
  assert.match(src, /CNIL/);
  assert.doesNotMatch(src, /À valider/);
  assert.doesNotMatch(src, /av-legal-callout/);
});

test("CGU : comptes, événements, anonymat, responsabilités", () => {
  const src = read("app/cgu/page.jsx");
  assert.match(src, /visibilité/);
  assert.match(src, /Discover/);
  assert.match(src, /pseudonyme/);
  assert.match(src, /Responsabilité de l’organisateur|Responsabilité de l'organisateur/);
  assert.match(src, /Aucun plafond contractuel/);
  assert.doesNotMatch(src, /À valider/);
  assert.doesNotMatch(src, /av-legal-callout/);
});

test("CGV : packs, franchise TVA, Stripe TEST, rétractation, médiateur non désigné", () => {
  const src = read("app/cgv/page.jsx");
  assert.match(src, /Activations/);
  assert.match(src, /Recharges|top-up/i);
  assert.match(src, /o\.vatRegime/);
  assert.match(LEGAL_OPERATOR.vatRegime, /franchise/i);
  assert.match(src, /293/);
  assert.match(src, /TVA non applicable/);
  assert.match(src, /MODE TEST/);
  assert.match(src, /rétractation/i);
  assert.match(src, /n’est donc pas écarté|n'est donc pas écarté/);
  assert.match(src, /aucun médiateur/i);
  assert.doesNotMatch(src, /À valider/);
  assert.doesNotMatch(src, /av-legal-callout/);
});

test("Shell légal + footer public branchés", () => {
  const shell = read("components/legal/LegalDocumentShell.jsx");
  assert.match(shell, /LandingHeader/);
  assert.match(shell, /PublicSiteFooter/);
  assert.match(shell, /LEGAL_DOCUMENTS_UPDATED_AT/);
  assert.match(shell, /Dernière mise à jour/);

  const footer = read("components/landing/PublicSiteFooter.jsx");
  assert.match(footer, /LEGAL_NAV_ITEMS/);
  assert.match(footer, /Documents légaux/);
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
});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll legal Lot 6.1 checks passed");
