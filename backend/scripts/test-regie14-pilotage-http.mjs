/**
 * REGIE.1.4 — reprise du direct, rejeu TEST, concours tiré. Base locale jetable.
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

process.env.JWT_SECRET = process.env.JWT_SECRET || "regie14-http-secret-min-16";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:3000";
process.env.NODE_ENV = "test";

const { PrismaClient } = require("@prisma/client");
const { hashPassword, signToken } = require("../lib/auth");
const { createAuthSession } = require("../lib/authSession");

const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
const stamp = Date.now();
const PORT = Number(process.env.REGIE14_HTTP_PORT || 4024);
const BASE = `http://127.0.0.1:${PORT}`;
let child = null;
let failed = 0;
let headers = {};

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
  throw new Error("API REGIE.1.4 non prête");
}

async function call(method, url, body) {
  const res = await fetch(`${BASE}${url}`, {
    method,
    headers: { ...headers, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

async function ok(url, body, method = "POST") {
  const r = await call(method, url, body);
  assert.ok(r.status < 300, `${method} ${url} -> ${r.status} ${r.body.error || ""}`);
  return r.body;
}

async function createEvent(questions) {
  const created = await ok("/polls", { title: `REGIE14 ${stamp}`, polls: questions });
  const eventId = created.eventId;
  await prisma.event.update({ where: { id: eventId }, data: { autoReveal: false } });
  const polls = await prisma.poll.findMany({
    where: { eventId },
    orderBy: { order: "asc" },
    include: { options: { orderBy: { order: "asc" } } },
  });
  return { eventId, polls };
}

const eventRow = (id) => prisma.event.findUnique({ where: { id } });
const pollStatus = async (id) => (await prisma.poll.findUnique({ where: { id } })).status;

async function vote(poll, session) {
  await ok(`/polls/${poll.id}/vote`, {
    optionIds: [poll.options[0].id],
    voterSessionId: session,
  });
}

async function playClosed(poll, session) {
  await ok(`/polls/${poll.id}/open`);
  await vote(poll, session);
  await ok(`/polls/${poll.id}/close`);
}

const SINGLE = (question) => ({ question, type: "SINGLE_CHOICE", options: ["A", "B"] });

async function main() {
  child = spawn(process.execPath, ["server.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(PORT), DATABASE_URL: dbUrl, DIRECT_URL: dbUrl },
    stdio: ["ignore", "ignore", "pipe"],
  });
  child.stderr.on("data", (d) => process.stderr.write(d));
  await waitReady();

  const owner = await prisma.user.create({
    data: {
      email: `regie14-${stamp}@example.test`,
      passwordHash: await hashPassword("Regie14-Test!"),
      authTokenVersion: 0,
    },
  });
  const session = await createAuthSession(owner.id, { headers: { "user-agent": "REGIE14" } }, 0);
  headers = {
    Authorization: `Bearer ${signToken(owner.id, owner.email, {
      sessionId: session.id,
      authTokenVersion: 0,
    })}`,
  };

  const live = await createEvent([SINGLE("Q1 ?"), SINGLE("Q2 ?"), SINGLE("Q3 ?")]);
  const [q1, q2, q3] = live.polls;

  async function interruptAndResume(target) {
    await ok(`/polls/${q1.id}/reproject-results`);
    await ok(`/events/${live.eventId}/resume-live`);
    const ev = await eventRow(live.eventId);
    assert.equal(ev.activePollId, target.id);
    assert.equal(ev.voteState, "CLOSED");
    assert.equal(ev.liveResumePoint, null);
    return ev;
  }

  await playClosed(q1, "s1");
  await ok(`/events/${live.eventId}/next-poll`);

  await test("reprise : question jamais ouverte reste préparée", async () => {
    await interruptAndResume(q2);
    assert.equal(await pollStatus(q2.id), "ACTIVE");
  });

  await test("reprise : vote fermé sans résultats revient fermé, affichage possible", async () => {
    await playClosed(q2, "s2");
    const ev = await interruptAndResume(q2);
    assert.equal(ev.displayState, "WAITING");
    assert.equal(await pollStatus(q2.id), "CLOSED");
    await ok(`/polls/${q2.id}/show-results`);
  });

  await test("reprise : résultats affichés restaurés", async () => {
    const ev = await interruptAndResume(q2);
    assert.equal(ev.displayState, "RESULTS");
    assert.equal(await pollStatus(q2.id), "CLOSED");
  });

  await test("reprise : point enregistré sans statut, déduit de la participation", async () => {
    await ok(`/polls/${q1.id}/reproject-results`);
    await prisma.event.update({
      where: { id: live.eventId },
      data: {
        liveResumePoint: {
          pollId: q2.id,
          voteState: "CLOSED",
          displayState: "WAITING",
          screenDisplayState: null,
        },
      },
    });
    await ok(`/events/${live.eventId}/resume-live`);
    assert.equal(await pollStatus(q2.id), "CLOSED");
  });

  await test("retour sur la question interrompue : point de reprise effacé", async () => {
    await ok(`/polls/${q1.id}/reproject-results`);
    assert.equal((await eventRow(live.eventId)).liveResumePoint.pollId, q2.id);
    await ok(`/polls/${q2.id}/replay-test`);
    const ev = await eventRow(live.eventId);
    assert.equal(ev.activePollId, q2.id);
    assert.equal(ev.liveResumePoint, null);
    assert.equal(await pollStatus(q3.id), "DRAFT");
  });

  const contest = await createEvent([
    {
      question: "Concours ?",
      type: "CONTEST_ENTRY",
      options: ["Oui", "Non"],
      contestPrize: "Lot",
      leadTriggerOrder: 0,
    },
    SINGLE("Suite ?"),
  ]);
  const [c, after] = contest.polls;

  await test("concours tiré : réouverture refusée à l’antenne comme en question passée", async () => {
    await ok(`/polls/${c.id}/open`);
    await vote(c, "gagnant");
    await ok(`/polls/${c.id}/leads`, {
      voterSessionId: "gagnant",
      firstName: "Alex",
      phone: "0600000000",
    });
    await ok(`/polls/${c.id}/close`);
    await ok(`/polls/${c.id}/draw`, { winnerCount: 1 });
    const onAir = await call("POST", `/polls/${c.id}/open`);
    assert.equal(onAir.status, 409);
    assert.match(onAir.body.error, /déjà été tiré/);
    assert.equal((await eventRow(contest.eventId)).voteState, "CLOSED");

    await ok(`/events/${contest.eventId}/next-poll`);
    const past = await call("POST", `/polls/${c.id}/open`);
    assert.equal(past.status, 409);
    assert.match(past.body.error, /déjà été tiré/);
    assert.equal((await eventRow(contest.eventId)).activePollId, after.id);
  });

  await test("concours rejoué en TEST : tirage effacé, vote ouvrable", async () => {
    await ok(`/polls/${c.id}/replay-test`);
    await ok(`/polls/${c.id}/open`);
  });

  const participations = {
    RANKING: (poll) =>
      prisma.pollRanking.create({
        data: {
          pollId: poll.id,
          voterSessionId: "r",
          optionId: poll.options[0].id,
          position: 1,
        },
      }),
    OPEN_TEXT: (poll) =>
      prisma.pollContribution.create({
        data: { pollId: poll.id, voterSessionId: "t", text: "avis", status: "PENDING" },
      }),
  };
  for (const [type, seed] of Object.entries(participations)) {
    await test(`rejeu ${type} non fermé mais avec participations : TEST oui, RÉEL non`, async () => {
      const ev = await createEvent([
        type === "RANKING"
          ? { question: "Classez ?", type, options: ["A", "B", "C"] }
          : { question: "Votre avis ?", type },
      ]);
      const [p] = ev.polls;
      await seed(p);
      assert.equal(await pollStatus(p.id), "ACTIVE");

      await prisma.event.update({ where: { id: ev.eventId }, data: { isLiveConsumed: true } });
      assert.equal((await call("POST", `/polls/${p.id}/replay-test`)).status, 403);
      await prisma.event.update({ where: { id: ev.eventId }, data: { isLiveConsumed: false } });
      await ok(`/polls/${p.id}/replay-test`);
      assert.equal(await prisma.pollRanking.count({ where: { pollId: p.id } }), 0);
      assert.equal(await prisma.pollContribution.count({ where: { pollId: p.id } }), 0);
    });
  }
}

try {
  await main();
} catch (e) {
  failed += 1;
  console.error(e);
} finally {
  child?.kill();
  await prisma.$disconnect();
}

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log("\nTous les tests REGIE.1.4 HTTP OK");
