/**
 * JUR.4.2 — UI admin RGPD, suppression compte, contacts, marketing.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { INTERNAL_ADMIN_NAV_GROUPS } = await import(
  pathToFileURL(join(root, "lib/internalAdminNav.js")).href
);
const { marketingConsentStatus } = await import(
  pathToFileURL(join(root, "lib/forms/rgpdConsent.js")).href
);
const { buildConsentsProof } = await import(
  pathToFileURL(join(root, "lib/forms/formValidation.js")).href
);
const { buildFormDefinitionFromTemplate } = await import(
  pathToFileURL(join(root, "lib/forms/formTemplates.js")).href
);
const { setMarketingConsentEnabled } = await import(
  pathToFileURL(join(root, "lib/forms/rgpdConsent.js")).href
);
const { FORM_MARKETING_CONSENT_FIELD_ID } = await import(
  pathToFileURL(join(root, "lib/forms/formConstants.js")).href
);

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

assert.ok(
  INTERNAL_ADMIN_NAV_GROUPS.some((g) =>
    g.items.some((i) => i.label === "Données personnelles — RGPD"),
  ),
);
assert.equal(existsSync(join(root, "app/admin-internal/donnees-personnelles/page.jsx")), true);
assert.equal(
  existsSync(join(root, "app/admin-internal/donnees-personnelles/[requestId]/page.jsx")),
  true,
);

const list = read("app/admin-internal/donnees-personnelles/page.jsx");
assert.match(list, /Données personnelles — RGPD/);
assert.match(list, /Europe\/Paris/);
assert.match(list, /\/internal\/personal-data\/requests/);
assert.match(list, /À traiter/);
assert.match(list, /Suppressions média en échec/);
assert.match(list, /Relancer la suppression/);
assert.match(list, /pending-cloudinary-deletions/);

const detail = read("app/admin-internal/donnees-personnelles/[requestId]/page.jsx");
assert.match(detail, /Note interne/);
assert.match(detail, /Prolonger l’échéance/);
assert.match(detail, /Justification du refus|Refuser/);
assert.match(detail, /Trace des actions/);

const user = read("app/admin-internal/users/[userId]/page.jsx");
assert.match(user, /Prévisualiser la suppression/);
assert.match(user, /delete-account/);
assert.match(user, /identityVerified/);
assert.match(user, /supprimer le compte/);
assert.match(user, /Relancer la suppression/);
assert.match(user, /pending-cloudinary-deletions/);

const contacts = read("components/admin/contacts/ContactsWorkspace.jsx");
assert.match(contacts, /supprimer ce contact/);
assert.match(contacts, /Supprimer/);
assert.match(contacts, /\/me\/leads\//);

let def = buildFormDefinitionFromTemplate("contact");
def = setMarketingConsentEnabled(def, true);
const refused = buildConsentsProof(def, { [FORM_MARKETING_CONSENT_FIELD_ID]: false });
assert.equal(marketingConsentStatus(refused), "refused");
const accepted = buildConsentsProof(def, { [FORM_MARKETING_CONSENT_FIELD_ID]: true });
assert.equal(marketingConsentStatus(accepted), "accepted");
const absent = buildConsentsProof(buildFormDefinitionFromTemplate("contact"), {});
assert.equal(marketingConsentStatus(absent), "not_collected");

const renderer = read("components/forms/FormRenderer.jsx");
assert.match(renderer, /const checked = value === true/);

console.log("ok — JUR.4.2 UI droits et suppressions");
