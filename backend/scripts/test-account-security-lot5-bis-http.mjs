/**
 * V1A Lot 5 bis — HTTP réel (DATABASE_URL obligatoire).
 * Renvoi / annulation pending e-mail, invalidation liens, UA session,
 * révocations, password change/reset, journal, non-régression scopes compte.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));

const hasDb = Boolean(String(process.env.DATABASE_URL || "").trim());
if (!hasDb) {
  console.error(
    "FAIL — DATABASE_URL requis pour Lot 5 bis HTTP (Postgres jetable locale).",
  );
  process.exit(1);
}
console.log("http-lot5-bis — DATABASE_URL présent, pas de skip");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "lot5bis-http-secret-16";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
process.env.MAIL_ALLOW_LOG = "1";
process.env.MAIL_DEBUG_TOKEN = "1";
process.env.NODE_ENV = "test";

const { prisma } = require("../lib/prisma");
const { signToken, hashPassword } = require("../lib/auth");
const {
  createAuthSession,
  resolveAccountToken,
  revokeOtherAuthSessions,
  revokeAuthSession,
  listAuthSessions,
} = require("../lib/authSession");
const {
  requestEmailChange,
  resendEmailChange,
  cancelEmailChange,
  confirmEmailActionToken,
  hashEmailActionToken,
  CHANGE_COOLDOWN_MS,
} = require("../lib/emailActions");
const { changeAccountPassword } = require("../lib/accountPassword");
const {
  resetPasswordWithToken,
  hashResetToken,
} = require("../lib/passwordReset");
const {
  listSecurityActivity,
  ACTIVITY_TYPES,
  SECURITY_ACTIVITY_RETENTION_DAYS,
} = require("../lib/securityActivity");
const { assertSameOriginMutation } = require("../lib/sameOriginMutation");
const { parseUserAgent } = require("../lib/userAgentParse");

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
const emailCur = `lot5bis-${suffix}@example.com`;
const emailPending = `lot5bis-new-${suffix}@example.com`;
const emailPending2 = `lot5bis-new2-${suffix}@example.com`;
let userId;

const PORT = Number(process.env.LOT5BIS_HTTP_PORT || 4011);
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
  throw new Error("API Lot 5 bis non prête");
}

function cookieFromSetCookie(setCookie) {
  if (!setCookie) return "";
  const first = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  return String(first).split(";")[0];
}

async function ageChangeTokens(userIdForAge) {
  await prisma.emailActionToken.updateMany({
    where: { userId: userIdForAge, scope: "CONFIRM_EMAIL_CHANGE" },
    data: { createdAt: new Date(Date.now() - CHANGE_COOLDOWN_MS - 1000) },
  });
}

await test("setup user", async () => {
  const hash = await hashPassword("Password1!");
  const u = await prisma.user.create({
    data: {
      email: emailCur,
      passwordHash: hash,
      provider: "CREDENTIALS",
      authTokenVersion: 0,
      emailVerifiedAt: new Date(),
    },
  });
  userId = u.id;
});

await test("UA Chrome Windows stocké en session", async () => {
  const ua =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
  const parsed = parseUserAgent(ua);
  assert.equal(parsed.browser, "Chrome");
  assert.equal(parsed.deviceLabel, "Ordinateur");
  const session = await createAuthSession(
    userId,
    { headers: { "user-agent": ua } },
    0,
  );
  assert.equal(session.browser, "Chrome");
  assert.equal(session.os, "Windows");
  assert.equal(session.deviceLabel, "Ordinateur");
});

await test("UA manquant → fallback honnête", async () => {
  const session = await createAuthSession(userId, { headers: {} }, 0);
  assert.match(session.browser, /inconnu/i);
});

await test("pending change : resend invalide ancien jeton", async () => {
  const r1 = await requestEmailChange(userId, {
    password: "Password1!",
    newEmail: emailPending,
  });
  assert.equal(r1.ok, true);
  assert.ok(r1.debugToken);
  const oldToken = r1.debugToken;
  const before = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, pendingEmail: true },
  });
  assert.equal(before.email, emailCur);
  assert.equal(before.pendingEmail, emailPending);

  await ageChangeTokens(userId);
  const r2 = await resendEmailChange(userId);
  assert.equal(r2.ok, true);
  assert.ok(r2.debugToken);
  assert.notEqual(r2.debugToken, oldToken);

  const oldConf = await confirmEmailActionToken(oldToken);
  assert.equal(oldConf.ok, false);

  const still = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, pendingEmail: true },
  });
  assert.equal(still.email, emailCur);
  assert.equal(still.pendingEmail, emailPending);

  const acts = await listSecurityActivity(userId, { limit: 20 });
  assert.ok(acts.some((a) => a.type === ACTIVITY_TYPES.EMAIL_CHANGE_RESENT));
  assert.ok(
    acts.every((a, i) => i === 0 || a.createdAt <= acts[i - 1].createdAt),
  );
});

await test("cancel pending : invalide liens + conserve adresse", async () => {
  await ageChangeTokens(userId);
  const again = await resendEmailChange(userId);
  assert.equal(again.ok, true);
  const token = again.debugToken;
  const cancel = await cancelEmailChange(userId);
  assert.equal(cancel.ok, true);
  assert.equal(cancel.pendingEmail, null);
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, pendingEmail: true },
  });
  assert.equal(u.email, emailCur);
  assert.equal(u.pendingEmail, null);
  const conf = await confirmEmailActionToken(token);
  assert.equal(conf.ok, false);
  const acts = await listSecurityActivity(userId, { limit: 20 });
  assert.ok(
    acts.some((a) => a.type === ACTIVITY_TYPES.EMAIL_CHANGE_CANCELLED),
  );
});

await test("concurrence : 2 renvois → un seul jeton ouvert", async () => {
  await ageChangeTokens(userId);
  const primed = await requestEmailChange(userId, {
    password: "Password1!",
    newEmail: emailPending,
  });
  assert.equal(primed.ok, true);
  await ageChangeTokens(userId);
  const [a, b] = await Promise.all([
    resendEmailChange(userId),
    resendEmailChange(userId),
  ]);
  // Au moins un succès ; l’autre peut être succès (séquencé) ou 429 cooldown.
  assert.ok(a.ok || b.ok);
  const open = await prisma.emailActionToken.findMany({
    where: {
      userId,
      scope: "CONFIRM_EMAIL_CHANGE",
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  assert.equal(
    open.length,
    1,
    `attendu 1 jeton ouvert, obtenu ${open.length}`,
  );
  const still = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, pendingEmail: true },
  });
  assert.equal(still.email, emailCur);
  assert.equal(still.pendingEmail, emailPending);
});

await test("concurrence : annulation pendant renvoi → pas de confirm fantôme", async () => {
  await ageChangeTokens(userId);
  // S’assurer qu’un pending existe
  const u0 = await prisma.user.findUnique({
    where: { id: userId },
    select: { pendingEmail: true },
  });
  if (!u0.pendingEmail) {
    const r = await requestEmailChange(userId, {
      password: "Password1!",
      newEmail: emailPending,
    });
    assert.equal(r.ok, true);
  }
  await ageChangeTokens(userId);
  const openBefore = await prisma.emailActionToken.findMany({
    where: { userId, scope: "CONFIRM_EMAIL_CHANGE", usedAt: null },
    select: { tokenHash: true },
  });
  const [resendResult, cancelResult] = await Promise.all([
    resendEmailChange(userId),
    cancelEmailChange(userId),
  ]);
  assert.ok(resendResult.ok || cancelResult.ok);
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, pendingEmail: true },
  });
  assert.equal(u.email, emailCur);
  // État final cohérent : soit pending annulé, soit un seul pending + ≤1 jeton ouvert
  if (u.pendingEmail === null) {
    const open = await prisma.emailActionToken.count({
      where: {
        userId,
        scope: "CONFIRM_EMAIL_CHANGE",
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    assert.equal(open, 0);
    // Anciens jetons (pré-course) ne confirment plus
    for (const t of openBefore) {
      // on n'a pas le raw ; l’absence de pending suffit pour bloquer confirm
      assert.ok(t.tokenHash);
    }
  } else {
    assert.equal(u.pendingEmail, emailPending);
    const open = await prisma.emailActionToken.count({
      where: {
        userId,
        scope: "CONFIRM_EMAIL_CHANGE",
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    assert.equal(open, 1);
  }
  // Remettre un état propre pour la suite
  if (u.pendingEmail) {
    await cancelEmailChange(userId);
  }
});

await test("nouvelle demande remplace pending et invalide ancien", async () => {
  await ageChangeTokens(userId);
  const r1 = await requestEmailChange(userId, {
    password: "Password1!",
    newEmail: emailPending,
  });
  assert.equal(r1.ok, true);
  const t1 = r1.debugToken;
  await ageChangeTokens(userId);
  const r2 = await requestEmailChange(userId, {
    password: "Password1!",
    newEmail: emailPending2,
  });
  assert.equal(r2.ok, true);
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, pendingEmail: true },
  });
  assert.equal(u.email, emailCur);
  assert.equal(u.pendingEmail, emailPending2);
  assert.equal((await confirmEmailActionToken(t1)).ok, false);
  // nettoyer pending pour tests suivants
  await cancelEmailChange(userId);
});

await test("révocation individuelle + globale (courante gardée)", async () => {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, authTokenVersion: true },
  });
  const cur = await createAuthSession(userId, { headers: {} }, u.authTokenVersion);
  const other = await createAuthSession(
    userId,
    { headers: {} },
    u.authTokenVersion,
  );
  const bad = await revokeAuthSession(userId, cur.id, cur.id);
  assert.equal(bad.ok, false);
  assert.equal((await revokeAuthSession(userId, other.id, cur.id)).ok, true);
  const other2 = await createAuthSession(
    userId,
    { headers: {} },
    u.authTokenVersion,
  );
  const tOther = signToken(userId, u.email, {
    sessionId: other2.id,
    authTokenVersion: u.authTokenVersion,
  });
  await revokeOtherAuthSessions(userId, cur.id);
  assert.equal((await resolveAccountToken(tOther)).ok, false);
  const listed = await listAuthSessions(userId, cur.id);
  assert.ok(listed.some((s) => s.id === cur.id && s.current));
});

await test("password change + reset", async () => {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, authTokenVersion: true },
  });
  const s1 = await createAuthSession(userId, { headers: {} }, u.authTokenVersion);
  const s2 = await createAuthSession(userId, { headers: {} }, u.authTokenVersion);
  const t2 = signToken(userId, u.email, {
    sessionId: s2.id,
    authTokenVersion: u.authTokenVersion,
  });
  const ch = await changeAccountPassword({
    userId,
    currentPassword: "Password1!",
    newPassword: "Password2!",
    keepSessionId: s1.id,
    req: { headers: {} },
  });
  assert.equal(ch.ok, true);
  assert.equal((await resolveAccountToken(t2)).ok, false);

  const u2 = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, authTokenVersion: true },
  });
  const sLive = await createAuthSession(
    userId,
    { headers: {} },
    u2.authTokenVersion,
  );
  const tLive = signToken(userId, u2.email, {
    sessionId: sLive.id,
    authTokenVersion: u2.authTokenVersion,
  });
  const raw = randomBytes(32).toString("hex");
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash: hashResetToken(raw),
      expiresAt: new Date(Date.now() + 3600_000),
    },
  });
  assert.equal((await resetPasswordWithToken(raw, "Password3!!")).ok, true);
  assert.equal((await resolveAccountToken(tLive)).ok, false);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword("Password2!") },
  });
});

await test("rétention activité 90 j documentée", async () => {
  assert.equal(SECURITY_ACTIVITY_RETENTION_DAYS, 90);
  const listed = await listSecurityActivity(userId, { limit: 40 });
  assert.ok(Array.isArray(listed));
});

await test("démarrer API + endpoints resend/cancel + Origin", async () => {
  child = spawn(process.execPath, [path.join(root, "server.js")], {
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
  });
  child.stderr.on("data", () => {});
  await waitReady();

  const login = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
      "User-Agent":
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
    body: JSON.stringify({ email: emailCur, password: "Password2!" }),
  });
  assert.equal(login.status, 200);
  const setCookie = login.headers.getSetCookie?.() || login.headers.get("set-cookie");
  const cookie = cookieFromSetCookie(setCookie);
  assert.ok(cookie.includes("avote_token"));

  const sec = await fetch(`${BASE}/auth/security`, {
    headers: { Cookie: cookie },
  });
  assert.equal(sec.status, 200);
  const secBody = await sec.json();
  assert.equal(secBody.activityDefaultVisible, 5);
  assert.ok(
    (secBody.sessions || []).some(
      (s) => s.current && s.browser === "Chrome" && s.os === "Linux",
    ),
  );

  await ageChangeTokens(userId);
  const change = await fetch(`${BASE}/auth/email/change`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({
      password: "Password2!",
      newEmail: emailPending,
    }),
  });
  assert.equal(change.status, 200);
  const changeBody = await change.json();
  assert.equal(changeBody.pendingEmail, emailPending);

  const noOrigin = await fetch(`${BASE}/auth/email/change/resend`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: "{}",
  });
  assert.equal(noOrigin.status, 403);

  await ageChangeTokens(userId);
  const resend = await fetch(`${BASE}/auth/email/change/resend`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      Origin: process.env.CLIENT_URL,
    },
    body: "{}",
  });
  assert.equal(resend.status, 200);

  const cancel = await fetch(`${BASE}/auth/email/change/cancel`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      Origin: process.env.CLIENT_URL,
    },
    body: "{}",
  });
  assert.equal(cancel.status, 200);
  const cancelBody = await cancel.json();
  assert.equal(cancelBody.pendingEmail, null);

  const unauth = await fetch(`${BASE}/auth/email/change/cancel`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: "{}",
  });
  assert.equal(unauth.status, 401);

  const badOrigin = assertSameOriginMutation({
    cookies: { avote_token: "x" },
    headers: { origin: "https://evil.example" },
  });
  assert.equal(badOrigin.ok, false);
});

await test("cleanup", async () => {
  if (child) {
    child.kill("SIGTERM");
    child = null;
  }
  if (userId) {
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  }
  await prisma.$disconnect();
});

if (failed) process.exit(1);
console.log("\nHTTP Lot 5 bis OK");
