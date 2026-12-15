/**
 * V1A Lot 2 — UI / meta profils organisateurs.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDiscoverMetaPatchBody } from "../lib/eventDiscoverMeta.js";
import {
  ORGANIZATION_CATEGORY_OPTIONS,
  organizationCategoryLabel,
} from "../lib/organizerProfileCategories.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

test("catégories FR complètes", () => {
  assert.equal(ORGANIZATION_CATEGORY_OPTIONS.length, 8);
  assert.equal(
    organizationCategoryLabel("LOCAL_AUTHORITY"),
    "Collectivité territoriale",
  );
  assert.equal(
    organizationCategoryLabel("CONTENT_CREATOR"),
    "Créateur de contenu",
  );
});

test("discover-meta : jamais de flag snapshot (édition préserve les vides)", () => {
  const withProfile = buildDiscoverMetaPatchBody({
    city: "",
    startsAtLocal: "",
    primaryThemeId: "",
    secondaryThemeId: "",
    organizerProfileId: "prof_1",
  });
  assert.equal(withProfile.ok, true);
  assert.equal(withProfile.body.organizerProfileId, "prof_1");
  assert.equal(withProfile.body.applyOrganizerAboutSnapshot, undefined);

  const metaLib = fs.readFileSync(
    path.join(root, "lib/eventDiscoverMeta.js"),
    "utf8",
  );
  assert.doesNotMatch(metaLib, /applyOrganizerAboutSnapshot:\s*true/);
});

test("création : POST /polls reçoit organizerProfileId (snapshot serveur)", () => {
  const createPage = fs.readFileSync(
    path.join(root, "app/admin/page.js"),
    "utf8",
  );
  assert.match(createPage, /organizerProfileId:\s*createOrganizerProfileId/);
  assert.match(createPage, /\/polls/);
  assert.match(createPage, /createOrganizerProfileId/);
});

test("panel + page publique + champs structurés", () => {
  const panel = fs.readFileSync(
    path.join(root, "components/admin/OrganizerProfilesPanel.jsx"),
    "utf8",
  );
  assert.match(panel, /organizationCategory/);
  assert.match(panel, /publicEmail/);
  assert.match(panel, /publicPhone/);
  assert.match(panel, /listResidenceCountriesFr/);
  assert.match(panel, /slug/);
  assert.match(panel, /DELETE/);
  assert.match(panel, /Identité|Coordonnées publiques/);

  const fields = fs.readFileSync(
    path.join(root, "components/admin/EventStructuredInfoFields.jsx"),
    "utf8",
  );
  assert.match(fields, /n.?a lieu qu.?à\s+la création|création de l.?événement/i);
  assert.match(fields, /jamais|r[eé]troactivement/i);

  const page = fs.readFileSync(
    path.join(root, "app/organizers/[slug]/page.jsx"),
    "utf8",
  );
  assert.match(page, /publicEmail/);
  assert.match(page, /socialLinks/);
  assert.match(page, /organizationCategoryLabel|organizationCategory/);
});

if (failed) process.exit(1);
console.log("\nUI Lot 2 organizer profiles OK");
