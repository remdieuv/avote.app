/**
 * EE.2 — capacités publiques échanges + flag Accueil + injection onglet.
 * Exécution : node backend/scripts/test-exchanges-ee2-minisite.mjs
 *
 * Tests avec verrou ON = environnement isolé (mutation process.env locale).
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  isExchangesRuntimeEnabled,
  mapMiniSiteExchangesPublic,
  withExchangesMiniSiteTab,
} = require("../lib/eventComments.js");
const { miniSiteApiFields } = require("../lib/miniSite.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");
const migration = readFileSync(
  join(root, "prisma/migrations/20261217180000_ee2_minisite_latest_exchanges/migration.sql"),
  "utf8",
);
const server = readFileSync(join(root, "server.js"), "utf8");

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

await test("schéma + migration additive miniSiteShowLatestExchanges", () => {
  assert.match(
    schema,
    /miniSiteShowLatestExchanges\s+Boolean\s+@default\(false\)/,
  );
  assert.match(
    migration,
    /ADD COLUMN IF NOT EXISTS "miniSiteShowLatestExchanges"/,
  );
  assert.doesNotMatch(migration, /DROP COLUMN|DELETE FROM/i);
});

await test("verrou OFF : aucune capacité publique exposée", () => {
  const prev = process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  delete process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  assert.equal(isExchangesRuntimeEnabled(), false);
  const caps = mapMiniSiteExchangesPublic({
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "OPEN",
    miniSiteShowLatestExchanges: true,
  });
  assert.equal(caps, null);
  if (prev === undefined) delete process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  else process.env.AVOTE_EE1_EXCHANGES_ENABLED = prev;
});

await test("verrou ON isolé : capacités effectives + homeLatest", () => {
  const prev = process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  process.env.AVOTE_EE1_EXCHANGES_ENABLED = "true";
  assert.equal(isExchangesRuntimeEnabled(), true);

  const off = mapMiniSiteExchangesPublic({
    exchangesGeneralMode: "OFF",
    exchangesJournalMode: "OFF",
    miniSiteShowLatestExchanges: true,
  });
  assert.equal(off?.available, true);
  assert.equal(off?.general, null);
  assert.equal(off?.journal, null);
  assert.equal(off?.homeLatest, false);

  const open = mapMiniSiteExchangesPublic({
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "CLOSED",
    miniSiteShowLatestExchanges: true,
  });
  assert.deepEqual(open?.general, { status: "open" });
  assert.deepEqual(open?.journal, { status: "closed" });
  assert.equal(open?.homeLatest, true);

  const homeOff = mapMiniSiteExchangesPublic({
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "OPEN",
    miniSiteShowLatestExchanges: false,
  });
  assert.equal(homeOff?.homeLatest, false);

  if (prev === undefined) delete process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  else process.env.AVOTE_EE1_EXCHANGES_ENABLED = prev;
});

await test("onglet Échanges après Journal / avant À propos", () => {
  const base = miniSiteApiFields(
    {
      miniSiteTabResults: true,
      miniSiteTabJournal: true,
      miniSiteTabGallery: true,
      miniSiteTabAbout: true,
    },
    { allowOptionalTabs: false },
  );
  const withTab = withExchangesMiniSiteTab(base.tabs, {
    available: true,
    general: { status: "open" },
    journal: null,
    homeLatest: false,
  });
  const ids = withTab.map((t) => t.id);
  assert.ok(ids.includes("echanges"));
  const j = ids.indexOf("journal");
  const e = ids.indexOf("echanges");
  const a = ids.indexOf("a-propos");
  assert.ok(j >= 0 && e === j + 1);
  assert.ok(a < 0 || e < a);

  const noTab = withExchangesMiniSiteTab(base.tabs, null);
  assert.ok(!noTab.some((t) => t.id === "echanges"));

  const generalOff = withExchangesMiniSiteTab(base.tabs, {
    available: true,
    general: null,
    journal: { status: "open" },
    homeLatest: false,
  });
  assert.ok(!generalOff.some((t) => t.id === "echanges"));
});

await test("landing branche mapMiniSiteExchangesPublic + withExchangesMiniSiteTab", () => {
  assert.match(server, /mapMiniSiteExchangesPublic/);
  assert.match(server, /withExchangesMiniSiteTab/);
  assert.doesNotMatch(
    server,
    /AVOTE_EE1_EXCHANGES_ENABLED.*landing|landing.*AVOTE_EE1_EXCHANGES_ENABLED/,
  );
});

await test("listRootComments expose variant latest (sans pin)", () => {
  const lib = readFileSync(
    join(root, "lib/eventComments.js"),
    "utf8",
  );
  assert.match(lib, /variant === "latest"/);
  assert.match(lib, /limitCap = variant === "latest" \? 3/);
  const routes = readFileSync(
    join(root, "lib/eventCommentsRoutes.js"),
    "utf8",
  );
  assert.match(routes, /targetCommentsClosed/);
  assert.match(routes, /variant === "latest"/);
});

await test("capacités : pas de nom de variable d’env dans le JSON public", () => {
  const prev = process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  process.env.AVOTE_EE1_EXCHANGES_ENABLED = "true";
  const caps = mapMiniSiteExchangesPublic({
    exchangesGeneralMode: "OPEN",
    exchangesJournalMode: "OPEN",
    miniSiteShowLatestExchanges: false,
  });
  const json = JSON.stringify(caps);
  assert.doesNotMatch(json, /AVOTE_EE1_EXCHANGES_ENABLED/);
  assert.doesNotMatch(json, /runtime/i);
  assert.doesNotMatch(json, /verrou/i);
  if (prev === undefined) delete process.env.AVOTE_EE1_EXCHANGES_ENABLED;
  else process.env.AVOTE_EE1_EXCHANGES_ENABLED = prev;
});

if (failed > 0) {
  console.error(`\n${failed} test(s) EE.2 backend en échec`);
  process.exit(1);
}
console.log("\nTous les tests EE.2 mini-site backend OK");
