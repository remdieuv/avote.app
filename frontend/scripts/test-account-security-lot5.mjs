/**
 * V1A Lot 5 — UI sécurité compte (shell, 4 panneaux, confirm-email).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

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

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("page security dans AccountShell", () => {
  const page = read("app/admin/account/security/page.jsx");
  assert.match(page, /AccountShell/);
  assert.match(page, /AccountSecurityPanel/);
});

test("AccountSecurityPanel : 4 panneaux", () => {
  const src = read("components/account/AccountSecurityPanel.jsx");
  assert.match(src, /account-security-email/);
  assert.match(src, /account-security-password/);
  assert.match(src, /account-security-sessions/);
  assert.match(src, /account-security-activity/);
  assert.match(src, /Connexion et sécurité/);
  assert.match(src, /Afficher|Masquer/);
  assert.match(src, /\/auth\/security/);
  assert.match(src, /request-verification/);
  assert.match(src, /revoke-others/);
  assert.match(src, /Rétention/);
  assert.match(src, /forgot-password/);
  assert.match(src, /Session actuelle/);
  // Responsive via shell existant — pas de layout alternatif
  assert.doesNotMatch(src, /Computer Use|geoloc|fingerprint/i);
});

test("confirm-email page", () => {
  const src = read("app/confirm-email/page.jsx");
  assert.match(src, /confirm-email/);
  assert.match(src, /\/auth\/confirm-email/);
  assert.match(src, /token/);
});

test("AccountShell inchangé pour rail (non régression)", () => {
  const src = read("components/account/AccountShell.jsx");
  assert.match(src, /account-mobile-rail/);
  assert.match(src, /account-mobile-chevron/);
});

if (failed) process.exit(1);
console.log("\nUI Lot 5 OK");
