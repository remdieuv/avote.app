/**
 * V1A Lot 3 — modèles d’événements réutilisables.
 * Exécution : node scripts/test-event-templates-lot3.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));
const {
  TEMPLATE_SETTING_KEYS,
  sanitizeTemplateSettings,
  extractSettingsFromEvent,
  settingsToEventCreateData,
  mapEventTemplateJson,
} = require("../lib/eventTemplates.js");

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

test("migration SQL Lot 3 additive", () => {
  const mig = path.join(
    root,
    "prisma/migrations/20261215100000_event_templates_lot3/migration.sql",
  );
  const sql = fs.readFileSync(mig, "utf8");
  assert.match(sql, /CREATE TABLE "EventTemplate"/);
  assert.match(sql, /"ownerUserId"/);
  assert.match(sql, /"organizerProfileId"/);
  assert.match(sql, /"isDefault"/);
  assert.match(sql, /"settings" JSONB/);
  assert.match(sql, /EventTemplate_ownerUserId_fkey/);
  assert.match(sql, /ON DELETE SET NULL/);
  assert.doesNotMatch(sql, /DROP\s+COLUMN/i);
  assert.doesNotMatch(sql, /DROP\s+TABLE/i);
  assert.doesNotMatch(sql, /ALTER TABLE "Event"/i);
});

test("schema.prisma EventTemplate + relations", () => {
  const src = fs.readFileSync(
    path.join(root, "prisma/schema.prisma"),
    "utf8",
  );
  assert.match(src, /model EventTemplate/);
  assert.match(src, /eventTemplates\s+EventTemplate\[\]/);
  assert.match(src, /isDefault\s+Boolean\s+@default\(false\)/);
  assert.match(src, /settings\s+Json/);
  assert.match(src, /organizerProfile\s+OrganizerProfile\?/);
  const modelBlock = src.match(
    /model EventTemplate \{[\s\S]*?\n\}/,
  )?.[0];
  assert.ok(modelBlock, "bloc model EventTemplate");
  assert.doesNotMatch(modelBlock, /\beventId\b/);
});

test("whitelist : salle + mini-site, exclus dates/photos/votes", () => {
  assert.ok(TEMPLATE_SETTING_KEYS.includes("logoUrl"));
  assert.ok(TEMPLATE_SETTING_KEYS.includes("primaryColor"));
  assert.ok(TEMPLATE_SETTING_KEYS.includes("themeMode"));
  assert.ok(TEMPLATE_SETTING_KEYS.includes("landingCoverUrl"));
  assert.ok(TEMPLATE_SETTING_KEYS.includes("aboutOrganizerName"));
  assert.ok(TEMPLATE_SETTING_KEYS.includes("aboutSocialLinks"));
  assert.ok(TEMPLATE_SETTING_KEYS.includes("miniSiteTabAbout"));
  assert.ok(!TEMPLATE_SETTING_KEYS.includes("landingEventDate"));
  assert.ok(!TEMPLATE_SETTING_KEYS.includes("landingEventVenue"));
  assert.ok(!TEMPLATE_SETTING_KEYS.includes("landingEventHours"));
  assert.ok(!TEMPLATE_SETTING_KEYS.includes("landingIntroPhotoIds"));
  assert.ok(!TEMPLATE_SETTING_KEYS.includes("landingThanksPhotoIds"));
  assert.ok(!TEMPLATE_SETTING_KEYS.includes("startsAt"));
  assert.ok(!TEMPLATE_SETTING_KEYS.includes("city"));
  assert.ok(!TEMPLATE_SETTING_KEYS.includes("slug"));
  assert.ok(!TEMPLATE_SETTING_KEYS.includes("qr"));
});

test("sanitizeTemplateSettings : garde whitelist, ignore le reste", () => {
  const out = sanitizeTemplateSettings({
    logoUrl: " https://cdn.example/logo.png ",
    primaryColor: "#7c3aed",
    themeMode: "DARK",
    backgroundOverlayStrength: "medium",
    landingEnabled: 1,
    aboutSocialLinks: [
      { network: " Instagram ", url: " https://instagram.com/x " },
      { network: "x", url: "" },
      { network: "", url: "https://noop" },
    ],
    landingEventDate: "2026-01-01",
    landingIntroPhotoIds: ["p1"],
    startsAt: "2026-01-01T10:00:00.000Z",
    votes: 99,
    participants: ["a"],
    unknownField: "nope",
    roomBackgroundColor: "not-a-color",
  });
  assert.equal(out.logoUrl, "https://cdn.example/logo.png");
  assert.equal(out.primaryColor, "#7c3aed");
  assert.equal(out.themeMode, "dark");
  assert.equal(out.backgroundOverlayStrength, "medium");
  assert.equal(out.landingEnabled, true);
  assert.deepEqual(out.aboutSocialLinks, [
    { network: "instagram", url: "https://instagram.com/x" },
  ]);
  assert.equal(out.landingEventDate, undefined);
  assert.equal(out.landingIntroPhotoIds, undefined);
  assert.equal(out.startsAt, undefined);
  assert.equal(out.votes, undefined);
  assert.equal(out.unknownField, undefined);
  assert.equal(out.roomBackgroundColor, undefined);
});

test("extractSettingsFromEvent + settingsToEventCreateData", () => {
  const event = {
    title: "Soirée live",
    slug: "soiree-live",
    logoUrl: "https://cdn.example/a.png",
    primaryColor: "#112233",
    themeMode: "light",
    aboutBio: " Bio orga ",
    landingEventDate: "ne pas copier",
    landingIntroPhotoIds: ["x"],
    startsAt: new Date(),
  };
  const extracted = extractSettingsFromEvent(event);
  assert.equal(extracted.logoUrl, "https://cdn.example/a.png");
  assert.equal(extracted.primaryColor, "#112233");
  assert.equal(extracted.themeMode, "light");
  assert.equal(extracted.aboutBio, "Bio orga");
  assert.equal(extracted.landingEventDate, undefined);
  assert.equal(extracted.title, undefined);
  assert.equal(extracted.slug, undefined);

  const createData = settingsToEventCreateData(extracted);
  assert.deepEqual(createData, extracted);
});

test("mapEventTemplateJson : forme API", () => {
  const row = {
    id: "tpl1",
    name: "Concert",
    organizerProfileId: "prof1",
    isDefault: true,
    settings: { logoUrl: "https://x", primaryColor: "#abcdef" },
    createdAt: new Date("2026-12-15T09:00:00.000Z"),
    updatedAt: new Date("2026-12-15T10:00:00.000Z"),
    organizerProfile: {
      id: "prof1",
      displayName: "Studio",
      type: "ORGANIZATION",
      isPublic: true,
    },
  };
  const full = mapEventTemplateJson(row);
  assert.equal(full.id, "tpl1");
  assert.equal(full.name, "Concert");
  assert.equal(full.isDefault, true);
  assert.equal(full.organizerProfile.displayName, "Studio");
  assert.equal(full.organizerProfile.type, "organization");
  assert.equal(full.settings.logoUrl, "https://x");
  assert.equal(full.createdAt, "2026-12-15T09:00:00.000Z");

  const list = mapEventTemplateJson(row, { includeSettings: false });
  assert.equal(list.settings, undefined);
});

test("server.js : CRUD modèles + save-as-template + création événement", () => {
  const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
  assert.match(server, /\/me\/event-templates/);
  assert.match(server, /\/me\/event-templates\/:templateId\/duplicate/);
  assert.match(server, /\/events\/:eventId\/save-as-template/);
  assert.match(server, /resolveEventTemplateForEventCreate/);
  assert.match(server, /clearOtherDefaultTemplates/);
  assert.match(server, /extractSettingsFromEvent/);
  assert.match(server, /settingsToEventCreateData/);
  assert.match(server, /EVENT_TEMPLATE_FORBIDDEN/);
  assert.match(server, /body\.eventTemplateId/);
  // Les deux chemins POST /polls (multi + legacy) appliquent le modèle
  const tplApplyCount = (server.match(/resolveEventTemplateForEventCreate/g) || [])
    .length;
  assert.ok(tplApplyCount >= 3, `attend ≥3 usages, got ${tplApplyCount}`);
  // Snapshot orga after template (onlyEmpty)
  assert.match(
    server,
    /resolveOrganizerSnapshotForEventCreate\([\s\S]*?tplSnap/,
  );
  // Pas de lien Event ↔ EventTemplate (indépendance)
  assert.doesNotMatch(server, /eventTemplateId:\s*tpl/);
  // Régie / Stripe / QR non touchés par ce lot
  assert.match(server, /stripe|Stripe/);
});

test("frontend : nav + panel + création + save-as-template", () => {
  const nav = fs.readFileSync(
    path.join(root, "../frontend/lib/accountNav.js"),
    "utf8",
  );
  assert.match(nav, /id:\s*"templates"/);
  assert.match(nav, /\/admin\/account\/templates/);
  assert.match(nav, /Mes modèles d’événements|Mes modèles d'événements/);

  const icons = fs.readFileSync(
    path.join(root, "../frontend/components/account/AccountNavIcons.jsx"),
    "utf8",
  );
  assert.match(icons, /templates:\s*IconAccountTemplates/);

  const page = fs.readFileSync(
    path.join(root, "../frontend/app/admin/account/templates/page.jsx"),
    "utf8",
  );
  assert.match(page, /EventTemplatesPanel/);

  const panel = fs.readFileSync(
    path.join(
      root,
      "../frontend/components/account/EventTemplatesPanel.jsx",
    ),
    "utf8",
  );
  assert.match(panel, /\/me\/event-templates/);
  assert.match(panel, /duplicate/);
  assert.match(panel, /isDefault/);
  assert.match(panel, /ne change jamais les événements/);

  const createPage = fs.readFileSync(
    path.join(root, "../frontend/app/admin/page.js"),
    "utf8",
  );
  assert.match(createPage, /eventTemplateId/);
  assert.match(createPage, /\/me\/event-templates/);

  const fields = fs.readFileSync(
    path.join(
      root,
      "../frontend/components/admin/EventOrganizerTemplateFields.jsx",
    ),
    "utf8",
  );
  assert.match(fields, /Modèle d’événement|Modèle d'événement/);
  assert.match(fields, /onEventTemplateChange/);
  assert.match(fields, /isDefault/);

  const eventsPage = fs.readFileSync(
    path.join(root, "../frontend/app/admin/events/page.js"),
    "utf8",
  );
  assert.match(eventsPage, /save-as-template/);
  assert.match(eventsPage, /openSaveAsTemplate|confirmSaveAsTemplate/);
  assert.match(eventsPage, /SaveEventAsTemplateModal/);

  const card = fs.readFileSync(
    path.join(
      root,
      "../frontend/components/admin/EventDashboardCard.jsx",
    ),
    "utf8",
  );
  const shared = fs.readFileSync(
    path.join(
      root,
      "../frontend/components/admin/OrganizedEventShared.jsx",
    ),
    "utf8",
  );
  assert.match(card, /onSaveAsTemplate/);
  assert.match(shared, /En modèle/);
});

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests Lot 3 modèles OK");
