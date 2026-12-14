/**
 * V1A Lot 1 ter — preuves hydratation (algo #195 + sondes structurelles).
 * Exécution : node scripts/test-account-hydration-lot1-ter.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const accountNav = await import(
  pathToFileURL(join(root, "lib/accountNav.js")).href
);

let failed = 0;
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

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

/** Algo exact fusionné #195 (commit 88b513f) listResidenceCountriesFr. */
function legacyListResidenceCountriesFr195() {
  /** @type {string[]} */
  let codes = [];
  try {
    if (
      typeof Intl !== "undefined" &&
      typeof Intl.supportedValuesOf === "function"
    ) {
      codes = Intl.supportedValuesOf("region").filter(
        (c) => typeof c === "string" && /^[A-Z]{2}$/.test(c),
      );
    }
  } catch {
    codes = [];
  }
  if (codes.length === 0) {
    codes = [
      "AT",
      "BE",
      "CA",
      "CH",
      "DE",
      "ES",
      "FR",
      "GB",
      "IE",
      "IT",
      "LU",
      "MC",
      "NL",
      "PT",
      "US",
    ];
  }
  let display = null;
  try {
    display = new Intl.DisplayNames(["fr"], { type: "region" });
  } catch {
    display = null;
  }
  const rows = codes
    .map((code) => {
      let label =
        display && typeof display.of === "function" ? display.of(code) : null;
      if (!label || label === code) {
        if (code === "FR") label = "France";
        else label = code;
      }
      if (code === "FR") label = "France";
      return { code, label };
    })
    .filter((r) => Boolean(r.label));
  rows.sort((a, b) =>
    a.label.localeCompare(b.label, "fr", { sensitivity: "base" }),
  );
  return rows;
}

function selectHtml(rows) {
  return (
    `<select data-testid="account-residence-country">` +
    `<option value="">—</option>` +
    rows.map((r) => `<option value="${r.code}">${r.label}</option>`).join("") +
    `</select>`
  );
}

test("ECMA-402 Node : supportedValuesOf('region') invalide", () => {
  assert.throws(() => Intl.supportedValuesOf("region"), /Invalid key/);
});

test("#195 : region invalide → fallback 15 (pas une liste ICU large)", () => {
  const rows = legacyListResidenceCountriesFr195();
  assert.equal(rows.length, 15);
  assert.equal(rows.find((r) => r.code === "FR")?.label, "France");
});

test("#195 : HTML select stable (double exécution même runtime)", () => {
  const a = selectHtml(legacyListResidenceCountriesFr195());
  const b = selectHtml(legacyListResidenceCountriesFr195());
  assert.equal(a, b);
  assert.equal((a.match(/<option /g) || []).length, 16);
});

test("Conclusion : #195 pays n’explique PAS à lui seul un #418 SSR≠client", () => {
  // Preuve négative sur ce point : même algo, même cardinalité, labels DisplayNames
  // pour les 15 codes — la divergence « ICU large vs fallback » est fausse car
  // supportedValuesOf('region') est invalide côté navigateur aussi (sonde Chrome séparée).
  const rows = legacyListResidenceCountriesFr195();
  assert.equal(rows.length, 15);
  assert.ok(
    !rows.some((r) => r.label === r.code && r.code !== "ZZ"),
    "labels FR résolus via DisplayNames",
  );
});

test("usePathname null : divergence d’actif possible hors /admin/account", () => {
  const { isAccountNavActive, ACCOUNT_NAV_ITEMS } = accountNav;
  const overview = ACCOUNT_NAV_ITEMS.find((i) => i.id === "overview");
  const info = ACCOUNT_NAV_ITEMS.find((i) => i.id === "info");
  const ssrFallback = "/admin/account"; // AccountShell: usePathname() || "/admin/account"
  assert.equal(isAccountNavActive(ssrFallback, overview), true);
  assert.equal(isAccountNavActive("/admin/account/info", overview), false);
  assert.equal(isAccountNavActive("/admin/account/info", info), true);
  // Sur /admin/account exact, fallback === client → pas de mismatch d’actif
  assert.equal(isAccountNavActive("/admin/account", overview), true);
});

test("Dates infos : toLocaleString après early-return !user (pas 1er rendu)", () => {
  const panel = read("components/account/AccountPersonalInfoPanel.jsx");
  const loadIdx = panel.indexOf("if (!user)");
  const dateIdx = panel.indexOf("toLocaleString");
  assert.ok(loadIdx > 0 && dateIdx > loadIdx);
});

test("Purchases : toLocaleDateString après chargement payments", () => {
  const src = read("components/account/AccountPurchasesPanel.jsx");
  assert.match(src, /payments == null/);
  assert.match(src, /toLocaleDateString/);
});

test("HeaderAuthCta / AccountShell : pas de window/Date au rendu", () => {
  const header = read("components/navigation/HeaderAuthCta.jsx");
  const shell = read("components/account/AccountShell.jsx");
  assert.doesNotMatch(header, /typeof window|localStorage|toLocaleString|Date\(/);
  assert.doesNotMatch(shell, /typeof window|localStorage|toLocaleString|Date\(/);
});

test("Pas de suppressHydrationWarning / ssr:false sur account", () => {
  for (const f of [
    "components/account/AccountPersonalInfoPanel.jsx",
    "components/account/AccountShell.jsx",
    "app/admin/account/page.jsx",
  ]) {
    const src = read(f);
    assert.doesNotMatch(src, /suppressHydrationWarning/);
    assert.doesNotMatch(src, /ssr:\s*false/);
  }
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nOK — hydratation Lot 1 ter (preuves structurelles)");
