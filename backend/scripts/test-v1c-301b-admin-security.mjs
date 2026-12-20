/**
 * V1C.3.01B — sécurité administrative.
 * Exécution : JWT_SECRET=... node backend/scripts/test-v1c-301b-admin-security.mjs
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

process.env.JWT_SECRET = process.env.JWT_SECRET || "avote-test-jwt-secret-01b";

const require = createRequire(import.meta.url);
const {
  encryptSecret,
  decryptSecret,
  generateTotpSecret,
  verifyTotp,
  hotp,
  hashRecoveryCode,
} = require("../lib/adminMfa.js");
const { parseSensitiveIntervention, parseCriticalIntervention } = require("../lib/adminIntervention.js");
const { assertEventOwnedByOrPlatformAdmin, assertEventOwnedBy } = require("../lib/eventAccess.js");

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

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

test("TOTP accepte le code courant et refuse la réutilisation", () => {
  const secret = generateTotpSecret();
  const now = Date.now();
  const step = Math.floor(now / 1000 / 30);
  const code = hotp(secret, step);
  const first = verifyTotp(secret, code, { now });
  assert.equal(first.ok, true);
  const replay = verifyTotp(secret, code, { now, lastStep: first.step });
  assert.equal(replay.ok, false);
});

test("secret TOTP chiffré puis relu", () => {
  const secret = generateTotpSecret();
  const enc = encryptSecret(secret);
  assert.notEqual(enc, secret);
  assert.equal(decryptSecret(enc), secret);
  assert.equal(hashRecoveryCode("AbC"), hashRecoveryCode("abc"));
});

test("intervention sensible et critique", () => {
  assert.equal(parseSensitiveIntervention({}).ok, false);
  assert.equal(parseSensitiveIntervention({ confirm: true, reason: "ok" }).ok, false);
  assert.equal(parseSensitiveIntervention({ confirm: true, reason: "motif suffisant" }).ok, true);
  assert.equal(parseCriticalIntervention({ confirm: true, reason: "motif suffisant" }).code, "REAUTH_REQUIRED");
  assert.equal(
    parseCriticalIntervention({ confirm: true, reason: "motif suffisant", password: "x" }).ok,
    true,
  );
});

test("le rôle admin ne contourne plus la propriété", () => {
  const src = readFileSync(join(root, "lib/eventAccess.js"), "utf8");
  assert.match(src, /return assertEventOwnedBy\(eventId, userId\)/);
  assert.equal(typeof assertEventOwnedByOrPlatformAdmin, "function");
  assert.equal(typeof assertEventOwnedBy, "function");
});

test("routes admin, MFA, leads et journal", () => {
  const src = readFileSync(join(root, "server.js"), "utf8");
  assert.match(src, /MFA_ENROLLMENT_REQUIRED/);
  assert.match(src, /\/internal\/mfa\/enroll\/start/);
  assert.match(src, /LAST_ADMIN/);
  assert.match(src, /SELF_DEMOTION_FORBIDDEN|retirer votre propre rôle ADMIN/);
  assert.match(src, /Accès administratif global aux leads nominatifs retiré/);
  assert.doesNotMatch(src, /prisma\.leadCapture\.findMany\(\{\s*orderBy: \{ createdAt: "desc" \}/);
  assert.match(src, /afterUpdate/);
  assert.match(src, /participants\.map\(\(\{ voterSessionId/);
  assert.doesNotMatch(src, /app\.(patch|put|delete)\("\/internal\/admin-journal/);
  assert.match(src, /app\.get\("\/me\/leads"/);
  assert.match(src, /app\.get\("\/events\/:eventId\/leads"/);
});

test("migration additive MFA", () => {
  const sql = readFileSync(
    join(root, "prisma/migrations/20261220160000_admin_security_v1c_301b/migration.sql"),
    "utf8",
  );
  assert.match(sql, /adminTotpSecretEnc/);
  assert.match(sql, /AdminMfaRecoveryCode/);
  assert.doesNotMatch(sql, /\bDROP TABLE\b|\bDELETE FROM\b/);
  assert.equal(existsSync(join(root, "../frontend/app/admin-internal/leads/page.jsx")), false);
});

test("commentaires organisateur : plus de bypass admin par défaut", () => {
  const src = readFileSync(join(root, "lib/eventCommentsRoutes.js"), "utf8");
  assert.match(src, /allowPlatformAdmin = false/);
});

if (failed) {
  console.error(`\n${failed} test(s) échoué(s)`);
  process.exit(1);
}
console.log("\nV1C.3.01B sécurité — tous les tests OK");
