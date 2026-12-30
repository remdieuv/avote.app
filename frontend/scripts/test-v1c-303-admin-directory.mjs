import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const users = readFileSync(join(root, "app/admin-internal/users/page.jsx"), "utf8");
const organizers = readFileSync(join(root, "app/admin-internal/organisateurs/page.jsx"), "utf8");
const userDetail = readFileSync(join(root, "app/admin-internal/users/[userId]/page.jsx"), "utf8");
const organizerDetail = readFileSync(join(root, "app/admin-internal/organisateurs/[profileId]/page.jsx"), "utf8");

assert.match(users, /pageSize/);
assert.match(users, /Réinitialiser les filtres|FilterBar/);
assert.match(users, /ClassificationBulkBar/);
assert.match(users, /\/internal\/users\?/);
assert.match(organizers, /\/internal\/organizers\?/);
assert.match(organizers, /Classification héritée/);
assert.match(userDetail, /Informations/);
assert.match(userDetail, /Organisateurs/);
assert.match(userDetail, /Achats/);
assert.match(userDetail, /Historique/);
assert.match(userDetail, /deletion-preview/);
assert.match(userDetail, /Supprimer définitivement/);
assert.match(userDetail, /delete-account/);
assert.match(userDetail, /supprimer le compte/);
assert.match(organizerDetail, /visibility-restriction/);
assert.match(organizerDetail, /Classification héritée|classification/);

console.log("ok — pages utilisateurs et organisateurs");
