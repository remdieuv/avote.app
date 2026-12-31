/**
 * V1A Lot 5 — intégration HTTP réelle (DATABASE_URL obligatoire).
 * Couvre register/login, reset invalidant sessions, revoke-others (courante gardée),
 * refus sans auth / mauvaise Origin, purge rétention 90 j, isolation partage.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHmac, randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));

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
  revokeOtherAuthSessions,
  listAuthSessions,
} = require("../lib/authSession");
const {
  requestEmailVerification,
  requestEmailChange,
  confirmEmailActionToken,
  hashEmailActionToken,
} = require("../lib/emailActions");
const { changeAccountPassword } = require("../lib/accountPassword");
const {
  resetPasswordWithToken,
  requestPasswordReset,
  hashResetToken,
} = require("../lib/passwordReset");
const {
  pruneSecurityActivity,
  recordSecurityActivity,
  listSecurityActivity,
  SECURITY_ACTIVITY_RETENTION_DAYS,
  ACTIVITY_TYPES,
} = require("../lib/securityActivity");
const { assertSameOriginMutation } = require("../lib/sameOriginMutation");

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
const emailReg = `lot5reg-${suffix}@example.com`;
let userA;

const PORT = Number(process.env.LOT5_HTTP_PORT || 4010);
const BASE = `http://127.0.0.1:${PORT}`;
let child = null;

async function waitReady(ms = 20000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(`${BASE}/`);
      if (res.ok || res.status < 500) return;
    } catch {
      // retry
    }
    await sleep(200);
  }
  throw new Error("API Lot 5 non prête");
}

function cookieFromSetCookie(setCookie) {
  if (!setCookie) return "";
  const first = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  return String(first).split(";")[0];
}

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
  const session = await createAuthSession(
    userA.id,
    {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36",
      },
    },
    0,
  );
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

  const tokenHash = hashEmailActionToken(req.debugToken);
  await prisma.emailActionToken.update({
    where: { tokenHash },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  const expired = await confirmEmailActionToken(req.debugToken);
  assert.equal(expired.ok, false);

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
    select: { authTokenVersion: true },
  });
  const { revokeAuthSession } = require("../lib/authSession");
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

await test("révocation globale garde la session courante", async () => {
  const u = await prisma.user.findUnique({
    where: { id: userA.id },
    select: { email: true, authTokenVersion: true },
  });
  const cur = await createAuthSession(userA.id, { headers: {} }, u.authTokenVersion);
  const other = await createAuthSession(userA.id, { headers: {} }, u.authTokenVersion);
  const tCur = signToken(userA.id, u.email, {
    sessionId: cur.id,
    authTokenVersion: u.authTokenVersion,
  });
  const tOther = signToken(userA.id, u.email, {
    sessionId: other.id,
    authTokenVersion: u.authTokenVersion,
  });
  await revokeOtherAuthSessions(userA.id, cur.id);
  const authCur = await resolveAccountToken(tCur);
  const authOther = await resolveAccountToken(tOther);
  assert.equal(authCur.ok, true);
  assert.equal(authOther.ok, false);
  const listed = await listAuthSessions(userA.id, cur.id);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].id, cur.id);
  assert.equal(listed[0].current, true);
});

await test("reset mot de passe invalide toutes les sessions", async () => {
  const u = await prisma.user.findUnique({
    where: { id: userA.id },
    select: { id: true, email: true, authTokenVersion: true },
  });
  const s1 = await createAuthSession(userA.id, { headers: {} }, u.authTokenVersion);
  const s2 = await createAuthSession(userA.id, { headers: {} }, u.authTokenVersion);
  const t1 = signToken(userA.id, u.email, {
    sessionId: s1.id,
    authTokenVersion: u.authTokenVersion,
  });
  const raw = randomBytes(32).toString("hex");
  await prisma.passwordResetToken.create({
    data: {
      userId: userA.id,
      tokenHash: hashResetToken(raw),
      expiresAt: new Date(Date.now() + 3600_000),
    },
  });
  const result = await resetPasswordWithToken(raw, "Password3!!");
  assert.equal(result.ok, true);
  assert.equal((await resolveAccountToken(t1)).ok, false);
  const sessions = await prisma.authSession.findMany({
    where: { userId: userA.id, revokedAt: null },
  });
  assert.equal(sessions.length, 0);
  // sync password for later HTTP login tests on this user if needed
  await prisma.user.update({
    where: { id: userA.id },
    data: { passwordHash: await hashPassword("Password2!") },
  });
});

await test("rétention 90 j purge réellement en base", async () => {
  assert.equal(SECURITY_ACTIVITY_RETENTION_DAYS, 90);
  const old = await prisma.securityActivity.create({
    data: {
      userId: userA.id,
      type: ACTIVITY_TYPES.LOGIN,
      createdAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000),
    },
  });
  const recent = await prisma.securityActivity.create({
    data: {
      userId: userA.id,
      type: ACTIVITY_TYPES.LOGOUT,
    },
  });
  await pruneSecurityActivity(userA.id);
  const stillOld = await prisma.securityActivity.findUnique({
    where: { id: old.id },
  });
  const stillRecent = await prisma.securityActivity.findUnique({
    where: { id: recent.id },
  });
  assert.equal(stillOld, null);
  assert.ok(stillRecent);
  const listed = await listSecurityActivity(userA.id, { limit: 50 });
  assert.ok(!listed.some((a) => a.id === old.id));
  assert.ok(listed.some((a) => a.id === recent.id));
});

await test("assertSameOriginMutation : cookie + mauvaise Origin refusée", async () => {
  const bad = assertSameOriginMutation({
    cookies: { avote_token: "x" },
    headers: { origin: "https://evil.example" },
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.status, 403);
  const good = assertSameOriginMutation({
    cookies: { avote_token: "x" },
    headers: { origin: process.env.CLIENT_URL },
  });
  assert.equal(good.ok, true);
  const bearerOnly = assertSameOriginMutation({
    cookies: {},
    headers: { authorization: "Bearer sometokenvalue" },
  });
  assert.equal(bearerOnly.ok, true);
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

await test("démarrer API Express locale", async () => {
  child = spawn(
    process.execPath,
    [path.join(root, "server.js")],
    {
      cwd: root,
      env: {
        ...process.env,
        PORT: String(PORT),
        DATABASE_URL: process.env.DATABASE_URL,
        DIRECT_URL: process.env.DIRECT_URL || process.env.DATABASE_URL,
        JWT_SECRET: process.env.JWT_SECRET,
        CLIENT_URL: process.env.CLIENT_URL,
        MAIL_ALLOW_LOG: "1",
        MAIL_DEBUG_TOKEN: "1",
        NODE_ENV: "test",
        ENABLE_TIMERS: "0",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let bootLog = "";
  child.stdout.on("data", (d) => {
    bootLog += String(d);
  });
  child.stderr.on("data", (d) => {
    bootLog += String(d);
  });
  try {
    await waitReady();
  } catch (e) {
    console.error(bootLog.slice(-2000));
    throw e;
  }
});

await test("HTTP inscription + login", async () => {
  const reg = await fetch(`${BASE}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({
      email: emailReg,
      password: "Register1!",
      cguAccepted: true,
      cguVersion: "cgu-2026-12-31-2",
    }),
  });
  const regBody = await reg.json().catch(() => ({}));
  assert.equal(reg.status, 201, JSON.stringify(regBody));
  assert.equal(regBody.user?.email, emailReg);
  assert.ok(regBody.token);
  const setCookie = reg.headers.getSetCookie?.() || [];
  const cookie =
    cookieFromSetCookie(setCookie) ||
    cookieFromSetCookie(reg.headers.get("set-cookie"));
  assert.match(cookie, /avote_token=/);

  const login = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({ email: emailReg, password: "Register1!" }),
  });
  const loginBody = await login.json().catch(() => ({}));
  assert.equal(login.status, 200, JSON.stringify(loginBody));
  assert.ok(loginBody.token);
  const auth = await resolveAccountToken(loginBody.token);
  assert.equal(auth.ok, true);
  assert.ok(auth.sessionId);
});

await test("HTTP mutations sans auth → 401", async () => {
  const res = await fetch(`${BASE}/auth/change-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({
      currentPassword: "x",
      newPassword: "yyyyyyyy",
    }),
  });
  assert.equal(res.status, 401);
  const sec = await fetch(`${BASE}/auth/security/sessions/revoke-others`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: "{}",
  });
  assert.equal(sec.status, 401);
});

await test("HTTP mutation cookie + mauvaise Origin → 403", async () => {
  const login = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({ email: emailReg, password: "Register1!" }),
  });
  const loginBody = await login.json();
  assert.equal(login.status, 200);
  const setCookie = login.headers.getSetCookie?.() || [];
  const cookie =
    cookieFromSetCookie(setCookie) ||
    cookieFromSetCookie(login.headers.get("set-cookie"));

  const res = await fetch(`${BASE}/auth/change-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://evil.example",
      Cookie: cookie,
    },
    body: JSON.stringify({
      currentPassword: "Register1!",
      newPassword: "Register2!",
    }),
  });
  assert.equal(res.status, 403);
  const body = await res.json().catch(() => ({}));
  assert.match(String(body.error || ""), /origine/i);
});

await test("HTTP mutation cookie + Origin frontend CLIENT_URL OK", async () => {
  const login = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({ email: emailReg, password: "Register1!" }),
  });
  const loginBody = await login.json();
  assert.equal(login.status, 200);
  const setCookie = login.headers.getSetCookie?.() || [];
  const cookie =
    cookieFromSetCookie(setCookie) ||
    cookieFromSetCookie(login.headers.get("set-cookie"));

  const res = await fetch(`${BASE}/auth/security`, {
    headers: {
      Cookie: cookie,
      Origin: process.env.CLIENT_URL,
    },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.email?.current, emailReg);
  assert.ok(Array.isArray(body.sessions));

  // Simule transit proxy : Origin frontend transmis (comme /api/backend corrigé)
  const change = await fetch(`${BASE}/auth/email/request-verification`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      Origin: process.env.CLIENT_URL,
      Referer: `${process.env.CLIENT_URL}/admin/account/security`,
    },
    body: "{}",
  });
  // 200 ou message métier (déjà vérifié / cooldown) — pas 403 Origin
  assert.notEqual(change.status, 403);
  assert.notEqual(change.status, 401);
});

await test("HTTP revoke-others garde session courante", async () => {
  const login = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({ email: emailReg, password: "Register1!" }),
  });
  const loginBody = await login.json();
  const setCookie = login.headers.getSetCookie?.() || [];
  const cookie =
    cookieFromSetCookie(setCookie) ||
    cookieFromSetCookie(login.headers.get("set-cookie"));
  const auth = await resolveAccountToken(loginBody.token);
  assert.equal(auth.ok, true);

  // Créer une autre session
  await createAuthSession(auth.userId, { headers: {} }, auth.authTokenVersion);

  const res = await fetch(`${BASE}/auth/security/sessions/revoke-others`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      Origin: process.env.CLIENT_URL,
    },
    body: "{}",
  });
  assert.equal(res.status, 200);
  const still = await resolveAccountToken(loginBody.token);
  assert.equal(still.ok, true);
  const listed = await listAuthSessions(auth.userId, auth.sessionId);
  assert.ok(listed.every((s) => s.id === auth.sessionId || !s.current));
  assert.ok(listed.some((s) => s.current && s.id === auth.sessionId));
});

await test("cleanup", async () => {
  if (child) {
    child.kill("SIGTERM");
    child = null;
  }
  await prisma.user.deleteMany({
    where: {
      email: { in: [emailA, emailB, emailTaken, emailReg] },
    },
  });
});

await prisma.$disconnect();
if (failed) process.exit(1);
console.log("\nHTTP Lot 5 OK");
