/**
 * RESET.3.2 — rejeu TEST HTTP + socket, base locale jetable uniquement.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("../package.json"));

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
  console.error("FAIL — DATABASE_URL locale de test obligatoire.");
  process.exit(1);
}

process.env.JWT_SECRET = process.env.JWT_SECRET || "reset32-http-secret-min-16";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
process.env.NODE_ENV = "test";

const { PrismaClient } = require("@prisma/client");
const { hashPassword, signToken } = require("../lib/auth");
const { createAuthSession } = require("../lib/authSession");
const { io } = require("socket.io-client");

const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
const stamp = Date.now();
const PORT = Number(process.env.RESET32_HTTP_PORT || 4023);
const BASE = `http://127.0.0.1:${PORT}`;
let child = null;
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
  throw new Error("API RESET.3.2 non prête");
}

async function authHeader(user) {
  const session = await createAuthSession(
    user.id,
    { headers: { "user-agent": "RESET32" } },
    0,
  );
  const token = signToken(user.id, user.email, {
    sessionId: session.id,
    authTokenVersion: 0,
  });
  return { Authorization: `Bearer ${token}` };
}

function waitForReset(socket, pollId, ms = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("signal de rejeu absent"));
    }, ms);
    function onLive(payload) {
      if (payload?.participationResetPollId === pollId) {
        cleanup();
        resolve(payload);
      }
    }
    function onPoll(payload) {
      if (payload?.participationResetPollId === pollId) {
        cleanup();
        resolve(payload);
      }
    }
    function cleanup() {
      clearTimeout(timer);
      socket.off("event_live_updated", onLive);
      socket.off("poll_updated", onPoll);
    }
    socket.on("event_live_updated", onLive);
    socket.on("poll_updated", onPoll);
  });
}

const hash = await hashPassword("Reset32-Test!");
const owner = await prisma.user.create({
  data: {
    email: `reset32-owner-${stamp}@example.test`,
    passwordHash: hash,
    eventCredits: 1,
    authTokenVersion: 0,
  },
});

async function seedPoll(type, extra = {}) {
  const suffix = extra.consultationMode === "SELF_SERVICE" ? "ss" : "live";
  const event = await prisma.event.create({
    data: {
      userId: owner.id,
      title: `RESET32 ${type} ${suffix}`,
      slug: `reset32-${type.toLowerCase()}-${suffix}-${stamp}`,
      status: "LIVE",
      visibility: "PUBLIC",
      consultationMode: extra.consultationMode || "LIVE",
      selfServiceOpen: extra.consultationMode === "SELF_SERVICE",
      isLiveConsumed: false,
      voteState: "CLOSED",
      liveState: "WAITING",
      displayState: "WAITING",
      participantsLimit: 50,
    },
  });
  const poll = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: type,
      question: type,
      type,
      status: "CLOSED",
      order: 0,
      openTextPublic: false,
      options:
        type === "SINGLE_CHOICE" || type === "RANKING"
          ? {
              create: [
                { label: "A", order: 0 },
                { label: "B", order: 1 },
                { label: "C", order: 2 },
              ],
            }
          : undefined,
    },
    include: { options: true },
  });
  await prisma.event.update({
    where: { id: event.id },
    data: {
      activePollId: poll.id,
      selfServiceSelectedPollIds:
        extra.consultationMode === "SELF_SERVICE" ? [poll.id] : undefined,
    },
  });
  return { event, poll };
}

const liveChoice = await seedPoll("SINGLE_CHOICE");
const liveText = await seedPoll("OPEN_TEXT");
const liveCloud = await seedPoll("WORD_CLOUD");
const liveRanking = await seedPoll("RANKING");
const ssText = await seedPoll("OPEN_TEXT", { consultationMode: "SELF_SERVICE" });

await prisma.vote.create({
  data: {
    pollId: liveChoice.poll.id,
    optionId: liveChoice.poll.options[0].id,
    voterSessionId: "sess-choice",
  },
});
await prisma.pollContribution.create({
  data: {
    pollId: liveText.poll.id,
    voterSessionId: "sess-text",
    text: "texte prive",
    status: "PENDING",
  },
});
await prisma.pollContribution.create({
  data: {
    pollId: liveCloud.poll.id,
    voterSessionId: "sess-cloud",
    text: "nuage",
    normalizedTerm: "nuage",
    status: "PENDING",
  },
});
await prisma.pollWordTerm.create({
  data: {
    pollId: liveCloud.poll.id,
    normalizedTerm: "nuage",
    displayText: "nuage",
    status: "PENDING",
  },
});
await prisma.pollRanking.createMany({
  data: liveRanking.poll.options.map((option, index) => ({
    pollId: liveRanking.poll.id,
    optionId: option.id,
    voterSessionId: "sess-rank",
    position: index + 1,
  })),
});
await prisma.pollContribution.create({
  data: {
    pollId: ssText.poll.id,
    voterSessionId: "sess-ss",
    text: "catalogue",
    status: "PENDING",
  },
});

child = spawn(process.execPath, [path.join(root, "server.js")], {
  cwd: root,
  env: {
    ...process.env,
    PORT: String(PORT),
    DATABASE_URL: dbUrl,
    DIRECT_URL: process.env.DIRECT_URL || dbUrl,
    JWT_SECRET: process.env.JWT_SECRET,
    CLIENT_URL: process.env.CLIENT_URL,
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
  child.kill("SIGTERM");
  throw e;
}

const ownerAuth = await authHeader(owner);

async function replayAndAssert(fixture, sessionId, label) {
  const socket = io(BASE, { transports: ["websocket"] });
  await new Promise((resolve, reject) => {
    socket.on("connect", resolve);
    socket.on("connect_error", reject);
  });
  socket.emit("join_event", fixture.event.id);
  socket.emit("join_poll", fixture.poll.id);
  await sleep(150);
  const signalPromise = waitForReset(socket, fixture.poll.id);
  const res = await fetch(`${BASE}/polls/${fixture.poll.id}/replay-test`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...ownerAuth },
    body: JSON.stringify({}),
  });
  const body = await res.json().catch(() => ({}));
  assert.equal(res.status, 200, `${label} replay ${res.status} ${JSON.stringify(body)}`);
  const signal = await signalPromise;
  assert.equal(signal.participationResetPollId, fixture.poll.id);
  assert.equal(signal.pendingCount, undefined);
  const statusRes = await fetch(
    `${BASE}/polls/${fixture.poll.id}/participation-status?voterSessionId=${encodeURIComponent(sessionId)}`,
    { headers: ownerAuth },
  );
  assert.equal(statusRes.status, 200);
  const status = await statusRes.json();
  assert.equal(status.participated, false);
  socket.close();
}

await test("live choix unique : signal + participation effacée", async () => {
  await replayAndAssert(liveChoice, "sess-choice", "choix");
});

await test("live texte libre privé : signal malgré votersCount public à 0", async () => {
  const before = await fetch(`${BASE}/polls/${liveText.poll.id}`, {
    headers: ownerAuth,
  });
  const beforeJson = await before.json();
  assert.equal(Number(beforeJson.votersCount) || 0, 0);
  await replayAndAssert(liveText, "sess-text", "texte");
  const left = await prisma.pollContribution.count({
    where: { pollId: liveText.poll.id },
  });
  assert.equal(left, 0);
});

await test("live nuage non approuvé : signal + contributions purgées", async () => {
  await replayAndAssert(liveCloud, "sess-cloud", "nuage");
  const left = await prisma.pollContribution.count({
    where: { pollId: liveCloud.poll.id },
  });
  assert.equal(left, 0);
});

await test("live classement : signal + classements purgés", async () => {
  await replayAndAssert(liveRanking, "sess-rank", "classement");
  const left = await prisma.pollRanking.count({
    where: { pollId: liveRanking.poll.id },
  });
  assert.equal(left, 0);
});

await test("libre-service : catalogue participationCount retombe et statut faux", async () => {
  const before = await fetch(`${BASE}/events/slug/${ssText.event.slug}`, {
    headers: ownerAuth,
  });
  const beforeJson = await before.json();
  const beforePoll = (beforeJson.catalogPolls || []).find(
    (row) => row.id === ssText.poll.id,
  );
  assert.ok(beforePoll);
  assert.ok(Number(beforePoll.participationCount) > 0);
  await prisma.event.update({
    where: { id: ssText.event.id },
    data: { selfServiceOpen: false },
  });
  await replayAndAssert(ssText, "sess-ss", "ss");
  const after = await fetch(`${BASE}/events/slug/${ssText.event.slug}`, {
    headers: ownerAuth,
  });
  const afterJson = await after.json();
  const afterPoll = (afterJson.catalogPolls || []).find(
    (row) => row.id === ssText.poll.id,
  );
  assert.ok(afterPoll);
  assert.equal(Number(afterPoll.participationCount) || 0, 0);
  const batch = await fetch(
    `${BASE}/events/${ssText.event.id}/participation-status`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", ...ownerAuth },
      body: JSON.stringify({
        voterSessionId: "sess-ss",
        pollIds: [ssText.poll.id],
      }),
    },
  );
  assert.equal(batch.status, 200);
  const batchJson = await batch.json();
  assert.deepEqual(batchJson.statuses, [
    { pollId: ssText.poll.id, participated: false },
  ]);
});

await test("action de régie hors rejeu : pas de signal de reset", async () => {
  const socket = io(BASE, { transports: ["websocket"] });
  await new Promise((resolve, reject) => {
    socket.on("connect", resolve);
    socket.on("connect_error", reject);
  });
  socket.emit("join_event", liveChoice.event.id);
  let sawReset = false;
  socket.on("event_live_updated", (payload) => {
    if (payload?.participationResetPollId) sawReset = true;
  });
  const res = await fetch(`${BASE}/events/${liveChoice.event.id}/next-poll`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...ownerAuth },
    body: JSON.stringify({}),
  });
  assert.ok(res.status === 200 || res.status === 400 || res.status === 409);
  await sleep(400);
  assert.equal(sawReset, false);
  socket.close();
});

child.kill("SIGTERM");
await prisma.$disconnect();

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests RESET.3.2 HTTP OK");
