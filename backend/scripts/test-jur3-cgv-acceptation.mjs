/**
 * JUR.3 — validation backend CGV (unitaire + HTTP si DATABASE_URL).
 * node backend/scripts/test-jur3-cgv-acceptation.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));
const {
  CURRENT_CGV_VERSION,
  parseCgvAcceptanceInput,
  CGV_DOCUMENT_CONTENT,
} = require("../lib/cgvAcceptance");
const { CURRENT_CGU_VERSION, CGU_DOCUMENT_CONTENT } = require("../lib/cguAcceptance");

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
  const missing = parseCgvAcceptanceInput({});
  assert.equal(missing.ok, false);
  assert.equal(missing.code, "CGV_ACCEPTANCE_REQUIRED");
  const falsy = parseCgvAcceptanceInput({ cgvAccepted: false });
  assert.equal(falsy.ok, false);
  const ok = parseCgvAcceptanceInput({
    cgvAccepted: true,
    cgvVersion: CURRENT_CGV_VERSION,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.version, CURRENT_CGV_VERSION);
  const badVersion = parseCgvAcceptanceInput({
    cgvAccepted: true,
    cgvVersion: "cgv-old",
  });
  assert.equal(badVersion.ok, false);
  assert.equal(badVersion.code, "CGV_VERSION_UNKNOWN");
});

await test("archive CGV : texte version courante, MODE TEST, pas de médiateur inventé", async () => {
  assert.equal(CURRENT_CGV_VERSION, "cgv-2026-12-30-2");
  assert.match(CGV_DOCUMENT_CONTENT, /cgv-2026-12-30-2/);
  assert.match(CGV_DOCUMENT_CONTENT, /MODE TEST Stripe uniquement/);
  assert.match(CGV_DOCUMENT_CONTENT, /9,49 €/);
  assert.match(CGV_DOCUMENT_CONTENT, /79,99 €/);
  assert.match(CGV_DOCUMENT_CONTENT, /offre sur devis/);
  assert.match(CGV_DOCUMENT_CONTENT, /aucun médiateur/);
  assert.match(CGV_DOCUMENT_CONTENT, /n’est donc pas écarté/);
  assert.match(CGV_DOCUMENT_CONTENT, /293 B/);
  assert.match(CGV_DOCUMENT_CONTENT, /communication@avote\.app/);
  assert.match(CGV_DOCUMENT_CONTENT, /contact@avote\.app/);
  assert.doesNotMatch(CGV_DOCUMENT_CONTENT, /press@avote\.app|hello@avote\.app/);
});

await test("archive CGU JUR.2 intacte, version courante additive", async () => {
  const {
    CGU_DOCUMENT_CONTENT_2026_12_29,
    CGU_DOCUMENT_CONTENT_2026_12_30,
  } = require("../lib/cguAcceptance");
  assert.equal(CURRENT_CGU_VERSION, "cgu-2026-12-31-2");
  assert.match(CGU_DOCUMENT_CONTENT, /cgu-2026-12-31-2/);
  assert.match(CGU_DOCUMENT_CONTENT, /article 28/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_29, /cgu-2026-12-29/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_29, /press@avote\.app/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_30, /cgu-2026-12-30/);
  assert.match(CGU_DOCUMENT_CONTENT_2026_12_30, /n’est pas encore proposé/);
  assert.doesNotMatch(CGU_DOCUMENT_CONTENT, /press@avote\.app/);
  assert.doesNotMatch(CGU_DOCUMENT_CONTENT, /n’est pas encore proposé/);
});

await test("verrou Stripe LIVE inchangé", async () => {
  const guard = readFileSync(path.join(root, "lib/stripeModeGuard.js"), "utf8");
  assert.match(guard, /sk_live_/);
  assert.match(guard, /STRIPE_TEST_REQUIRED/);
});

const hasDb = Boolean(String(process.env.DATABASE_URL || "").trim());
if (!hasDb) {
  console.log("skip HTTP — DATABASE_URL absent");
  if (failed > 0) process.exit(1);
  console.log("\nJUR.3 unit checks passed");
  process.exit(0);
}

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "jur3-http-secret-min-16chars";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
process.env.MAIL_ALLOW_LOG = "1";
process.env.NODE_ENV = "test";

const { prisma } = require("../lib/prisma");
const { hashPassword } = require("../lib/auth");
const { CURRENT_CGU_VERSION: CGU_VERSION } = require("../lib/cguAcceptance");

const suffix = randomBytes(4).toString("hex");
const PORT = Number(process.env.JUR3_HTTP_PORT || 4023);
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
  throw new Error("API JUR.3 non prête");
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

async function registerAndLogin() {
  const email = `jur3-${suffix}-${randomBytes(2).toString("hex")}@example.com`;
  const register = await fetch(`${BASE}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({
      email,
      password: "Register1!",
      cguAccepted: true,
      cguVersion: CGU_VERSION,
    }),
  });
  const body = await register.json().catch(() => ({}));
  assert.equal(register.status, 201, JSON.stringify(body));
  return { email, token: body.token, userId: body.user?.id || body.id };
}

await test("checkout sans acceptation CGV refusée", async () => {
  const { token } = await registerAndLogin();
  const res = await fetch(`${BASE}/billing/create-checkout-session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({ pack: 50, quantity: 1 }),
  });
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 400, JSON.stringify(body));
  assert.equal(body.code, "CGV_ACCEPTANCE_REQUIRED");
});

await test("topup sans acceptation CGV refusée", async () => {
  const { token } = await registerAndLogin();
  const res = await fetch(
    `${BASE}/events/evt_missing/billing/create-topup-session`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Origin: process.env.CLIENT_URL,
      },
      body: JSON.stringify({ pack: 50 }),
    },
  );
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 400, JSON.stringify(body));
  assert.equal(body.code, "CGV_ACCEPTANCE_REQUIRED");
});

await test("checkout avec acceptation : Stripe TEST ou refus CGV levé", async () => {
  const { token, email } = await registerAndLogin();
  const user = await prisma.user.findUnique({ where: { email } });
  assert.ok(user);
  const before = Date.now() - 2000;
  const res = await fetch(`${BASE}/billing/create-checkout-session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      Origin: process.env.CLIENT_URL,
    },
    body: JSON.stringify({
      pack: 50,
      quantity: 1,
      cgvAccepted: true,
      cgvVersion: CURRENT_CGV_VERSION,
    }),
  });
  const body = await res.json().catch(() => ({}));
  assert.notEqual(body.code, "CGV_ACCEPTANCE_REQUIRED");
  if (res.ok && typeof body.url === "string") {
    const rows = await prisma.cgvAcceptance.findMany({
      where: { userId: user.id },
    });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].version, CURRENT_CGV_VERSION);
    assert.equal(rows[0].checkoutKind, "activation");
    assert.ok(rows[0].stripeSessionId);
    assert.ok(rows[0].acceptedAt.getTime() >= before);
    const doc = await prisma.cgvDocumentVersion.findUnique({
      where: { version: CURRENT_CGV_VERSION },
    });
    assert.ok(doc);
    assert.match(doc.content, /Conditions générales de vente/);
  } else {
    assert.ok(
      res.status === 503 || res.status === 500,
      `statut inattendu ${res.status} ${JSON.stringify(body)}`,
    );
  }
});

await test("texte de version CGV publié accessible", async () => {
  const res = await fetch(`${BASE}/billing/cgv/versions/${CURRENT_CGV_VERSION}`);
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(body.version, CURRENT_CGV_VERSION);
  assert.match(String(body.content || ""), /MODE TEST/);
});

if (child) {
  child.kill("SIGTERM");
}
await prisma.$disconnect().catch(() => {});

if (failed > 0) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log("\nAll JUR.3 backend checks passed");
