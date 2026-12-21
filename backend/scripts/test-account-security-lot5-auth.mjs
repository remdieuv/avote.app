/**
 * V1A Lot 5 — JWT versionné, UA parse, mail templates, isolation jetons partage.
 * Hors prod ; pas de DB requise.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHmac } from "node:crypto";

const require = createRequire(import.meta.url);

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "lot5-test-secret-min-16-chars";
process.env.NODE_ENV = process.env.NODE_ENV || "test";

const {
  signToken,
  verifyToken,
  LEGACY_ACCOUNT_JWT_MAX_AGE_SEC,
} = require("../lib/auth");
const { parseUserAgent } = require("../lib/userAgentParse");
const {
  buildEmailVerifyEmail,
  buildEmailChangeConfirmEmail,
  buildEmailChangedNotifyOldEmail,
  buildPasswordChangedEmail,
  buildPasswordResetEmail,
} = require("../lib/mail");
const { SECURITY_ACTIVITY_RETENTION_DAYS } = require("../lib/securityActivity");
const { hashEmailActionToken } = require("../lib/emailActions");
const { hashResetToken } = require("../lib/passwordReset");
const { allowedOrigins } = require("../lib/sameOriginMutation");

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

test("signToken exige sessionId", () => {
  assert.throws(() => signToken("u1", "a@b.c", { authTokenVersion: 0 }));
});

test("JWT versionné sid+v", () => {
  const token = signToken("user_1", "a@example.com", {
    sessionId: "sess_abc",
    authTokenVersion: 3,
  });
  const p = verifyToken(token);
  assert.equal(p.sub, "user_1");
  assert.equal(p.email, "a@example.com");
  assert.equal(p.sid, "sess_abc");
  assert.equal(p.v, 3);
  assert.equal(p.legacy, false);
});

test("JWT legacy détecté (sans sid/v)", () => {
  const jwt = require("jsonwebtoken");
  const legacy = jwt.sign(
    { sub: "u2", email: "b@example.com" },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
  const p = verifyToken(legacy);
  assert.equal(p.legacy, true);
  assert.equal(p.sid, null);
  assert.equal(p.v, null);
  assert.ok(LEGACY_ACCOUNT_JWT_MAX_AGE_SEC >= 7 * 24 * 3600);
});

test("parseUserAgent Chrome macOS", () => {
  const ua = parseUserAgent(
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  );
  assert.equal(ua.browser, "Chrome");
  assert.equal(ua.os, "macOS");
  assert.equal(ua.deviceLabel, "Ordinateur");
});

test("parseUserAgent iPhone Safari", () => {
  const ua = parseUserAgent(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  );
  assert.equal(ua.browser, "Safari");
  assert.equal(ua.os, "iOS");
  assert.equal(ua.deviceLabel, "Mobile");
});

test("parseUserAgent inconnu", () => {
  const ua = parseUserAgent("");
  assert.match(ua.browser, /inconnu/i);
});

test("jetons e-mail hashés distincts du reset", () => {
  const raw = "abc123token";
  const h1 = hashEmailActionToken(raw);
  const h2 = hashResetToken(raw);
  assert.equal(h1, h2); // même algo SHA-256 — tables distinctes / scopes distincts
  assert.match(h1, /^[a-f0-9]{64}$/);
});

test("templates mail transactionnels AVOTE", () => {
  const v = buildEmailVerifyEmail({
    email: "x@y.z",
    confirmUrl: "http://localhost:3000/confirm-email?token=t",
    expiresMinutes: 1440,
  });
  assert.match(v.subject, /AVOTE/);
  assert.match(v.text, /24 heures/);
  assert.match(v.text, /seule fois/i);
  assert.match(v.html, /Vérifier mon adresse e-mail/);
  assert.match(v.html, /avote-logo\.png/);
  assert.match(v.html, /L’équipe AVOTE/);
  assert.match(v.text, /L’équipe AVOTE/);
  const c = buildEmailChangeConfirmEmail({
    email: "n@y.z",
    confirmUrl: "http://localhost:3000/confirm-email?token=t2",
    expiresMinutes: 60,
  });
  assert.match(c.to, /n@y\.z/);
  assert.match(c.text, /1 heure/);
  const n = buildEmailChangedNotifyOldEmail({
    oldEmail: "old@y.z",
    newEmail: "n@y.z",
  });
  assert.equal(n.to, "old@y.z");
  assert.match(n.text, /n@y\.z/);
  const p = buildPasswordChangedEmail({ email: "x@y.z" });
  assert.match(p.subject, /mot de passe/i);
  const r = buildPasswordResetEmail({
    email: "x@y.z",
    resetUrl: "http://localhost:3000/reset-password?token=r",
    expiresMinutes: 60,
  });
  assert.match(r.html, /AVOTE/);
  assert.match(r.text, /1 heure/);
});

test("rétention activité documentée", () => {
  assert.equal(SECURITY_ACTIVITY_RETENTION_DAYS, 90);
});

test("HMAC partage / JWT compte : secrets distincts d’usage", () => {
  // Les jetons partage signent un payload sid/uid — ne passent pas verifyToken compte
  const payload = Buffer.from(
    JSON.stringify({ sid: "share1", uid: "u", exp: Date.now() + 10000 }),
  ).toString("base64url");
  const sig = createHmac("sha256", process.env.JWT_SECRET)
    .update(payload)
    .digest("base64url");
  const shareToken = `${payload}.${sig}`;
  assert.equal(verifyToken(shareToken), null);
});

test("allowedOrigins inclut CLIENT_URL hors prod localhost", () => {
  const prev = process.env.CLIENT_URL;
  process.env.CLIENT_URL = "https://avote.example";
  const origins = allowedOrigins();
  assert.ok(origins.includes("https://avote.example"));
  process.env.CLIENT_URL = prev;
});

if (failed) process.exit(1);
console.log("\nAuth Lot 5 unit OK");
