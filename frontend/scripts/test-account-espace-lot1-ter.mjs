/**
 * V1A Lot 1 ter — hydratation #418, compteurs 320–430, 249 ISO, following header.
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

test("CAUSE #418 : divergence Intl SSR/Node vs client (preuve structurelle)", () => {
  const diag = diagnoseResidenceCountriesIntlDivergence();
  assert.equal(diag.component, "AccountPersonalInfoPanel");
  assert.match(diag.statePath, /useState/);
  assert.equal(diag.staticCount, 249);
  // Sur Node de CI/dev : supportedValuesOf("region") échoue → legacy 15 ≠ 249.
  assert.ok(diag.supportedValuesOfError, diag.reason);
  assert.equal(diag.legacyCount, 15);
  assert.equal(diag.divergesFromStatic, true);
  assert.match(diag.reason, /418/);

  // Preuve composant : initialiseur useState appelle listResidenceCountriesFr au 1er rendu.
  const panel = read("components/account/AccountPersonalInfoPanel.jsx");
  assert.match(panel, /useState\(\(\)\s*=>/);
  assert.match(panel, /listResidenceCountriesFr/);
  assert.match(panel, /data-testid="account-residence-country"/);
  // Pas de contournement interdit.
  assert.doesNotMatch(panel, /suppressHydrationWarning/);
  assert.doesNotMatch(panel, /ssr:\s*false|dynamic\(/);
});

test("FIX #418 : liste runtime déterministe (pas d’Intl.supportedValuesOf pour lister)", () => {
  const lib = read("lib/residenceCountries.js");
  const data = read("lib/residenceCountriesData.js");
  assert.match(data, /RESIDENCE_COUNTRIES_FR/);
  assert.match(lib, /RESIDENCE_COUNTRIES_FR/);
  // listResidenceCountriesFr ne recalcule pas via supportedValuesOf.
  assert.match(lib, /export function listResidenceCountriesFr/);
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
  const fr = list.find((r) => r.code === "FR");
  assert.equal(fr?.label, "France");
  // Territoires / DOM-COM / collectivité (assignés ISO).
  for (const t of ["GF", "GP", "MQ", "RE", "YT", "PF", "NC", "PM", "WF", "BL", "MF", "TF"]) {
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
  // Compat code historique hors liste.
  const withXz = ensureResidenceCountryOption(list, "XZ");
  assert.ok(withXz.some((r) => r.code === "XZ"));
  assert.equal(ensureResidenceCountryOption(list, "FR").length, 249);
});

test("Compteurs : 3 colonnes 320–430, labels mobile, desktop inchangés", () => {
  const overview = read("app/admin/account/page.jsx");
  assert.match(overview, /account-overview-stats/);
  assert.match(overview, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(overview, /@media \(max-width: 430px\)/);
  assert.match(overview, /labelMobile="Activations"/);
  assert.match(overview, /labelMobile="Événements"/);
  assert.match(overview, /labelMobile="Profils"/);
  assert.match(overview, /Activations disponibles/);
  assert.match(overview, /Événements organisés/);
  assert.match(overview, /Profils organisateurs/);
  assert.match(overview, /account-overview-stat-label-mobile/);
  assert.match(overview, /text-overflow:\s*ellipsis/);
  assert.match(overview, /minmax\(0,\s*1fr\)/);
  // Toujours 3 StatCard (même si données null → "—").
  const statCards = overview.match(/<StatCard/g) || [];
  assert.equal(statCards.length, 3);
  assert.match(overview, /activationsTotal == null \? "—"|activationsTotal == null \? '—'/);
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
  assert.match(following, /\/organizers\/\$\{encodeURIComponent\(slug\)\}\/follow/);
  assert.match(following, /Ne plus suivre/);
  const shell = read("components/account/AccountShell.jsx");
  assert.match(shell, /title = "Mon espace personnel"/);
  assert.match(
    shell,
    /subtitle = "Gérez votre compte et votre expérience AVOTE\."/,
  );
  const followingNav = ACCOUNT_NAV_ITEMS.find((i) => i.id === "following");
  assert.equal(followingNav?.href, "/admin/following");
});

test("Rail mobile conservé ; Discover non modifié", () => {
  const shell = read("components/account/AccountShell.jsx");
  assert.match(shell, /useHorizontalScrollRail/);
  assert.match(shell, /account-mobile-chevron/);
  assert.doesNotMatch(shell, /suppressHydrationWarning/);
  const discover = read("components/discover/DiscoverPageClient.jsx");
  assert.match(discover, /av-discover-themes-rail/);
  assert.doesNotMatch(discover, /useHorizontalScrollRail|AccountShell/);
});

test("Header / nav : icônes + anti-doublon e-mail inchangés", () => {
  const header = read("components/navigation/HeaderAuthCta.jsx");
  assert.match(header, /ACCOUNT_HEADER_MENU_ITEMS/);
  assert.match(header, /ACCOUNT_NAV_ICON_MAP/);
  assert.match(header, /accountUserHasPersonName/);
  assert.match(header, /showEmailBesideName/);
  const overview = read("app/admin/account/page.jsx");
  assert.match(overview, /accountUserHasPersonName/);
  assert.match(overview, /showEmailBesideName/);
});

test("Hors scope : pas de Stripe / Prisma / Discover themes change", () => {
  const diffFiles = [
    "lib/residenceCountries.js",
    "lib/residenceCountriesData.js",
    "app/admin/account/page.jsx",
    "app/admin/following/page.jsx",
    "components/account/AccountPersonalInfoPanel.jsx",
  ];
  for (const f of diffFiles) {
    const src = read(f);
    assert.doesNotMatch(src, /stripe|prisma\.|migrate/i);
  }
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests account-espace Lot 1 ter OK");
