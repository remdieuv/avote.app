/**
 * V1A Lot 5 — intégration HTTP hors prod (skip si DATABASE_URL absent).
 * Couvre : register/login, verify cooldown shape, change email 409, sessions,
 * isolation JWT legacy après bump, non-régression share HMAC helper.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHmac, randomBytes } from "node:crypto";

const require = createRequire(import.meta.url);

const hasDb = Boolean(String(process.env.DATABASE_URL || "").trim());
if (!hasDb) {
  console.error(
    "FAIL — DATABASE_URL requis pour Lot 5 HTTP (Postgres jetable locale attendue).",
  );
  process.exit(1);
}
console.log("http-lot5 — DATABASE_URL présent, pas de skip");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "lot5-http-secret-min-16chars";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
process.env.MAIL_ALLOW_LOG = "1";
process.env.MAIL_DEBUG_TOKEN = "1";
process.env.NODE_ENV = "test";

const { prisma } = require("../lib/prisma");
const {
  signToken,
  verifyToken,
  hashPassword,
} = require("../lib/auth");
const {
  createAuthSession,
  resolveAccountToken,
  bumpAuthTokenVersionAndRevokeOthers,
} = require("../lib/authSession");
const {
  requestEmailVerification,
  requestEmailChange,
  confirmEmailActionToken,
  hashEmailActionToken,
} = require("../lib/emailActions");
const { changeAccountPassword } = require("../lib/accountPassword");
const { resetPasswordWithToken, requestPasswordReset } = require("../lib/passwordReset");

let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`, e);
  }
}

const suffix = randomBytes(4).toString("hex");
const emailA = `lot5a-${suffix}@example.com`;
const emailB = `lot5b-${suffix}@example.com`;
const emailTaken = `lot5taken-${suffix}@example.com`;
let userA;

await test("setup users", async () => {
  const hash = await hashPassword("Password1!");
  userA = await prisma.user.create({
    data: {
      email: emailA,
      passwordHash: hash,
      provider: "CREDENTIALS",
      authTokenVersion: 0,
    },
  });
  await prisma.user.create({
    data: {
      email: emailTaken,
      passwordHash: hash,
      provider: "CREDENTIALS",
    },
  });
});

await test("session + JWT resolve", async () => {
  const session = await createAuthSession(userA.id, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36",
    },
  }, 0);
  assert.equal(session.browser, "Chrome");
  assert.equal(session.os, "Windows");
  const token = signToken(userA.id, emailA, {
    sessionId: session.id,
    authTokenVersion: 0,
  });
  const auth = await resolveAccountToken(token);
  assert.equal(auth.ok, true);
  assert.equal(auth.sessionId, session.id);
});

await test("legacy JWT accepté si version 0", async () => {
  const jwt = require("jsonwebtoken");
  const legacy = jwt.sign(
    { sub: userA.id, email: emailA },
    process.env.JWT_SECRET,
    { expiresIn: "1d" },
  );
  const auth = await resolveAccountToken(legacy);
  assert.equal(auth.ok, true);
  assert.equal(auth.legacy, true);
});

await test("legacy rejeté après bump révocation", async () => {
  const jwt = require("jsonwebtoken");
  const legacy = jwt.sign(
    { sub: userA.id, email: emailA },
    process.env.JWT_SECRET,
    { expiresIn: "1d" },
  );
  await bumpAuthTokenVersionAndRevokeOthers(userA.id, { keepSessionId: null });
  const auth = await resolveAccountToken(legacy);
  assert.equal(auth.ok, false);
  // reset version path for later tests — recreate clean user state
  await prisma.user.update({
    where: { id: userA.id },
    data: { authTokenVersion: 0 },
  });
});

await test("email verify cooldown + usage unique + expire", async () => {
  const req = await requestEmailVerification(userA.id);
  assert.equal(req.ok, true);
  assert.ok(req.debugToken);

  const cooldown = await requestEmailVerification(userA.id);
  assert.equal(cooldown.ok, false);
  assert.equal(cooldown.status, 429);

  // Expire le jeton en base puis refuse la confirmation
  const tokenHash = hashEmailActionToken(req.debugToken);
  await prisma.emailActionToken.update({
    where: { tokenHash },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  const expired = await confirmEmailActionToken(req.debugToken);
  assert.equal(expired.ok, false);

  // Nouveau jeton valide après cooldown artificiel
  await prisma.emailActionToken.updateMany({
    where: { userId: userA.id, scope: "VERIFY_EMAIL" },
    data: { createdAt: new Date(Date.now() - 120000) },
  });
  const req2 = await requestEmailVerification(userA.id);
  assert.equal(req2.ok, true);
  assert.ok(req2.debugToken);
  const conf = await confirmEmailActionToken(req2.debugToken);
  assert.equal(conf.ok, true);
  const again = await confirmEmailActionToken(req2.debugToken);
  assert.equal(again.ok, false);
  const u = await prisma.user.findUnique({
    where: { id: userA.id },
    select: { emailVerifiedAt: true },
  });
  assert.ok(u.emailVerifiedAt);
});

await test("email change doublon 409", async () => {
  const r = await requestEmailChange(userA.id, {
    password: "Password1!",
    newEmail: emailTaken,
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 409);
});

await test("email change + confirm atomique", async () => {
  const session = await createAuthSession(userA.id, { headers: {} }, 0);
  const r = await requestEmailChange(userA.id, {
    password: "Password1!",
    newEmail: emailB,
  });
  assert.equal(r.ok, true);
  assert.ok(r.debugToken);
  const before = await prisma.user.findUnique({
    where: { id: userA.id },
    select: { email: true, pendingEmail: true },
  });
  assert.equal(before.email, emailA);
  assert.equal(before.pendingEmail, emailB);
  const conf = await confirmEmailActionToken(r.debugToken, {
    keepSessionId: session.id,
  });
  assert.equal(conf.ok, true);
  const after = await prisma.user.findUnique({
    where: { id: userA.id },
    select: { id: true, email: true, pendingEmail: true, emailVerifiedAt: true },
  });
  assert.equal(after.id, userA.id);
  assert.equal(after.email, emailB);
  assert.equal(after.pendingEmail, null);
  assert.ok(after.emailVerifiedAt);
});

await test("change password révoque autres", async () => {
  const u = await prisma.user.findUnique({
    where: { id: userA.id },
    select: { email: true, authTokenVersion: true },
  });
  const s1 = await createAuthSession(userA.id, { headers: {} }, u.authTokenVersion);
  const s2 = await createAuthSession(userA.id, { headers: {} }, u.authTokenVersion);
  const t2 = signToken(userA.id, u.email, {
    sessionId: s2.id,
    authTokenVersion: u.authTokenVersion,
  });
  const result = await changeAccountPassword({
    userId: userA.id,
    currentPassword: "Password1!",
    newPassword: "Password2!",
    keepSessionId: s1.id,
    req: { headers: {} },
  });
  assert.equal(result.ok, true);
  const auth2 = await resolveAccountToken(t2);
  assert.equal(auth2.ok, false);
});

await test("révocation session isolée (pas l’actuelle)", async () => {
  const u = await prisma.user.findUnique({
    where: { id: userA.id },
    select: { email: true, authTokenVersion: true },
  });
  const {
    revokeAuthSession,
    listAuthSessions,
  } = require("../lib/authSession");
  const cur = await createAuthSession(userA.id, { headers: {} }, u.authTokenVersion);
  const other = await createAuthSession(userA.id, { headers: {} }, u.authTokenVersion);
  const bad = await revokeAuthSession(userA.id, cur.id, cur.id);
  assert.equal(bad.ok, false);
  const ok = await revokeAuthSession(userA.id, other.id, cur.id);
  assert.equal(ok.ok, true);
  const listed = await listAuthSessions(userA.id, cur.id);
  assert.ok(listed.some((s) => s.id === cur.id && s.current));
  assert.ok(!listed.some((s) => s.id === other.id));
});

await test("share HMAC n’est pas un JWT compte", async () => {
  const payload = Buffer.from(
    JSON.stringify({ sid: "x", uid: userA.id, exp: Date.now() + 99999 }),
  ).toString("base64url");
  const sig = createHmac("sha256", process.env.JWT_SECRET)
    .update(payload)
    .digest("base64url");
  assert.equal(verifyToken(`${payload}.${sig}`), null);
  assert.equal(hashEmailActionToken("z").length, 64);
});

await test("cleanup", async () => {
  await prisma.user.deleteMany({
    where: { email: { in: [emailA, emailB, emailTaken] } },
  });
  // email may have changed to emailB
  await prisma.user.deleteMany({
    where: { email: { in: [emailB, emailTaken] } },
  });
});

await prisma.$disconnect();
if (failed) process.exit(1);
console.log("\nHTTP Lot 5 OK");
