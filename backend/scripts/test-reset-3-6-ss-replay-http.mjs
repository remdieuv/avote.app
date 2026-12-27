/**
 * RESET.3.6 — rejeu Libre-service HTTP, base locale jetable uniquement.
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

process.env.JWT_SECRET = process.env.JWT_SECRET || "reset36-http-secret-min-16";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
process.env.NODE_ENV = "test";

const { PrismaClient } = require("@prisma/client");
const { hashPassword, signToken } = require("../lib/auth");
const { createAuthSession } = require("../lib/authSession");
const { io } = require("socket.io-client");

const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
const stamp = Date.now();
const PORT = Number(process.env.RESET36_HTTP_PORT || 4026);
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
  throw new Error("API RESET.3.6 non prête");
}

async function authHeader(user) {
  const session = await createAuthSession(
    user.id,
    { headers: { "user-agent": "RESET36" } },
    0,
  );
  const token = signToken(user.id, user.email, {
    sessionId: session.id,
    authTokenVersion: 0,
  });
  return { Authorization: `Bearer ${token}` };
}

const hash = await hashPassword("Reset36-Test!");
const owner = await prisma.user.create({
  data: {
    email: `reset36-owner-${stamp}@example.test`,
    passwordHash: hash,
    eventCredits: 1,
    authTokenVersion: 0,
  },
});
const other = await prisma.user.create({
  data: {
    email: `reset36-other-${stamp}@example.test`,
    passwordHash: hash,
    eventCredits: 1,
    authTokenVersion: 0,
  },
});

async function seedSs(label, extra = {}) {
  const event = await prisma.event.create({
    data: {
      userId: extra.userId || owner.id,
      title: `RESET36 ${label}`,
      slug: `reset36-${label}-${stamp}`,
      status: "LIVE",
      visibility: "PRIVATE",
      consultationMode: extra.consultationMode || "SELF_SERVICE",
      selfServiceOpen: extra.selfServiceOpen ?? false,
      isLiveConsumed: extra.isLiveConsumed ?? false,
      isLocked: Boolean(extra.isLocked),
      voteState: "CLOSED",
      liveState: extra.liveState || "WAITING",
      displayState: "WAITING",
      participantsLimit: 50,
      participantsUsed: 2,
    },
  });
  return event;
}

async function addPoll(event, type, order) {
  const poll = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: type,
      question: `${type} ${order}`,
      type,
      status: "ACTIVE",
      order,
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
  return poll;
}

const event = await seedSs("main");
const choice = await addPoll(event, "SINGLE_CHOICE", 0);
const ranking = await addPoll(event, "RANKING", 1);
const text = await addPoll(event, "OPEN_TEXT", 2);
const cloud = await addPoll(event, "WORD_CLOUD", 3);
const kept = await addPoll(event, "SINGLE_CHOICE", 4);
await prisma.event.update({
  where: { id: event.id },
  data: {
    selfServiceSelectedPollIds: [
      choice.id,
      ranking.id,
      text.id,
      cloud.id,
      kept.id,
    ],
    activePollId: choice.id,
  },
});

await prisma.vote.create({
  data: {
    pollId: choice.id,
    optionId: choice.options[0].id,
    voterSessionId: "sess-choice",
  },
});
await prisma.vote.create({
  data: {
    pollId: kept.id,
    optionId: kept.options[0].id,
    voterSessionId: "sess-kept",
  },
});
await prisma.pollRanking.createMany({
  data: ranking.options.map((option, index) => ({
    pollId: ranking.id,
    optionId: option.id,
    voterSessionId: "sess-rank",
    position: index + 1,
  })),
});
await prisma.pollContribution.create({
  data: {
    pollId: text.id,
    voterSessionId: "sess-text",
    text: "prive",
    status: "PENDING",
  },
});
await prisma.pollContribution.create({
  data: {
    pollId: cloud.id,
    voterSessionId: "sess-cloud",
    text: "nuage",
    normalizedTerm: "nuage",
    status: "PENDING",
  },
});
await prisma.pollWordTerm.create({
  data: {
    pollId: cloud.id,
    normalizedTerm: "nuage",
    displayText: "nuage",
    status: "PENDING",
  },
});

const openEvent = await seedSs("open", { selfServiceOpen: true });
const openPoll = await addPoll(openEvent, "OPEN_TEXT", 0);
await prisma.event.update({
  where: { id: openEvent.id },
  data: { selfServiceSelectedPollIds: [openPoll.id] },
});
await prisma.pollContribution.create({
  data: {
    pollId: openPoll.id,
    voterSessionId: "sess-open",
    text: "ouvert",
    status: "PENDING",
  },
});

const realEvent = await seedSs("real", { isLiveConsumed: true });
const realPoll = await addPoll(realEvent, "SINGLE_CHOICE", 0);
await prisma.vote.create({
  data: {
    pollId: realPoll.id,
    optionId: realPoll.options[0].id,
    voterSessionId: "sess-real",
  },
});

const lockedEvent = await seedSs("locked", { isLocked: true });
const lockedPoll = await addPoll(lockedEvent, "SINGLE_CHOICE", 0);
await prisma.vote.create({
  data: {
    pollId: lockedPoll.id,
    optionId: lockedPoll.options[0].id,
    voterSessionId: "sess-lock",
  },
});

const finishedEvent = await seedSs("finished", { liveState: "FINISHED" });
const finishedPoll = await addPoll(finishedEvent, "SINGLE_CHOICE", 0);
await prisma.vote.create({
  data: {
    pollId: finishedPoll.id,
    optionId: finishedPoll.options[0].id,
    voterSessionId: "sess-fin",
  },
});

const otherEvent = await seedSs("other", { userId: other.id });
const otherPoll = await addPoll(otherEvent, "SINGLE_CHOICE", 0);
await prisma.vote.create({
  data: {
    pollId: otherPoll.id,
    optionId: otherPoll.options[0].id,
    voterSessionId: "sess-other",
  },
});

const liveEvent = await prisma.event.create({
  data: {
    userId: owner.id,
    title: "RESET36 live",
    slug: `reset36-live-${stamp}`,
    status: "LIVE",
    visibility: "PRIVATE",
    consultationMode: "LIVE",
    isLiveConsumed: false,
    voteState: "CLOSED",
    liveState: "WAITING",
    displayState: "WAITING",
    participantsLimit: 50,
  },
});
const livePoll = await addPoll(liveEvent, "SINGLE_CHOICE", 0);
const liveOther = await addPoll(liveEvent, "SINGLE_CHOICE", 1);
await prisma.poll.update({
  where: { id: livePoll.id },
  data: { status: "CLOSED" },
});
await prisma.poll.update({
  where: { id: liveOther.id },
  data: { status: "ACTIVE" },
});
await prisma.vote.create({
  data: {
    pollId: livePoll.id,
    optionId: livePoll.options[0].id,
    voterSessionId: "sess-live",
  },
});
await prisma.event.update({
  where: { id: liveEvent.id },
  data: { activePollId: livePoll.id },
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

async function replay(pollId, auth = ownerAuth) {
  const res = await fetch(`${BASE}/polls/${pollId}/replay-test`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...auth },
    body: "{}",
  });
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

function waitReset(socket, pollId, ms = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("signal absent"));
    }, ms);
    function onAny(payload) {
      if (payload?.participationResetPollId === pollId) {
        cleanup();
        resolve(payload);
      }
    }
    function cleanup() {
      clearTimeout(timer);
      socket.off("event_live_updated", onAny);
      socket.off("poll_updated", onAny);
    }
    socket.on("event_live_updated", onAny);
    socket.on("poll_updated", onAny);
  });
}

await test("refus consultation ouverte", async () => {
  const { res, body } = await replay(openPoll.id);
  assert.equal(res.status, 409, JSON.stringify(body));
  assert.equal(
    await prisma.pollContribution.count({ where: { pollId: openPoll.id } }),
    1,
  );
});

await test("refus MODE RÉEL", async () => {
  const { res } = await replay(realPoll.id);
  assert.equal(res.status, 403);
  assert.equal(await prisma.vote.count({ where: { pollId: realPoll.id } }), 1);
});

await test("refus événement verrouillé", async () => {
  const { res } = await replay(lockedPoll.id);
  assert.equal(res.status, 403);
});

await test("refus événement terminé", async () => {
  const { res } = await replay(finishedPoll.id);
  assert.equal(res.status, 400);
});

await test("isolation : autre organisateur refusé", async () => {
  const { res } = await replay(otherPoll.id);
  assert.equal(res.status, 403);
  assert.equal(await prisma.vote.count({ where: { pollId: otherPoll.id } }), 1);
});

await test("rejeu SS choix : autres questions intactes + signal", async () => {
  const beforeEvent = await prisma.event.findUnique({ where: { id: event.id } });
  const socket = io(BASE, { transports: ["websocket"] });
  await new Promise((resolve, reject) => {
    socket.on("connect", resolve);
    socket.on("connect_error", reject);
  });
  socket.emit("join_event", event.id);
  socket.emit("join_poll", choice.id);
  await sleep(150);
  const signalPromise = waitReset(socket, choice.id);
  const { res, body } = await replay(choice.id);
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(body.selfService, true);
  assert.equal(body.prepared, false);
  const signal = await signalPromise;
  assert.equal(signal.participationResetPollId, choice.id);
  socket.close();

  assert.equal(await prisma.vote.count({ where: { pollId: choice.id } }), 0);
  assert.equal(await prisma.vote.count({ where: { pollId: kept.id } }), 1);
  const polls = await prisma.poll.findMany({
    where: { eventId: event.id },
    orderBy: { order: "asc" },
  });
  assert.deepEqual(
    polls.map((p) => p.status),
    ["ACTIVE", "ACTIVE", "ACTIVE", "ACTIVE", "ACTIVE"],
  );
  const afterEvent = await prisma.event.findUnique({ where: { id: event.id } });
  assert.equal(afterEvent.selfServiceOpen, false);
  assert.equal(afterEvent.consultationMode, "SELF_SERVICE");
  assert.equal(afterEvent.activePollId, beforeEvent.activePollId);
  assert.equal(afterEvent.liveState, beforeEvent.liveState);
  assert.deepEqual(afterEvent.selfServiceSelectedPollIds, beforeEvent.selfServiceSelectedPollIds);
  const keptPoll = polls.find((p) => p.id === kept.id);
  assert.equal(keptPoll.question, kept.question);
  const replayed = polls.find((p) => p.id === choice.id);
  assert.equal(replayed.question, choice.question);
  assert.equal(replayed.status, "ACTIVE");
});

await test("rejeu SS classement", async () => {
  const { res, body } = await replay(ranking.id);
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(await prisma.pollRanking.count({ where: { pollId: ranking.id } }), 0);
  assert.equal(await prisma.vote.count({ where: { pollId: kept.id } }), 1);
});

await test("rejeu SS texte libre privé", async () => {
  const { res, body } = await replay(text.id);
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(
    await prisma.pollContribution.count({ where: { pollId: text.id } }),
    0,
  );
});

await test("rejeu SS nuage non approuvé", async () => {
  const { res, body } = await replay(cloud.id);
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(
    await prisma.pollContribution.count({ where: { pollId: cloud.id } }),
    0,
  );
  assert.equal(await prisma.pollWordTerm.count({ where: { pollId: cloud.id } }), 0);
});

await test("pause : participation concurrente refusée", async () => {
  const res = await fetch(`${BASE}/polls/${kept.id}/contribution`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: "non", voterSessionId: "sess-late" }),
  });
  assert.notEqual(res.status, 200);
  const vote = await fetch(`${BASE}/polls/${kept.id}/vote`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      optionIds: [kept.options[1].id],
      voterSessionId: "sess-late-vote",
    }),
  });
  assert.equal(vote.status, 403);
  assert.equal(await prisma.vote.count({ where: { pollId: kept.id } }), 1);
});

await test("non-régression rejeu Live : autre question ACTIVE fermée", async () => {
  const { res, body } = await replay(livePoll.id);
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(body.prepared, true);
  const otherLive = await prisma.poll.findUnique({ where: { id: liveOther.id } });
  assert.equal(otherLive.status, "CLOSED");
  const replayed = await prisma.poll.findUnique({ where: { id: livePoll.id } });
  assert.equal(replayed.status, "ACTIVE");
});

child.kill("SIGTERM");
await prisma.$disconnect();

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests RESET.3.6 HTTP OK");
