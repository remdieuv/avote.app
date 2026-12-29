/**
 * SEC.1 — auth des commandes Socket.IO de projection.
 * Base locale jetable obligatoire pour le volet HTTP/socket.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));

const {
  readCookieValue,
  readSocketAccountToken,
} = require("../lib/socketProjectionAuth");

let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`ok — ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL — ${name}`);
    console.error(e);
  }
}

await test("lecture jeton handshake : auth, Bearer, cookie", () => {
  assert.equal(readCookieValue("a=1; avote_token=abc; b=2", "avote_token"), "abc");
  assert.equal(
    readSocketAccountToken({ handshake: { auth: { token: " tok-auth " } } }),
    "tok-auth",
  );
  assert.equal(
    readSocketAccountToken({
      handshake: { headers: { authorization: "Bearer tok-bearer" } },
    }),
    "tok-bearer",
  );
  assert.equal(
    readSocketAccountToken({
      handshake: { headers: { cookie: "avote_token=tok-cookie" } },
    }),
    "tok-cookie",
  );
  assert.equal(readSocketAccountToken({ handshake: { auth: {} } }), null);
});

await test("handlers projection exigent l’auth propriétaire", () => {
  const src = readFileSync(path.join(root, "server.js"), "utf8");
  for (const ev of ["screen:action", "screen:auto_rotate", "screen:b_mode"]) {
    const idx = src.indexOf(`socket.on("${ev}"`);
    assert.ok(idx > 0, ev);
    const block = src.slice(idx, idx + 900);
    assert.ok(
      block.includes("authorizeProjectionSocketCommand"),
      `${ev} doit vérifier les droits`,
    );
  }
  const joinIdx = src.indexOf('socket.on("join_event"');
  const joinBlock = src.slice(joinIdx, joinIdx + 400);
  assert.equal(joinBlock.includes("authorizeProjectionSocketCommand"), false);
  const screenJoinIdx = src.indexOf('socket.on("screen:join"');
  const screenJoinBlock = src.slice(screenJoinIdx, screenJoinIdx + 400);
  assert.equal(
    screenJoinBlock.includes("authorizeProjectionSocketCommand"),
    false,
  );
  assert.ok(src.includes('app.get("/auth/socket-token", requireAuth'));
});

function localTestDatabaseUrl() {
  const url = String(process.env.DATABASE_URL || "");
  if (!url) return null;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname;
  const db = parsed.pathname.replace(/^\//, "");
  if (host !== "localhost" && host !== "127.0.0.1") return null;
  if (!db || db === "avote" || /prod|staging/i.test(db)) return null;
  return url;
}

const dbUrl = localTestDatabaseUrl();
if (!dbUrl) {
  if (failed > 0) {
    console.error(`\n${failed} test(s) en échec`);
    process.exit(1);
  }
  console.error("FAIL — DATABASE_URL locale de test obligatoire pour le volet socket.");
  process.exit(1);
}

process.env.JWT_SECRET = process.env.JWT_SECRET || "sec1-socket-secret-min16";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
process.env.NODE_ENV = "test";

const { PrismaClient } = require("@prisma/client");
const { hashPassword, signToken } = require("../lib/auth");
const { createAuthSession } = require("../lib/authSession");
const { io } = require("socket.io-client");

const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
const stamp = Date.now();
const PORT = Number(process.env.SEC1_SOCKET_PORT || 4031);
const BASE = `http://127.0.0.1:${PORT}`;
let child = null;

async function waitReady(ms = 25000) {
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
  throw new Error("API SEC.1 non prête");
}

function connectSocket(opts = {}) {
  const socket = io(BASE, {
    transports: ["websocket"],
    ...opts,
  });
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("socket timeout")), 8000);
    socket.on("connect", () => {
      clearTimeout(t);
      resolve(socket);
    });
    socket.on("connect_error", (err) => {
      clearTimeout(t);
      reject(err);
    });
  });
}

function collect(socket, event) {
  const items = [];
  socket.on(event, (payload) => items.push(payload));
  return items;
}

async function tokenFor(user) {
  const session = await createAuthSession(
    user.id,
    { headers: { "user-agent": "SEC1" } },
    user.authTokenVersion || 0,
  );
  return signToken(user.id, user.email, {
    sessionId: session.id,
    authTokenVersion: user.authTokenVersion || 0,
  });
}

child = spawn(process.execPath, ["server.js"], {
  cwd: root,
  env: {
    ...process.env,
    PORT: String(PORT),
    DATABASE_URL: dbUrl,
    DIRECT_URL: dbUrl,
  },
  stdio: ["ignore", "ignore", "pipe"],
});
child.stderr.on("data", (d) => process.stderr.write(d));

try {
  await waitReady();

  const owner = await prisma.user.create({
    data: {
      email: `sec1-owner-${stamp}@example.test`,
      passwordHash: await hashPassword("Sec1-Owner-Test!"),
      authTokenVersion: 0,
    },
  });
  const stranger = await prisma.user.create({
    data: {
      email: `sec1-other-${stamp}@example.test`,
      passwordHash: await hashPassword("Sec1-Other-Test!"),
      authTokenVersion: 0,
    },
  });
  const event = await prisma.event.create({
    data: {
      title: `SEC1 ${stamp}`,
      slug: `sec1-${stamp}`,
      userId: owner.id,
      screenDisplayState: "WAITING",
    },
  });
  const ownerToken = await tokenFor(owner);
  const strangerToken = await tokenFor(stranger);

  await test("GET /auth/socket-token refuse l’anonyme et sert le compte", async () => {
    const anon = await fetch(`${BASE}/auth/socket-token`);
    assert.equal(anon.status, 401);
    const ok = await fetch(`${BASE}/auth/socket-token`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(ok.status, 200);
    const body = await ok.json();
    assert.equal(body.token, ownerToken);
  });

  await test("écran public : join anonyme reste possible", async () => {
    const screen = await connectSocket();
    screen.emit("join_event", event.id);
    screen.emit("screen:join", { eventId: event.id, screenId: "main" });
    await sleep(250);
    assert.ok(screen.connected);
    screen.close();
  });

  await test("commande projection anonyme : état inchangé", async () => {
    const screen = await connectSocket();
    const updates = collect(screen, "screen:update");
    screen.emit("screen:join", { eventId: event.id });
    await sleep(80);
    const attacker = await connectSocket();
    attacker.emit("screen:action", { eventId: event.id, type: "BLACK" });
    attacker.emit("screen:auto_rotate", { eventId: event.id, enabled: true });
    attacker.emit("screen:b_mode", {
      eventId: event.id,
      independent: true,
      syncDisplayState: "black",
    });
    await sleep(300);
    const fresh = await prisma.event.findUnique({
      where: { id: event.id },
      select: { screenDisplayState: true },
    });
    assert.equal(fresh.screenDisplayState, "WAITING");
    assert.equal(updates.length, 0);
    attacker.close();
    screen.close();
  });

  await test("compte non propriétaire : commandes refusées", async () => {
    const screen = await connectSocket();
    const updates = collect(screen, "screen:update");
    screen.emit("screen:join", { eventId: event.id });
    await sleep(80);
    const other = await connectSocket({ auth: { token: strangerToken } });
    other.emit("screen:action", { eventId: event.id, type: "RESULTS" });
    other.emit("screen:b_mode", { eventId: event.id, independent: true });
    await sleep(300);
    const fresh = await prisma.event.findUnique({
      where: { id: event.id },
      select: { screenDisplayState: true },
    });
    assert.equal(fresh.screenDisplayState, "WAITING");
    assert.equal(updates.length, 0);
    other.close();
    screen.close();
  });

  await test("propriétaire : screen:action met à jour l’écran", async () => {
    const screen = await connectSocket();
    const updates = collect(screen, "screen:update");
    screen.emit("screen:join", { eventId: event.id });
    await sleep(80);
    const regie = await connectSocket({ auth: { token: ownerToken } });
    regie.emit("screen:action", { eventId: event.id, type: "BLACK" });
    await sleep(350);
    const fresh = await prisma.event.findUnique({
      where: { id: event.id },
      select: { screenDisplayState: true },
    });
    assert.equal(fresh.screenDisplayState, "BLACK");
    assert.ok(updates.some((p) => String(p.displayState).toLowerCase() === "black"));
    regie.close();
    screen.close();
  });

  await test("propriétaire via cookie handshake : auto_rotate et b_mode", async () => {
    const screen = await connectSocket();
    const rotates = collect(screen, "screen:auto_rotate");
    const modes = collect(screen, "screen:b_mode");
    screen.emit("screen:join", { eventId: event.id, screenId: "b" });
    await sleep(80);
    const regie = await connectSocket({
      extraHeaders: { Cookie: `avote_token=${ownerToken}` },
    });
    regie.emit("screen:auto_rotate", { eventId: event.id, enabled: true });
    regie.emit("screen:b_mode", {
      eventId: event.id,
      independent: true,
    });
    regie.emit("screen:action", {
      eventId: event.id,
      type: "WAITING",
      screenId: "b",
    });
    await sleep(350);
    assert.ok(rotates.some((p) => p.enabled === true));
    assert.ok(modes.some((p) => p.independent === true));
    const fresh = await prisma.event.findUnique({
      where: { id: event.id },
      select: { screenDisplayState: true },
    });
    assert.equal(fresh.screenDisplayState, "BLACK");
    regie.close();
    screen.close();
  });

  await test("jeton invalide : commande ignorée", async () => {
    await prisma.event.update({
      where: { id: event.id },
      data: { screenDisplayState: "WAITING" },
    });
    const bad = await connectSocket({ auth: { token: "not-a-valid-token" } });
    bad.emit("screen:action", { eventId: event.id, type: "QUESTION" });
    await sleep(250);
    const fresh = await prisma.event.findUnique({
      where: { id: event.id },
      select: { screenDisplayState: true },
    });
    assert.equal(fresh.screenDisplayState, "WAITING");
    bad.close();
  });
} catch (e) {
  failed += 1;
  console.error(e);
} finally {
  child?.kill("SIGTERM");
  await prisma.$disconnect();
}

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests SEC.1 socket projection OK");
