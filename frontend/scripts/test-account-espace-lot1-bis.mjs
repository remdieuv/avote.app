/**
 * V1A Lot 1 bis — rail mobile, pays, following shell, achats, Discover intact.
 * Exécution : npm run test:account-espace-lot1-bis
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const { computeHorizontalScrollHints } = await import(
  pathToFileURL(join(root, "lib/horizontalScrollHints.js")).href
);
const {
  ensureResidenceCountryOption,
  listResidenceCountriesFr,
} = await import(pathToFileURL(join(root, "lib/residenceCountries.js")).href);
const {
  ACCOUNT_HEADER_MENU_ITEMS,
  ACCOUNT_NAV_ITEMS,
  accountUserHasPersonName,
} = await import(pathToFileURL(join(root, "lib/accountNav.js")).href);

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

test("icônes homogènes : map couvre nav + menu", () => {
  const icons = read("components/account/AccountNavIcons.jsx");
  assert.match(icons, /ACCOUNT_NAV_ICON_MAP/);
  for (const item of ACCOUNT_NAV_ITEMS) {
    assert.match(
      icons,
      new RegExp(`${item.iconId}:\\s*IconAccount`),
      `icone manquante nav ${item.id}`,
    );
  }
  for (const item of ACCOUNT_HEADER_MENU_ITEMS) {
    assert.match(
      icons,
      new RegExp(`${item.iconId}:\\s*IconAccount`),
      `icone manquante menu ${item.label}`,
    );
  }
  assert.match(icons, /IconAccountOverview/);
  assert.match(icons, /IconAccountFollowing/);
});

test("AccountShell : rail Discover-like (chevrons, scrollbar cachée, actif violet)", () => {
  const src = read("components/account/AccountShell.jsx");
  assert.match(src, /useHorizontalScrollRail/);
  assert.match(src, /account-mobile-rail/);
  assert.match(src, /account-mobile-chevron/);
  assert.match(src, /canScrollLeft/);
  assert.match(src, /canScrollRight/);
  assert.match(src, /scrollbar-width:\s*none/);
  assert.match(src, /::-webkit-scrollbar/);
  assert.match(src, /account-mobile-nav-link-active/);
  assert.match(src, /#5b21b6|#f5f3ff/);
  assert.match(src, /ACCOUNT_NAV_ICON_MAP/);
  assert.match(src, /overflow-x:\s*clip/);
  assert.doesNotMatch(src, /<select[\s>]/);
  assert.doesNotMatch(src, /av-discover-themes/);
});

test("computeHorizontalScrollHints : bords et pas de scroll", () => {
  assert.deepEqual(
    computeHorizontalScrollHints({
      scrollLeft: 0,
      scrollWidth: 100,
      clientWidth: 100,
    }),
    { canScrollLeft: false, canScrollRight: false },
  );
  assert.deepEqual(
    computeHorizontalScrollHints({
      scrollLeft: 0,
      scrollWidth: 400,
      clientWidth: 200,
    }),
    { canScrollLeft: false, canScrollRight: true },
  );
  assert.deepEqual(
    computeHorizontalScrollHints({
      scrollLeft: 180,
      scrollWidth: 400,
      clientWidth: 200,
    }),
    { canScrollLeft: true, canScrollRight: true },
  );
  assert.deepEqual(
    computeHorizontalScrollHints({
      scrollLeft: 200,
      scrollWidth: 400,
      clientWidth: 200,
    }),
    { canScrollLeft: true, canScrollRight: false },
  );
});

test("rail : restauration actif sans scrollIntoView page", () => {
  const hook = read("lib/useHorizontalScrollRail.js");
  assert.match(hook, /scrollTo\(/);
  assert.match(hook, /offsetLeft/);
  assert.doesNotMatch(hook, /scrollIntoView/);
});

test("pays : liste FR alpha, FR→France, option vide + compat code orphelin", () => {
  const list = listResidenceCountriesFr();
  assert.equal(list.length, 249);
  const fr = list.find((r) => r.code === "FR");
  assert.ok(fr);
  assert.equal(fr.label, "France");
  for (let i = 1; i < list.length; i += 1) {
    const cmp = list[i - 1].label.localeCompare(list[i].label, "fr", {
      sensitivity: "base",
    });
    assert.ok(cmp <= 0, `ordre alpha ${list[i - 1].label} / ${list[i].label}`);
  }
  const withXz = ensureResidenceCountryOption(list, "XZ");
  assert.ok(withXz.some((r) => r.code === "XZ"));
  assert.equal(ensureResidenceCountryOption(list, "").length, list.length);
  assert.equal(ensureResidenceCountryOption(list, "FRANCE").length, list.length);

  const panel = read("components/account/AccountPersonalInfoPanel.jsx");
  assert.match(panel, /Pays de résidence \(facultatif\)/);
  assert.match(panel, /<select/);
  assert.match(panel, /listResidenceCountriesFr/);
  assert.match(panel, /ensureResidenceCountryOption/);
  assert.match(panel, /option value=""/);
  assert.doesNotMatch(panel, /Pays \(code ISO/);
});

test("following : AccountShell + URL /admin/following + API inchangée", () => {
  const following = read("app/admin/following/page.jsx");
  assert.match(following, /AccountShell/);
  assert.match(following, /\/me\/following/);
  assert.match(following, /\/organizers\/\$\{encodeURIComponent\(slug\)\}\/follow/);
  assert.match(following, /Ne plus suivre/);
  assert.match(following, /Aucun organisateur suivi/);
  assert.doesNotMatch(following, /Abonnements|notification push|favoris/i);

  const nav = ACCOUNT_NAV_ITEMS.find((i) => i.id === "following");
  assert.equal(nav?.href, "/admin/following");
  const menu = ACCOUNT_HEADER_MENU_ITEMS.find((i) =>
    /suivis/i.test(i.label),
  );
  assert.equal(menu?.href, "/admin/following");
});

test("accueil + dropdown : pas de doublon e-mail sans nom", () => {
  assert.equal(accountUserHasPersonName({ email: "a@b.c" }), false);
  assert.equal(accountUserHasPersonName({ firstName: "Rémi" }), true);
  const overview = read("app/admin/account/page.jsx");
  assert.match(overview, /accountUserHasPersonName/);
  assert.match(overview, /showEmailBesideName/);
  const header = read("components/navigation/HeaderAuthCta.jsx");
  assert.match(header, /accountUserHasPersonName/);
  assert.match(header, /showEmailBesideName/);
  assert.match(header, /ACCOUNT_NAV_ICON_MAP/);
});

test("achats : copy exacte, métier intact", () => {
  const purchases = read("components/account/AccountPurchasesPanel.jsx");
  assert.match(
    purchases,
    /Retrouvez l'historique de vos achats et paiements\./,
  );
  assert.doesNotMatch(purchases, /factures PDF automatiques/);
  assert.match(purchases, /\/billing\/payments/);
  assert.doesNotMatch(purchases, /credits:\s*Math\.max\(1/);
});

test("liens directs nav : hrefs stables", () => {
  const expected = [
    ["/admin/account", "overview"],
    ["/admin/account/info", "info"],
    ["/admin/account/profiles", "profiles"],
    ["/admin/account/activations", "activations"],
    ["/admin/account/purchases", "purchases"],
    ["/admin/account/security", "security"],
    ["/admin/following", "following"],
  ];
  for (const [href, id] of expected) {
    const item = ACCOUNT_NAV_ITEMS.find((i) => i.id === id);
    assert.equal(item?.href, href);
  }
});

test("320–430 : garde-fous CSS automatisables (pas Computer Use)", () => {
  const shell = read("components/account/AccountShell.jsx");
  assert.match(shell, /@media \(max-width: 430px\)/);
  assert.match(shell, /overflow-x:\s*clip/);
  assert.match(shell, /min-width:\s*0/);
  assert.match(shell, /max-width:\s*10\.5rem|max-width:\s*12\.5rem/);
});

test("Discover : comportement thèmes non modifié par ce lot", () => {
  const discover = read("components/discover/DiscoverPageClient.jsx");
  assert.match(discover, /av-discover-themes-rail/);
  assert.match(discover, /themesCanScrollLeft/);
  assert.match(discover, /THEMES_MOBILE_MQ/);
  assert.doesNotMatch(discover, /useHorizontalScrollRail/);
  assert.doesNotMatch(discover, /AccountShell|account-mobile-rail/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests account-espace Lot 1 bis OK");
