/**
 * V1C.3.02 — écrans admin de classification.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const users = readFileSync(join(root, "app/admin-internal/users/page.jsx"), "utf8");
const userDetail = readFileSync(join(root, "app/admin-internal/users/[userId]/page.jsx"), "utf8");
const events = readFileSync(join(root, "app/admin-internal/events/page.jsx"), "utf8");
const shared = readFileSync(join(root, "components/internal-admin/InternalAdminClassification.jsx"), "utf8");

assert.match(users, /ClassificationBadge/);
assert.match(users, /ClassificationBulkBar/);
assert.match(users, /classification/);
assert.match(userDetail, /\/classification/);
assert.match(userDetail, /confirm: true/);
for (const src of [users, events]) {
  assert.match(src, /confirm: true/);
  assert.match(src, /reason/);
  assert.match(src, /selected/);
  assert.doesNotMatch(src, /suppression groupée|Supprimer la sélection/);
}
assert.match(events, /ClassificationFilter/);
assert.match(events, /ClassificationBulkBar/);
assert.match(events, /ClassificationBadge/);

assert.match(shared, /Toutes les classifications/);
assert.match(shared, /Test interne/);
assert.match(shared, /Démonstration/);
assert.match(shared, /Non classé/);
assert.match(shared, /sélectionné/);
assert.match(users, /\/internal\/users\/classification/);
assert.match(events, /\/internal\/events\/classification/);
assert.match(userDetail, /Modifier le rôle/);
assert.match(events, /Ouvrir/);

console.log("ok — classification utilisateurs et événements");
