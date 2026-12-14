/**
 * V1A Lot 1 ter — hydratation (preuves corrigées), compteurs, 249 ISO, following.
 * Exécution : npm run test:account-espace-lot1-ter
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const {
  diagnoseResidenceCountriesIntlDivergence,
  ensureResidenceCountryOption,
  listResidenceCountriesFr,
  RESIDENCE_COUNTRY_COUNT,
} = await import(pathToFileURL(join(root, "lib/residenceCountries.js")).href);

const { ACCOUNT_NAV_ITEMS } = await import(
  pathToFileURL(join(root, "lib/accountNav.js")).href
);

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

test("FAIT : supportedValuesOf('region') invalide — pas une liste ICU client", () => {
  const diag = diagnoseResidenceCountriesIntlDivergence();
  assert.equal(diag.supportedValuesOfRegionValid, false);
  assert.ok(diag.supportedValuesOfError);
  assert.match(diag.supportedValuesOfError, /Invalid key/i);
  assert.equal(diag.legacyFallbackCount, 15);
  assert.equal(diag.staticCount, 249);
  assert.match(diag.note, /n’établit PAS une divergence|#195 pays/i);
});

test("#418 utilisateur : non reproduit via hypothèse pays #195 (preuve négative)", () => {
  // L’ancienne impl. retombe sur 15 codes SSR et client ; pas de preuve de HTML divergent.
  assert.throws(() => Intl.supportedValuesOf("region"), /Invalid key/);
  const panel = read("components/account/AccountPersonalInfoPanel.jsx");
  assert.doesNotMatch(panel, /suppressHydrationWarning/);
  assert.doesNotMatch(panel, /ssr:\s*false|dynamic\(/);
});

test("Autres candidats 1er rendu : dates après fetch ; pas de window au render shell/header", () => {
  const panel = read("components/account/AccountPersonalInfoPanel.jsx");
  assert.ok(panel.indexOf("toLocaleString") > panel.indexOf("if (!user)"));
  const purchases = read("components/account/AccountPurchasesPanel.jsx");
  assert.match(purchases, /payments == null/);
  const header = read("components/navigation/HeaderAuthCta.jsx");
  const shell = read("components/account/AccountShell.jsx");
  assert.doesNotMatch(header, /typeof window|localStorage|Date\(/);
  assert.doesNotMatch(shell, /typeof window|localStorage|Date\(/);
});

test("Liste runtime déterministe 249 (exigence produit), sans supportedValuesOf pour lister", () => {
  const lib = read("lib/residenceCountries.js");
  const data = read("lib/residenceCountriesData.js");
  assert.match(data, /RESIDENCE_COUNTRIES_FR/);
  const listFn = lib.slice(
    lib.indexOf("export function listResidenceCountriesFr"),
    lib.indexOf("export function ensureResidenceCountryOption"),
  );
  assert.doesNotMatch(listFn, /supportedValuesOf|DisplayNames/);
  assert.equal(listResidenceCountriesFr().length, RESIDENCE_COUNTRY_COUNT);
  assert.equal(RESIDENCE_COUNTRY_COUNT, 249);
});

test("249 codes ISO assignés, FR alpha, option vide, territoires, FR→France", () => {
  const list = listResidenceCountriesFr();
  assert.equal(list.length, 249);
  const codes = new Set(list.map((r) => r.code));
  assert.equal(codes.size, 249);
  assert.ok(list.every((r) => /^[A-Z]{2}$/.test(r.code)));
  assert.equal(list.find((r) => r.code === "FR")?.label, "France");
  for (const t of [
    "GF",
    "GP",
    "MQ",
    "RE",
    "YT",
    "PF",
    "NC",
    "PM",
    "WF",
    "BL",
    "MF",
    "TF",
  ]) {
    assert.ok(codes.has(t), `territoire manquant ${t}`);
  }
  for (let i = 1; i < list.length; i += 1) {
    const cmp = list[i - 1].label.localeCompare(list[i].label, "fr", {
      sensitivity: "base",
    });
    assert.ok(cmp <= 0, `${list[i - 1].label} / ${list[i].label}`);
  }
  const panel = read("components/account/AccountPersonalInfoPanel.jsx");
  assert.match(panel, /Pays de résidence \(facultatif\)/);
  assert.match(panel, /option value=""/);
  assert.ok(ensureResidenceCountryOption(list, "XZ").some((r) => r.code === "XZ"));
});

test("Compteurs : 3 colonnes 320–430, labels mobile, desktop inchangés", () => {
  const overview = read("app/admin/account/page.jsx");
  assert.match(overview, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(overview, /@media \(max-width: 430px\)/);
  assert.match(overview, /labelMobile="Activations"/);
  assert.match(overview, /labelMobile="Événements"/);
  assert.match(overview, /labelMobile="Profils"/);
  assert.match(overview, /Activations disponibles/);
  assert.match(overview, /Événements organisés/);
  assert.match(overview, /Profils organisateurs/);
  assert.equal((overview.match(/<StatCard/g) || []).length, 3);
});

test("Following : URL + API + header shell défaut + titre panneau", () => {
  const following = read("app/admin/following/page.jsx");
  assert.match(following, /<AccountShell>/);
  assert.doesNotMatch(
    following,
    /<AccountShell[\s\S]*title=["']Organisateurs suivis["']/,
  );
  assert.match(following, /ACCOUNT_CARD_TITLE[\s\S]*Organisateurs suivis/);
  assert.match(following, /\/me\/following/);
  assert.match(following, /Ne plus suivre/);
  const shell = read("components/account/AccountShell.jsx");
  assert.match(shell, /title = "Mon espace personnel"/);
  assert.match(
    shell,
    /subtitle = "Gérez votre compte et votre expérience AVOTE\."/,
  );
  assert.equal(
    ACCOUNT_NAV_ITEMS.find((i) => i.id === "following")?.href,
    "/admin/following",
  );
});

test("Rail mobile conservé ; Discover non modifié", () => {
  const shell = read("components/account/AccountShell.jsx");
  assert.match(shell, /useHorizontalScrollRail/);
  assert.match(shell, /account-mobile-chevron/);
  const discover = read("components/discover/DiscoverPageClient.jsx");
  assert.match(discover, /av-discover-themes-rail/);
  assert.doesNotMatch(discover, /useHorizontalScrollRail|AccountShell/);
});

test("Header / nav : icônes + anti-doublon e-mail", () => {
  const header = read("components/navigation/HeaderAuthCta.jsx");
  assert.match(header, /ACCOUNT_HEADER_MENU_ITEMS/);
  assert.match(header, /accountUserHasPersonName/);
  const overview = read("app/admin/account/page.jsx");
  assert.match(overview, /showEmailBesideName/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests account-espace Lot 1 ter OK");
