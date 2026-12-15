/**
 * V1A Lot 2 — OrganizerProfile : catégories, unicité, slug alias, snapshots, publicité.
 * Exécution : node scripts/test-organizer-profiles-lot2.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));
const {
  PROFILE_TYPES,
  ORGANIZATION_CATEGORIES,
  ORGANIZATION_CATEGORY_LABELS_FR,
  parseProfileType,
  parseOrganizationCategory,
  normalizeDisplayName,
  normalizeProfileSlug,
  normalizePublicEmail,
  normalizePublicPhone,
  normalizeProfileCity,
  normalizeProfileSocialLinks,
  slugifyDisplayName,
  isProfilePubliclyVisible,
  mapOwnerProfileJson,
  mapPublicProfileJson,
  mapDiscoverOrganizerCard,
  buildEventAboutSnapshotFromProfile,
  parseOptionalProfileFields,
} = require("../lib/organizerProfiles.js");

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

const NOW = new Date("2026-12-14T12:00:00.000Z");

test("migration SQL Lot 2 additive", () => {
  const mig = path.join(
    root,
    "prisma/migrations/20261214200000_organizer_profiles_lot2/migration.sql",
  );
  const sql = fs.readFileSync(mig, "utf8");
  assert.match(sql, /OrganizerOrganizationCategory/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "organizationCategory"/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "publicEmail"/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "publicPhone"/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "city"/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "countryCode"/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS "socialLinks"/);
  assert.match(sql, /OrganizerProfileSlugAlias/);
  assert.match(sql, /OrganizerProfile_ownerUserId_personal_unique/);
  assert.match(sql, /plusieurs profils PERSONAL/);
  assert.match(sql, /dup_owners/);
  assert.doesNotMatch(sql, /DROP\s+COLUMN/i);
  assert.doesNotMatch(sql, /DROP\s+TABLE/i);
});

test("schema.prisma Lot 2", () => {
  const src = fs.readFileSync(
    path.join(root, "prisma/schema.prisma"),
    "utf8",
  );
  assert.match(src, /enum OrganizerOrganizationCategory/);
  assert.match(src, /LOCAL_AUTHORITY/);
  assert.match(src, /CONTENT_CREATOR/);
  assert.match(src, /organizationCategory\s+OrganizerOrganizationCategory\?/);
  assert.match(src, /publicEmail\s+String\?/);
  assert.match(src, /model OrganizerProfileSlugAlias/);
  assert.match(src, /slugAliases OrganizerProfileSlugAlias\[\]/);
});

test("catégories organisation FR + parse", () => {
  assert.equal(parseOrganizationCategory("entreprise"), "COMPANY");
  assert.equal(parseOrganizationCategory("ASSOCIATION"), "ASSOCIATION");
  assert.equal(
    parseOrganizationCategory("collectivite_territoriale"),
    "LOCAL_AUTHORITY",
  );
  assert.equal(parseOrganizationCategory("media"), "MEDIA");
  assert.equal(parseOrganizationCategory("autre"), "OTHER");
  assert.equal(parseOrganizationCategory("nope"), undefined);
  assert.equal(parseOrganizationCategory(null), null);
  assert.equal(
    ORGANIZATION_CATEGORY_LABELS_FR.LOCAL_AUTHORITY,
    "Collectivité territoriale",
  );
  assert.ok(ORGANIZATION_CATEGORIES.CONTENT_CREATOR);
});

test("types PERSONAL / ORGANIZATION non reclassés", () => {
  assert.equal(parseProfileType("personal"), PROFILE_TYPES.PERSONAL);
  assert.equal(parseProfileType("organization"), PROFILE_TYPES.ORGANIZATION);
  assert.equal(parseProfileType("PARTICULIER"), PROFILE_TYPES.PERSONAL);
  assert.notEqual(PROFILE_TYPES.PERSONAL, PROFILE_TYPES.ORGANIZATION);
});

test("slug contrôlé : normalisation", () => {
  assert.equal(normalizeProfileSlug("Studio-Nord"), "studio-nord");
  assert.equal(normalizeProfileSlug("bad slug!!"), undefined);
  assert.equal(normalizeProfileSlug(""), null);
  assert.equal(slugifyDisplayName("Café & Co"), "cafe-co");
});

test("contacts publics / ville / réseaux", () => {
  assert.equal(normalizePublicEmail("orga@example.fr"), "orga@example.fr");
  assert.equal(normalizePublicEmail("pas-un-mail"), undefined);
  assert.equal(normalizePublicPhone("+33 6 12 34 56 78"), "+33 6 12 34 56 78");
  assert.equal(normalizeProfileCity("  Lyon  "), "Lyon");
  const socials = normalizeProfileSocialLinks([
    { network: "instagram", url: "https://instagram.com/x" },
  ]);
  assert.equal(socials?.[0]?.network, "instagram");
  assert.equal(
    normalizeProfileSocialLinks([{ network: "myspace", url: "https://x" }]),
    undefined,
  );
});

test("parseOptionalProfileFields : catégorie orga requise", () => {
  const missing = parseOptionalProfileFields(
    { bio: "x" },
    { isOrganization: true, requireOrganizationCategory: true },
  );
  assert.equal(missing.ok, false);
  assert.equal(missing.code, "ORGANIZATION_CATEGORY_REQUIRED");

  const ok = parseOptionalProfileFields(
    {
      organizationCategory: "ASSOCIATION",
      publicEmail: "a@b.co",
      city: "Nantes",
      countryCode: "fr",
    },
    { isOrganization: true },
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.data.organizationCategory, "ASSOCIATION");
  assert.equal(ok.data.countryCode, "FR");
  assert.equal(ok.data.publicEmail, "a@b.co");
});

test("mapPublicProfileJson : pas d’adresse privée / owner", () => {
  const profile = {
    id: "p1",
    type: "ORGANIZATION",
    slug: "mairie-demo",
    displayName: "Mairie Démo",
    bio: "Bio",
    imageUrl: null,
    websiteUrl: "https://mairie.example",
    organizationCategory: "LOCAL_AUTHORITY",
    publicEmail: "contact@mairie.example",
    publicPhone: "+33100000000",
    city: "Nantes",
    countryCode: "FR",
    socialLinks: [{ network: "x", url: "https://x.com/mairie" }],
    isPublic: true,
    ownerUserId: "u-secret",
    // champs compte / privés absents du mapper public
    streetAddress: "12 rue secrète",
    createdAt: NOW,
    updatedAt: NOW,
  };
  const pub = mapPublicProfileJson(profile);
  assert.equal(pub.organizationCategory, "LOCAL_AUTHORITY");
  assert.equal(pub.organizationCategoryLabel, "Collectivité territoriale");
  assert.equal(pub.publicEmail, "contact@mairie.example");
  assert.equal(pub.city, "Nantes");
  assert.equal(pub.countryCode, "FR");
  assert.equal(pub.ownerUserId, undefined);
  assert.equal(pub.streetAddress, undefined);
  assert.equal(pub.email, undefined);

  const owner = mapOwnerProfileJson(profile);
  assert.equal(owner.isPublic, true);
  assert.equal(owner.publicPhone, "+33100000000");
});

test("profil privé hors Discover / page", () => {
  const privateP = {
    id: "p2",
    type: "PERSONAL",
    slug: "alex",
    displayName: "Alex",
    isPublic: false,
    imageUrl: null,
  };
  assert.equal(isProfilePubliclyVisible(privateP), false);
  assert.equal(mapDiscoverOrganizerCard(privateP), null);
});

test("snapshot mini-site : préremplit champs vides seulement", () => {
  const profile = {
    type: "ORGANIZATION",
    displayName: "Studio Nord",
    bio: "Présentation studio",
    websiteUrl: "https://studio.example",
    publicEmail: "hello@studio.example",
    publicPhone: "+33600000000",
    imageUrl: "https://cdn.example/logo.png",
    socialLinks: [{ network: "linkedin", url: "https://linkedin.com/co/x" }],
  };
  const emptyEvent = {
    aboutOrganizerName: null,
    aboutBio: null,
    aboutWebsite: null,
    aboutEmail: null,
    aboutPhone: null,
    aboutSocialLinks: null,
    logoUrl: null,
    miniSiteTabAbout: false,
  };
  const snap = buildEventAboutSnapshotFromProfile(profile, emptyEvent, {
    onlyEmpty: true,
  });
  assert.equal(snap.aboutOrganizerName, "Studio Nord");
  assert.equal(snap.aboutBio, "Présentation studio");
  assert.equal(snap.aboutWebsite, "https://studio.example/");
  assert.equal(snap.aboutEmail, "hello@studio.example");
  assert.equal(snap.logoUrl, "https://cdn.example/logo.png");
  assert.equal(snap.miniSiteTabAbout, true);
  assert.ok(Array.isArray(snap.aboutSocialLinks));

  const historical = {
    aboutOrganizerName: "Ancien nom event",
    aboutBio: "Bio figée",
    aboutWebsite: "https://old.example",
    aboutEmail: "old@example",
    aboutPhone: "01",
    aboutSocialLinks: [{ network: "x", url: "https://x.com/old" }],
    logoUrl: "https://cdn.example/old.png",
    miniSiteTabAbout: true,
  };
  const noOverwrite = buildEventAboutSnapshotFromProfile(
    profile,
    historical,
    { onlyEmpty: true },
  );
  assert.equal(Object.keys(noOverwrite).length, 0);

  const force = buildEventAboutSnapshotFromProfile(profile, historical, {
    onlyEmpty: false,
  });
  assert.equal(force.aboutOrganizerName, "Studio Nord");
});

test("données historiques : displayName refuse e-mail", () => {
  assert.equal(normalizeDisplayName("user@avote.app"), undefined);
  assert.equal(normalizeDisplayName("Studio Nord"), "Studio Nord");
});

test("server.js : verrou PERSONAL + alias + snapshot création + DELETE image", () => {
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(server, /pg_advisory_xact_lock/);
  assert.match(server, /organizer-personal:/);
  assert.match(server, /PERSONAL_PROFILE_EXISTS/);
  assert.match(server, /changeProfileSlugPreservingAlias/);
  assert.match(server, /findProfileBySlugOrAliasOrId/);
  assert.match(server, /resolveOrganizerSnapshotForEventCreate/);
  assert.match(server, /buildEventAboutSnapshotFromProfile/);
  assert.doesNotMatch(server, /applyOrganizerAboutSnapshot/);
  assert.match(server, /app\.delete\(\s*"\/me\/profiles\/:profileId\/image"/);
  assert.match(server, /PROFILE_TYPE_IMMUTABLE/);
  // Sécurité Lots 5 / live non retirés
  assert.match(server, /authTokenVersion|EmailActionToken|SecurityActivity/);
});

test("frontend : catégories + snapshot create-only + panel", () => {
  const cats = fs.readFileSync(
    path.join(root, "../frontend/lib/organizerProfileCategories.js"),
    "utf8",
  );
  assert.match(cats, /Collectivité territoriale/);
  assert.match(cats, /Créateur de contenu/);

  const meta = fs.readFileSync(
    path.join(root, "../frontend/lib/eventDiscoverMeta.js"),
    "utf8",
  );
  assert.doesNotMatch(meta, /applyOrganizerAboutSnapshot:\s*true/);

  const createPage = fs.readFileSync(
    path.join(root, "../frontend/app/admin/page.js"),
    "utf8",
  );
  assert.match(createPage, /organizerProfileId:\s*createOrganizerProfileId/);

  const panel = fs.readFileSync(
    path.join(
      root,
      "../frontend/components/admin/OrganizerProfilesPanel.jsx",
    ),
    "utf8",
  );
  assert.match(panel, /organizationCategory/);
  assert.match(panel, /publicEmail/);
  assert.match(panel, /Supprimer l’image|Supprimer l'image/);
  assert.match(panel, /listResidenceCountriesFr/);

  const page = fs.readFileSync(
    path.join(root, "../frontend/app/organizers/[slug]/page.jsx"),
    "utf8",
  );
  assert.match(page, /publicEmail/);
  assert.match(page, /socialLinks/);
  assert.doesNotMatch(page, /streetAddress|adresse privée/i);

  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(server, /resolveDiscoverCategory/);
  assert.match(server, /isLiveConsumed:\s*Boolean\(e\.isLiveConsumed\)/);
  assert.match(server, /discoverCategory/);

});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests organizer-profiles Lot 2 OK");
