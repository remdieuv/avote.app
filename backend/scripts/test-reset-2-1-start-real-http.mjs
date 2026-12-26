/**
 * RESET.2.1 — route HTTP start-real et lectures associées.
 * Base locale jetable uniquement.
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
  const local = host === "localhost" || host === "127.0.0.1";
  if (!local) return null;
  if (!db || db === "avote" || /prod|staging/i.test(db)) return null;
  return url;
}

const dbUrl = localTestDatabaseUrl();
if (!dbUrl) {
  console.error(
    "FAIL — DATABASE_URL locale de test obligatoire (127.0.0.1, base jetable).",
  );
  process.exit(1);
}

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "reset21-http-secret-min-16";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
process.env.NODE_ENV = "test";

const { PrismaClient } = require("@prisma/client");
const { hashPassword, signToken } = require("../lib/auth");
const { createAuthSession } = require("../lib/authSession");

const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
const stamp = Date.now();
const PORT = Number(process.env.RESET21_HTTP_PORT || 4012);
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
  throw new Error("API RESET.2.1 non prête");
}

async function authHeader(user) {
  const session = await createAuthSession(
    user.id,
    { headers: { "user-agent": "RESET21" } },
    0,
  );
  const token = signToken(user.id, user.email, {
    sessionId: session.id,
    authTokenVersion: 0,
  });
  return { Authorization: `Bearer ${token}` };
}

async function seedEvent(ownerId, label) {
  const event = await prisma.event.create({
    data: {
      userId: ownerId,
      title: `RESET21 ${label}`,
      slug: `reset21-${label}-${stamp}`,
      status: "LIVE",
      visibility: "PUBLIC",
      landingEnabled: true,
      miniSiteTabResults: true,
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      isLiveConsumed: false,
      voteState: "OPEN",
      liveState: "VOTING",
      participantsUsed: 2,
      participantsLimit: 50,
    },
  });
  const poll = await prisma.poll.create({
    data: {
      eventId: event.id,
      title: "sc",
      question: "Couleur ?",
      type: "SINGLE_CHOICE",
      status: "ACTIVE",
      order: 0,
      options: {
        create: [
          { label: "A", order: 0 },
          { label: "B", order: 1 },
        ],
      },
    },
    include: { options: true },
  });
  await prisma.event.update({
    where: { id: event.id },
    data: { selfServiceSelectedPollIds: [poll.id], activePollId: poll.id },
  });
  return { event, poll };
}

const hash = await hashPassword("Reset21-Test!");
const owner = await prisma.user.create({
  data: {
    email: `reset21-owner-${stamp}@example.test`,
    passwordHash: hash,
    eventCredits: 1,
    authTokenVersion: 0,
  },
});
const other = await prisma.user.create({
  data: {
    email: `reset21-other-${stamp}@example.test`,
    passwordHash: hash,
    eventCredits: 1,
    authTokenVersion: 0,
  },
});
const participant = await prisma.user.create({
  data: {
    email: `reset21-part-${stamp}@example.test`,
    passwordHash: hash,
    authTokenVersion: 0,
  },
});
await prisma.eventActivation.create({
  data: {
    userId: owner.id,
    planType: "P50",
    participantsLimit: 50,
    source: "admin",
  },
});
await prisma.eventActivation.create({
  data: {
    userId: other.id,
    planType: "P50",
    participantsLimit: 50,
    source: "admin",
  },
});

const fixtureA = await seedEvent(owner.id, "a");
const fixtureB = await seedEvent(other.id, "b");
await prisma.vote.create({
  data: {
    pollId: fixtureA.poll.id,
    optionId: fixtureA.poll.options[0].id,
    voterSessionId: "sess-http-a",
  },
});
await prisma.vote.create({
  data: {
    pollId: fixtureB.poll.id,
    optionId: fixtureB.poll.options[0].id,
    voterSessionId: "sess-http-b",
  },
});
await prisma.eventParticipation.create({
  data: { userId: participant.id, eventId: fixtureA.event.id },
});
await prisma.eventComment.create({
  data: {
    eventId: fixtureA.event.id,
    authorUserId: participant.id,
    context: "EVENT",
    body: "commentaire http",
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
const otherAuth = await authHeader(other);
const partAuth = await authHeader(participant);

await test("HTTP start-real : autre organisateur refusé", async () => {
  const res = await fetch(`${BASE}/events/${fixtureA.event.id}/start-real`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...otherAuth },
    body: JSON.stringify({ pack: 50 }),
  });
  assert.equal(res.status, 404);
  const event = await prisma.event.findUnique({
    where: { id: fixtureA.event.id },
  });
  assert.equal(event.isLiveConsumed, false);
});

await test("HTTP historique TEST visible avant start-real", async () => {
  const res = await fetch(`${BASE}/me/participations`, { headers: partAuth });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.eventIds.includes(fixtureA.event.id));
});

await test("HTTP start-real propriétaire : wipe, débit, compteurs", async () => {
  const beforeCredits = (
    await prisma.user.findUnique({
      where: { id: owner.id },
      select: { eventCredits: true },
    })
  ).eventCredits;
  const res = await fetch(`${BASE}/events/${fixtureA.event.id}/start-real`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...ownerAuth },
    body: JSON.stringify({ pack: 50 }),
  });
  const body = await res.json();
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(body.event.isLiveConsumed, true);
  assert.equal(
    await prisma.vote.count({ where: { pollId: fixtureA.poll.id } }),
    0,
  );
  assert.equal(
    await prisma.eventParticipation.count({
      where: { eventId: fixtureA.event.id },
    }),
    0,
  );
  assert.equal(
    await prisma.eventComment.count({ where: { eventId: fixtureA.event.id } }),
    1,
  );
  const event = await prisma.event.findUnique({
    where: { id: fixtureA.event.id },
  });
  assert.equal(event.participantsUsed, 0);
  const activation = await prisma.eventActivation.findFirst({
    where: { userId: owner.id, planType: "P50" },
  });
  assert.ok(activation.consumedAt);
  assert.equal(activation.eventId, fixtureA.event.id);
  const afterCredits = (
    await prisma.user.findUnique({
      where: { id: owner.id },
      select: { eventCredits: true },
    })
  ).eventCredits;
  assert.equal(afterCredits, beforeCredits - 1);
});

await test("HTTP historique : participation TEST absente après start-real", async () => {
  const res = await fetch(`${BASE}/me/participations`, { headers: partAuth });
  const body = await res.json();
  assert.equal(body.eventIds.includes(fixtureA.event.id), false);
});

await test("HTTP seconde activation refusée, pas de double débit", async () => {
  const credits = (
    await prisma.user.findUnique({
      where: { id: owner.id },
      select: { eventCredits: true },
    })
  ).eventCredits;
  const consumed = await prisma.eventActivation.count({
    where: { userId: owner.id, consumedAt: { not: null } },
  });
  const res = await fetch(`${BASE}/events/${fixtureA.event.id}/start-real`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...ownerAuth },
    body: JSON.stringify({ pack: 50 }),
  });
  assert.equal(res.status, 403);
  const creditsAfter = (
    await prisma.user.findUnique({
      where: { id: owner.id },
      select: { eventCredits: true },
    })
  ).eventCredits;
  assert.equal(creditsAfter, credits);
  assert.equal(
    await prisma.eventActivation.count({
      where: { userId: owner.id, consumedAt: { not: null } },
    }),
    consumed,
  );
});

await test("HTTP isolation : l’autre événement TEST intact", async () => {
  assert.equal(
    await prisma.vote.count({ where: { pollId: fixtureB.poll.id } }),
    1,
  );
  const eventB = await prisma.event.findUnique({
    where: { id: fixtureB.event.id },
  });
  assert.equal(eventB.isLiveConsumed, false);
});

await test("HTTP statuts, analytics, export, mini-site après wipe", async () => {
  const grouped = await fetch(
    `${BASE}/events/${fixtureA.event.id}/participation-status`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        voterSessionId: "sess-http-a",
        pollIds: [fixtureA.poll.id],
      }),
    },
  );
  assert.equal(grouped.status, 200);
  const groupedBody = await grouped.json();
  assert.equal(groupedBody.statuses[0].participated, false);

  const individual = await fetch(
    `${BASE}/polls/${fixtureA.poll.id}/participation-status?voterSessionId=sess-http-a`,
  );
  assert.equal(individual.status, 200);
  const individualBody = await individual.json();
  assert.equal(individualBody.participated, false);

  const analytics = await fetch(
    `${BASE}/events/${fixtureA.event.id}/analytics`,
    { headers: ownerAuth },
  );
  assert.equal(analytics.status, 200);
  const analyticsBody = await analytics.json();
  const question = (analyticsBody.questions || []).find(
    (q) => q.id === fixtureA.poll.id,
  );
  assert.ok(question);
  assert.equal(Number(question.voteCount), 0);

  const exportCsv = await fetch(
    `${BASE}/events/${fixtureA.event.id}/analytics/export.csv`,
    { headers: ownerAuth },
  );
  assert.equal(exportCsv.status, 200);

  const mini = await fetch(
    `${BASE}/events/slug/${fixtureA.event.slug}/landing/results`,
  );
  assert.equal(mini.status, 200);
  const miniBody = await mini.json();
  const miniPoll = (miniBody.results || []).find(
    (p) => p.pollId === fixtureA.poll.id,
  );
  assert.ok(miniPoll);
  assert.equal(Number(miniPoll.answers), 0);
  assert.equal(Number(miniPoll.respondents), 0);
});

child.kill("SIGTERM");
await prisma.$disconnect();
if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests RESET.2.1 HTTP OK");
