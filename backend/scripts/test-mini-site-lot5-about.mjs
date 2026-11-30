/**
 * Lot 5 — À propos (onglet + orga + partenaires max 5).
 * Exécution : node backend/scripts/test-mini-site-lot5-about.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  MAX_ABOUT_PARTNERS,
  normalizeAboutEmail,
  normalizeAboutHttpUrl,
  normalizeAboutSocialLinks,
  buildMinisiteAbout,
  aboutAdminFields,
} = require("../lib/miniSiteAbout.js");
const { miniSiteApiFields, MINI_SITE_AVAILABLE_OPTIONAL_FLAGS } = require(
  "../lib/miniSite.js",
);

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");
const migration = readFileSync(
  join(root, "prisma/migrations/20261130140000_minisite_lot5_about/migration.sql"),
  "utf8",
);
const server = readFileSync(join(root, "server.js"), "utf8");
const aboutLib = readFileSync(join(root, "lib/miniSiteAbout.js"), "utf8");
const protectedMedia = readFileSync(join(root, "lib/protectedMedia.js"), "utf8");

let failed = 0;
/** @param {string} name @param {() => void | Promise<void>} fn */
function test(name, fn) {
  return Promise.resolve()
    .then(() => fn())
    .then(() => {
      console.log(`ok — ${name}`);
    })
    .catch((e) => {
      failed += 1;
      console.error(`FAIL — ${name}`);
      console.error(e);
    });
}

await test("schéma + migration additive À propos / partenaires", () => {
  assert.match(schema, /aboutOrganizerName\s+String\?/);
  assert.match(schema, /model EventAboutPartner/);
  assert.match(migration, /aboutOrganizerName/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "EventAboutPartner"/);
  assert.doesNotMatch(migration, /DROP |DELETE FROM/i);
});

await test("onglet À propos disponible après Galerie", () => {
  assert.equal(MINI_SITE_AVAILABLE_OPTIONAL_FLAGS.has("miniSiteTabAbout"), true);
  assert.equal(MAX_ABOUT_PARTNERS, 5);
  const pub = miniSiteApiFields(
    {
      miniSiteTabResults: true,
      miniSiteTabJournal: true,
      miniSiteTabGallery: true,
      miniSiteTabAbout: true,
    },
    { allowOptionalTabs: false },
  );
  assert.deepEqual(
    pub.tabs.map((t) => t.id),
    [
      "accueil",
      "participer",
      "resultats",
      "journal",
      "galerie",
      "a-propos",
    ],
  );
});

await test("normalisation contact + réseaux", () => {
  assert.equal(normalizeAboutEmail("  a@b.co "), "a@b.co");
  assert.equal(normalizeAboutEmail("pas-un-mail"), undefined);
  assert.equal(normalizeAboutHttpUrl("https://avote.app"), "https://avote.app/");
  assert.equal(normalizeAboutHttpUrl("ftp://x"), undefined);
  const social = normalizeAboutSocialLinks([
    { network: "instagram", url: "https://instagram.com/x" },
    { network: "bad", url: "https://x.com" },
  ]);
  assert.equal(social, undefined);
  const ok = normalizeAboutSocialLinks([
    { network: "x", url: "https://x.com/avote" },
  ]);
  assert.equal(ok?.length, 1);
  assert.equal(ok?.[0].network, "x");
});

await test("buildMinisiteAbout : champs renseignés uniquement + max partenaires", () => {
  const payload = buildMinisiteAbout(
    {
      aboutOrganizerName: "  Orga  ",
      aboutBio: "",
      aboutWebsite: "https://orga.test",
      aboutEmail: null,
      aboutPhone: "  ",
      aboutSocialLinks: [{ network: "facebook", url: "https://fb.com/o" }],
      logoUrl: "https://cdn.test/logo.png",
    },
    [
      { id: "1", name: "P1", logoUrl: null, linkUrl: null, sortOrder: 0 },
      { id: "2", name: "  ", logoUrl: null, linkUrl: null, sortOrder: 1 },
    ],
    {
      slug: "fete",
      resolveLogoUrl: (u) => u || null,
      resolveMediaUrl: (u) => u || null,
    },
  );
  assert.equal(payload.enabled, true);
  assert.equal(payload.organizer.name, "Orga");
  assert.equal(payload.organizer.bio, null);
  assert.equal(payload.organizer.email, null);
  assert.equal(payload.organizer.phone, null);
  assert.equal(payload.organizer.website, "https://orga.test");
  assert.equal(payload.organizer.socialLinks.length, 1);
  assert.equal(payload.partners.length, 1);
  assert.equal(payload.partnerLimit, 5);
  const admin = aboutAdminFields({
    aboutOrganizerName: "Orga",
    aboutSocialLinks: [{ network: "x", url: "https://x.com/o" }],
  });
  assert.equal(admin.aboutOrganizerName, "Orga");
  assert.equal(admin.aboutSocialLinks.length, 1);
});

await test("server : route about + gate + CRUD partenaires + limite", () => {
  assert.match(server, /\/events\/slug\/:slug\/landing\/about/);
  assert.match(server, /MINISITE_ABOUT_DISABLED/);
  assert.match(server, /resolveMinisiteAboutAccess/);
  assert.match(server, /buildMinisiteAbout/);
  assert.match(server, /ABOUT_PARTNER_LIMIT/);
  assert.match(server, /landing\/about\/partners/);
  assert.match(server, /about_partner_logo/);
  assert.match(aboutLib, /MAX_ABOUT_PARTNERS\s*=\s*5/);
  assert.match(protectedMedia, /about_partner|aboutPartners/);
  assert.doesNotMatch(aboutLib, /user\.email|req\.user\.|prisma\.user|stripe|Stripe/i);
  assert.doesNotMatch(
    server,
    /aboutOrganizerName:\s*source\.user|aboutEmail:\s*.*user\.email/,
  );
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 5 À propos (backend) OK");
