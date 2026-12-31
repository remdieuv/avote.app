/**
 * JUR.2 — validation backend CGU (unitaire + HTTP si DATABASE_URL).
 * node backend/scripts/test-jur2-cgu-acceptation.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));
const {
  CURRENT_CGU_VERSION,
  parseCguAcceptanceInput,
  CGU_DOCUMENT_CONTENT,
} = require("../lib/cguAcceptance");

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

await test("parse : refus sans acceptation", async () => {
  const missing = parseCguAcceptanceInput({});
  assert.equal(missing.ok, false);
  assert.equal(missing.code, "CGU_ACCEPTANCE_REQUIRED");
  const falsy = parseCguAcceptanceInput({ cguAccepted: false });
  assert.equal(falsy.ok, false);
  const ok = parseCguAcceptanceInput({
    cguAccepted: true,
    cguVersion: CURRENT_CGU_VERSION,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.version, CURRENT_CGU_VERSION);
  const badVersion = parseCguAcceptanceInput({
    cguAccepted: true,
    cguVersion: "cgu-old",
  });
  assert.equal(badVersion.ok, false);
  assert.equal(badVersion.code, "CGU_VERSION_UNKNOWN");
});

await test("archive : texte version courante retrouvable", async () => {
  assert.match(CGU_DOCUMENT_CONTENT, /cgu-2026-12-31/);
  assert.match(CGU_DOCUMENT_CONTENT, /article 28/);
  assert.match(CGU_DOCUMENT_CONTENT, /Mes données personnelles/);
  assert.match(CGU_DOCUMENT_CONTENT, /traitée manuellement/);
  assert.doesNotMatch(
    CGU_DOCUMENT_CONTENT,
    /aucune interface de suppression en libre-service/,
  );
});

const hasDb = Boolean(String(process.env.DATABASE_URL || "").trim());
if (!hasDb) {
  console.log("skip HTTP — DATABASE_URL absent");
  if (failed > 0) process.exit(1);
  console.log("\nJUR.2 unit checks passed");
  process.exit(0);
}

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "jur2-http-secret-min-16chars";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
process.env.MAIL_ALLOW_LOG = "1";
process.env.NODE_ENV = "test";

const { prisma } = require("../lib/prisma");
const { hashPassword } = require("../lib/auth");

const suffix = randomBytes(4).toString("hex");
const PORT = Number(process.env.JUR2_HTTP_PORT || 4022);
const BASE = `http://127.0.0.1:${PORT}`;
let child = null;

async function waitReady(ms = 25000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(`${BASE}/`);
      if (res.ok || res.status < 500) return;
    } catch {
      /* retry */
    }
    await sleep(200);
  }
  throw new Error("API JUR.2 non prête");
}

await test("démarrer API", async () => {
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
      NODE_ENV: "test",
      ENABLE_TIMERS: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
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
    console.error(bootLog.slice(-2500));
    throw e;
  }
});

await test("Google reste reporté", async () => {
  const res = await fetch(`${BASE}/auth/google`);
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 501);
  assert.equal(body.code, "GOOGLE_AUTH_DEFERRED");
});

await test("inscription sans acceptation refusée", async () => {
  const email = `jur2-no-${suffix}@example.com`;
  const res = await fetch(`${BASE}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({ email, password: "Register1!" }),
  });
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 400, JSON.stringify(body));
  assert.equal(body.code, "CGU_ACCEPTANCE_REQUIRED");
  const created = await prisma.user.findUnique({ where: { email } });
  assert.equal(created, null);
});

await test("inscription avec acceptation enregistre version et horodatage", async () => {
  const email = `jur2-ok-${suffix}@example.com`;
  const before = Date.now() - 2000;
  const res = await fetch(`${BASE}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({
      email,
      password: "Register1!",
      cguAccepted: true,
      cguVersion: CURRENT_CGU_VERSION,
    }),
  });
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 201, JSON.stringify(body));
  const user = await prisma.user.findUnique({ where: { email } });
  assert.ok(user);
  const rows = await prisma.cguAcceptance.findMany({
    where: { userId: user.id },
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].version, CURRENT_CGU_VERSION);
  assert.ok(rows[0].acceptedAt instanceof Date);
  assert.ok(rows[0].acceptedAt.getTime() >= before);
  const doc = await prisma.cguDocumentVersion.findUnique({
    where: { version: CURRENT_CGU_VERSION },
  });
  assert.ok(doc);
  assert.match(doc.content, /Conditions générales/);
});

await test("compte existant : pas d’acceptation fictive, puis acceptation explicite", async () => {
  const email = `jur2-old-${suffix}@example.com`;
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword("Register1!"),
      provider: "CREDENTIALS",
    },
  });
  const before = await prisma.cguAcceptance.count({ where: { userId: user.id } });
  assert.equal(before, 0);

  const login = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({ email, password: "Register1!" }),
  });
  const loginBody = await login.json().catch(() => ({}));
  assert.equal(login.status, 200, JSON.stringify(loginBody));
  const stillNone = await prisma.cguAcceptance.count({
    where: { userId: user.id },
  });
  assert.equal(stillNone, 0);

  const me = await fetch(`${BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${loginBody.token}` },
  });
  const meBody = await me.json().catch(() => ({}));
  assert.equal(me.status, 200, JSON.stringify(meBody));
  assert.equal(meBody.cgu?.required, true);

  const refuse = await fetch(`${BASE}/auth/cgu/accept`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${loginBody.token}`,
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({ cguAccepted: false }),
  });
  assert.equal(refuse.status, 400);

  const accept = await fetch(`${BASE}/auth/cgu/accept`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${loginBody.token}`,
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({
      cguAccepted: true,
      cguVersion: CURRENT_CGU_VERSION,
    }),
  });
  const acceptBody = await accept.json().catch(() => ({}));
  assert.equal(accept.status, 200, JSON.stringify(acceptBody));
  const rows = await prisma.cguAcceptance.findMany({
    where: { userId: user.id },
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].version, CURRENT_CGU_VERSION);

  const me2 = await fetch(`${BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${loginBody.token}` },
  });
  const me2Body = await me2.json().catch(() => ({}));
  assert.equal(me2Body.cgu?.required, false);
});

await test("texte de version publié accessible", async () => {
  const res = await fetch(`${BASE}/auth/cgu/versions/${CURRENT_CGU_VERSION}`);
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(body.version, CURRENT_CGU_VERSION);
  assert.match(String(body.content || ""), /pseudonymisée/);
});

await test("participation publique sans compte toujours joignable", async () => {
  const res = await fetch(`${BASE}/`);
  assert.ok(res.status < 500);
});

if (child) {
  child.kill("SIGTERM");
}
await prisma.$disconnect().catch(() => {});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll JUR.2 backend checks passed");
