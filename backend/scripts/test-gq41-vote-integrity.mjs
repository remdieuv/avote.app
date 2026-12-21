/**
 * GQ.4.1 — intégrité des votes face à la réécriture et à la suppression.
 *
 * Distingue :
 * - vérifications de source ;
 * - tests PostgreSQL isolés, si DATABASE_URL pointe vers une base locale de test.
 *
 * Exécution :
 *   node backend/scripts/test-gq41-vote-integrity.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

let failed = 0;
let skippedPg = false;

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

const submitSrc = readFileSync(join(root, "lib/submitVote.js"), "utf8");
const applySrc = readFileSync(join(root, "lib/applyPollOptionsPatch.js"), "utf8");
const deleteSrc = readFileSync(join(root, "lib/deleteEventPoll.js"), "utf8");
const coordSrc = readFileSync(join(root, "lib/pollVoteCoordination.js"), "utf8");
const serverSrc = readFileSync(join(root, "server.js"), "utf8");

await test("source — vote : FOR SHARE après claim, sans FOR UPDATE", () => {
  assert.match(coordSrc, /FOR SHARE/);
  assert.match(submitSrc, /lockPollRowForVote/);
  assert.match(submitSrc, /claimParticipantSlot/);
  assert.ok(
    submitSrc.indexOf("claimParticipantSlot") <
      submitSrc.indexOf("lockPollRowForVote"),
  );
  assert.ok(
    submitSrc.indexOf("lockPollRowForVote") < submitSrc.indexOf("vote.createMany"),
  );
  assert.doesNotMatch(submitSrc, /FOR UPDATE/);
  assert.match(serverSrc, /submitVoteRecord\(prisma, input\)/);
});

await test("source — réécriture : FOR UPDATE, recomptage, puis remplacement", () => {
  assert.match(applySrc, /lockPollRowForMutation/);
  assert.match(applySrc, /_count:\s*\{\s*select:\s*\{\s*votes:\s*true/);
  assert.ok(
    applySrc.indexOf("await lockPollRowForMutation") <
      applySrc.indexOf("await replacePollOptions"),
  );
  assert.ok(
    applySrc.indexOf("evaluatePollPatchGuards({") <
      applySrc.indexOf("await replacePollOptions"),
  );
});

await test("source — suppression : Event puis Poll FOR UPDATE, recomptage sous verrou", () => {
  const eventLock = deleteSrc.indexOf('FROM "Event"');
  const pollLock = deleteSrc.indexOf('FROM "Poll"');
  const recount = deleteSrc.indexOf("await loadDeleteGuardSnapshot");
  const remove = deleteSrc.indexOf("tx.poll.delete");
  assert.ok(eventLock > 0 && pollLock > eventLock);
  assert.ok(recount > pollLock);
  assert.ok(remove > recount);
  assert.match(deleteSrc, /FOR UPDATE/);
});

await test("source — duplication d’événement recopie isCorrect des quiz", () => {
  const dupAt = serverSrc.indexOf('app.post("/events/:eventId/duplicate"');
  assert.ok(dupAt > 0);
  const slice = serverSrc.slice(dupAt, dupAt + 12000);
  assert.match(slice, /isCorrect:/);
  assert.match(slice, /Boolean\(o\.isCorrect\)/);
  assert.doesNotMatch(slice, /votes:\s*\{\s*create/);
  assert.doesNotMatch(slice, /leads:\s*\{\s*create/);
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
  const local = host === "localhost" || host === "127.0.0.1";
  if (!local) return null;
  if (!db || db === "avote" || /prod/i.test(db)) return null;
  return url;
}

const dbUrl = localTestDatabaseUrl();
if (!dbUrl) {
  skippedPg = true;
  console.log(
    "skip — PostgreSQL isolé indisponible : DATABASE_URL locale de test absente",
  );
} else {
  const { PrismaClient } = require("@prisma/client");
  const { submitVote } = require("../lib/submitVote.js");
  const { applyPollOptionsPatch } = require("../lib/applyPollOptionsPatch.js");
  const { applyEventPollDelete } = require("../lib/deleteEventPoll.js");
  const { lockPollRowForVote } = require("../lib/pollVoteCoordination.js");
  const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  const prismaB = new PrismaClient({ datasources: { db: { url: dbUrl } } });

  const stamp = Date.now();
  const user = await prisma.user.create({
    data: { email: `gq41-${stamp}@example.test` },
  });

  async function createFixture(label, extra = {}) {
    const event = await prisma.event.create({
      data: {
        userId: user.id,
        title: `GQ41 ${label}`,
        slug: `gq41-${label}-${stamp}-${Math.random().toString(16).slice(2)}`,
        status: "PUBLISHED",
        liveState: "VOTING",
        voteState: extra.voteState || "OPEN",
        displayState: "QUESTION",
        consultationMode: extra.consultationMode || "LIVE",
        selfServiceOpen: Boolean(extra.selfServiceOpen),
        isLiveConsumed: extra.isLiveConsumed !== false,
        isLocked: false,
        polls: {
          create: {
            title: "Q",
            question: "Question ?",
            type: extra.type || "SINGLE_CHOICE",
            status: "ACTIVE",
            order: 0,
            options: {
              create: [
                { label: "A", order: 0, isCorrect: extra.type === "QUIZ" },
                { label: "B", order: 1, isCorrect: false },
              ],
            },
          },
        },
      },
      include: { polls: { include: { options: { orderBy: { order: "asc" } } } } },
    });
    const poll = event.polls[0];
    if (extra.consultationMode === "SELF_SERVICE") {
      await prisma.event.update({
        where: { id: event.id },
        data: { selfServiceSelectedPollIds: [poll.id] },
      });
    }
    return { event, poll, options: poll.options };
  }

  async function voteCount(pollId) {
    return prisma.vote.count({ where: { pollId } });
  }

  async function optionIds(pollId) {
    const rows = await prisma.pollOption.findMany({
      where: { pollId },
      orderBy: { order: "asc" },
      select: { id: true, label: true },
    });
    return rows;
  }

  await test("PG — modification autorisée à zéro vote", async () => {
    const fx = await createFixture("zero");
    const applied = await applyPollOptionsPatch(prisma, {
      pollId: fx.poll.id,
      labelsRaw: ["A2", "B2", "C2"],
      isQuiz: false,
    });
    assert.equal(applied.ok, true);
    const labels = (await optionIds(fx.poll.id)).map((o) => o.label);
    assert.deepEqual(labels, ["A2", "B2", "C2"]);
    await prisma.event.delete({ where: { id: fx.event.id } });
  });

  await test("PG — modification refusée après un premier vote, vote conservé", async () => {
    const fx = await createFixture("after-vote");
    const voted = await submitVote(prisma, {
      pollId: fx.poll.id,
      optionIds: [fx.options[0].id],
      voterSessionId: "sess-after-vote",
    });
    assert.equal(voted.ok, true);
    const applied = await applyPollOptionsPatch(prisma, {
      pollId: fx.poll.id,
      labelsRaw: ["X", "Y"],
      isQuiz: false,
    });
    assert.equal(applied.ok, false);
    assert.equal(applied.status, 409);
    assert.match(String(applied.error), /votes/);
    assert.equal(await voteCount(fx.poll.id), 1);
    const labels = (await optionIds(fx.poll.id)).map((o) => o.label);
    assert.deepEqual(labels, ["A", "B"]);
    await prisma.event.delete({ where: { id: fx.event.id } });
  });

  await test("PG — réécriture d’abord : ancien identifiant refusé, aucun vote orphelin", async () => {
    const fx = await createFixture("rewrite-first");
    const oldId = fx.options[0].id;
    const applied = await applyPollOptionsPatch(prisma, {
      pollId: fx.poll.id,
      labelsRaw: ["Nouveau A", "Nouveau B"],
      isQuiz: false,
    });
    assert.equal(applied.ok, true);
    const voted = await submitVote(prisma, {
      pollId: fx.poll.id,
      optionIds: [oldId],
      voterSessionId: "sess-stale",
    });
    assert.equal(voted.ok, false);
    assert.match(String(voted.message), /Aucune réponse valide/);
    assert.equal(await voteCount(fx.poll.id), 0);
    const current = await optionIds(fx.poll.id);
    assert.deepEqual(
      current.map((o) => o.label),
      ["Nouveau A", "Nouveau B"],
    );
    const orphan = await prisma.vote.count({
      where: { optionId: oldId },
    });
    assert.equal(orphan, 0);
    await prisma.event.delete({ where: { id: fx.event.id } });
  });

  await test("PG — vote puis suppression réelle refusée, question intacte", async () => {
    const fx = await createFixture("del-after-vote");
    await prisma.poll.update({
      where: { id: fx.poll.id },
      data: { status: "CLOSED" },
    });
    await prisma.event.update({
      where: { id: fx.event.id },
      data: { voteState: "CLOSED", activePollId: null },
    });
    // Le vote réel exige une question ouverte : on vote avant de fermer.
    await prisma.event.update({
      where: { id: fx.event.id },
      data: { voteState: "OPEN" },
    });
    await prisma.poll.update({
      where: { id: fx.poll.id },
      data: { status: "ACTIVE" },
    });
    const voted = await submitVote(prisma, {
      pollId: fx.poll.id,
      optionIds: [fx.options[1].id],
      voterSessionId: "sess-del",
    });
    assert.equal(voted.ok, true);
    await prisma.event.update({
      where: { id: fx.event.id },
      data: { voteState: "CLOSED", activePollId: null },
    });
    await prisma.poll.update({
      where: { id: fx.poll.id },
      data: { status: "CLOSED" },
    });
    const deleted = await applyEventPollDelete(prisma, {
      eventId: fx.event.id,
      pollId: fx.poll.id,
    });
    assert.equal(deleted.ok, false);
    assert.equal(await voteCount(fx.poll.id), 1);
    const still = await prisma.poll.findUnique({ where: { id: fx.poll.id } });
    assert.ok(still);
    await prisma.event.delete({ where: { id: fx.event.id } });
  });

  await test("PG — suppression d’une question vierge autorisée", async () => {
    const fx = await createFixture("del-blank");
    await prisma.event.update({
      where: { id: fx.event.id },
      data: { voteState: "CLOSED", activePollId: null, isLiveConsumed: false },
    });
    await prisma.poll.update({
      where: { id: fx.poll.id },
      data: { status: "DRAFT" },
    });
    const deleted = await applyEventPollDelete(prisma, {
      eventId: fx.event.id,
      pollId: fx.poll.id,
    });
    assert.equal(deleted.ok, true);
    const gone = await prisma.poll.findUnique({ where: { id: fx.poll.id } });
    assert.equal(gone, null);
    await prisma.event.delete({ where: { id: fx.event.id } });
  });

  await test("PG — vote après suppression refusée, aucun faux succès", async () => {
    const fx = await createFixture("vote-after-del");
    const optionId = fx.options[0].id;
    await prisma.event.update({
      where: { id: fx.event.id },
      data: { voteState: "CLOSED", activePollId: null, isLiveConsumed: false },
    });
    await prisma.poll.update({
      where: { id: fx.poll.id },
      data: { status: "DRAFT" },
    });
    const deleted = await applyEventPollDelete(prisma, {
      eventId: fx.event.id,
      pollId: fx.poll.id,
    });
    assert.equal(deleted.ok, true);
    const voted = await submitVote(prisma, {
      pollId: fx.poll.id,
      optionIds: [optionId],
      voterSessionId: "sess-gone",
    });
    assert.equal(voted.ok, false);
    assert.match(String(voted.message), /introuvable/);
    assert.equal(await prisma.vote.count({ where: { pollId: fx.poll.id } }), 0);
    await prisma.event.delete({ where: { id: fx.event.id } });
  });

  await test("PG — TEST : vote concurrent exige toujours la confirmation", async () => {
    const fx = await createFixture("test-wipe", { isLiveConsumed: false });
    const voted = await submitVote(prisma, {
      pollId: fx.poll.id,
      optionIds: [fx.options[0].id],
      voterSessionId: "sess-test",
    });
    assert.equal(voted.ok, true);
    await prisma.event.update({
      where: { id: fx.event.id },
      data: { voteState: "CLOSED", activePollId: null },
    });
    await prisma.poll.update({
      where: { id: fx.poll.id },
      data: { status: "CLOSED" },
    });
    const refused = await applyEventPollDelete(prisma, {
      eventId: fx.event.id,
      pollId: fx.poll.id,
      confirmWipeTestData: false,
    });
    assert.equal(refused.ok, false);
    assert.equal(refused.requiresWipeConfirm, true);
    assert.equal(await voteCount(fx.poll.id), 1);
    const wiped = await applyEventPollDelete(prisma, {
      eventId: fx.event.id,
      pollId: fx.poll.id,
      confirmWipeTestData: true,
    });
    assert.equal(wiped.ok, true);
    assert.equal(await prisma.vote.count({ where: { pollId: fx.poll.id } }), 0);
    await prisma.event.delete({ where: { id: fx.event.id } });
  });

  await test("PG — Libre-service : vote accepté puis réécriture refusée", async () => {
    const fx = await createFixture("ss", {
      consultationMode: "SELF_SERVICE",
      selfServiceOpen: true,
      voteState: "CLOSED",
    });
    const voted = await submitVote(prisma, {
      pollId: fx.poll.id,
      optionIds: [fx.options[0].id],
      voterSessionId: "sess-ss",
    });
    assert.equal(voted.ok, true);
    const applied = await applyPollOptionsPatch(prisma, {
      pollId: fx.poll.id,
      labelsRaw: ["Z", "W"],
      isQuiz: false,
    });
    assert.equal(applied.ok, false);
    assert.equal(await voteCount(fx.poll.id), 1);
    await prisma.event.delete({ where: { id: fx.event.id } });
  });

  await test("PG — FOR SHARE retient la réécriture jusqu’au vote enregistré", async () => {
    const fx = await createFixture("hold-share");
    let release;
    const held = new Promise((resolve) => {
      release = resolve;
    });
    let locked;
    const lockedGate = new Promise((resolve) => {
      locked = resolve;
    });
    const holder = prismaB.$transaction(async (tx) => {
      const ok = await lockPollRowForVote(tx, fx.poll.id);
      assert.equal(ok, true);
      await tx.vote.create({
        data: {
          pollId: fx.poll.id,
          optionId: fx.options[0].id,
          voterSessionId: "sess-hold",
        },
      });
      locked();
      await held;
    });
    await lockedGate;
    let patchSettled = false;
    const patchPromise = applyPollOptionsPatch(prisma, {
      pollId: fx.poll.id,
      labelsRaw: ["P", "Q"],
      isQuiz: false,
    }).then((result) => {
      patchSettled = true;
      return result;
    });
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(patchSettled, false);
    release();
    await holder;
    const applied = await patchPromise;
    assert.equal(applied.ok, false);
    assert.equal(await voteCount(fx.poll.id), 1);
    const labels = (await optionIds(fx.poll.id)).map((o) => o.label);
    assert.deepEqual(labels, ["A", "B"]);
    await prisma.event.delete({ where: { id: fx.event.id } });
  });

  await test("PG — concurrence réelle vote / réécriture : aucun vote accepté perdu", async () => {
    for (let i = 0; i < 12; i += 1) {
      const fx = await createFixture(`race-opt-${i}`);
      const oldId = fx.options[0].id;
      const [voted, applied] = await Promise.all([
        submitVote(prisma, {
          pollId: fx.poll.id,
          optionIds: [oldId],
          voterSessionId: `sess-race-opt-${i}`,
        }),
        applyPollOptionsPatch(prismaB, {
          pollId: fx.poll.id,
          labelsRaw: ["R1", "R2"],
          isQuiz: false,
        }),
      ]);
      const votes = await prisma.vote.findMany({
        where: { pollId: fx.poll.id },
        select: { optionId: true },
      });
      const current = await optionIds(fx.poll.id);
      const currentIds = new Set(current.map((o) => o.id));
      if (voted.ok) {
        assert.equal(votes.length, 1);
        assert.equal(applied.ok, false);
        assert.equal(currentIds.has(votes[0].optionId), true);
        assert.deepEqual(
          current.map((o) => o.label),
          ["A", "B"],
        );
      } else {
        assert.equal(applied.ok, true);
        assert.equal(votes.length, 0);
        assert.deepEqual(
          current.map((o) => o.label),
          ["R1", "R2"],
        );
      }
      for (const vote of votes) {
        assert.equal(currentIds.has(vote.optionId), true);
      }
      await prisma.event.delete({ where: { id: fx.event.id } });
    }
  });

  await test("PG — concurrence réelle vote / suppression : aucun vote accepté perdu hors wipe TEST", async () => {
    for (let i = 0; i < 12; i += 1) {
      const fx = await createFixture(`race-del-${i}`);
      const [voted, deleted] = await Promise.all([
        submitVote(prisma, {
          pollId: fx.poll.id,
          optionIds: [fx.options[0].id],
          voterSessionId: `sess-race-del-${i}`,
        }),
        applyEventPollDelete(prismaB, {
          eventId: fx.event.id,
          pollId: fx.poll.id,
        }),
      ]);
      const poll = await prisma.poll.findUnique({ where: { id: fx.poll.id } });
      const votes = await voteCount(fx.poll.id);
      if (voted.ok) {
        assert.equal(deleted.ok, false);
        assert.ok(poll);
        assert.equal(votes, 1);
      } else if (deleted.ok) {
        assert.equal(poll, null);
        assert.equal(votes, 0);
      } else {
        // Suppression refusée pour une autre garde (vote ouvert / antenne) :
        // le vote ne doit pas avoir été accepté puis effacé.
        assert.equal(votes, voted.ok ? 1 : 0);
      }
      await prisma.event.delete({ where: { id: fx.event.id } });
    }
  });

  await test("PG — TEST fermé : un vote encore sous FOR SHARE empêche la suppression sans confirmation", async () => {
    const fx = await createFixture("hold-del", { isLiveConsumed: false });
    await prisma.event.update({
      where: { id: fx.event.id },
      data: { voteState: "CLOSED", activePollId: null },
    });
    await prisma.poll.update({
      where: { id: fx.poll.id },
      data: { status: "CLOSED" },
    });
    let release;
    const held = new Promise((resolve) => {
      release = resolve;
    });
    let locked;
    const lockedGate = new Promise((resolve) => {
      locked = resolve;
    });
    const holder = prismaB.$transaction(async (tx) => {
      const ok = await lockPollRowForVote(tx, fx.poll.id);
      assert.equal(ok, true);
      await tx.vote.create({
        data: {
          pollId: fx.poll.id,
          optionId: fx.options[0].id,
          voterSessionId: "sess-hold-del",
        },
      });
      locked();
      await held;
    });
    await lockedGate;
    let deleteSettled = false;
    const deletePromise = applyEventPollDelete(prisma, {
      eventId: fx.event.id,
      pollId: fx.poll.id,
      confirmWipeTestData: false,
    }).then((result) => {
      deleteSettled = true;
      return result;
    });
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(deleteSettled, false);
    release();
    await holder;
    const deleted = await deletePromise;
    assert.equal(deleted.ok, false);
    assert.equal(deleted.requiresWipeConfirm, true);
    assert.equal(await voteCount(fx.poll.id), 1);
    await prisma.event.delete({ where: { id: fx.event.id } });
  });

  await test("PG — mapping duplication quiz : isCorrect recopié, données collectées absentes", async () => {
    const source = await prisma.event.create({
      data: {
        userId: user.id,
        title: "Source quiz",
        slug: `gq41-src-${stamp}`,
        status: "PUBLISHED",
        polls: {
          create: {
            title: "Quiz",
            question: "Capitale ?",
            type: "QUIZ",
            status: "CLOSED",
            order: 0,
            options: {
              create: [
                { label: "Paris", order: 0, isCorrect: true },
                { label: "Lyon", order: 1, isCorrect: false },
              ],
            },
          },
        },
      },
      include: { polls: { include: { options: true, votes: true } } },
    });
    const srcPoll = source.polls[0];
    await prisma.vote.create({
      data: {
        pollId: srcPoll.id,
        optionId: srcPoll.options[0].id,
        voterSessionId: "sess-src-quiz",
      },
    });
    const duplicated = await prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: {
          userId: user.id,
          title: `${source.title} (copie)`,
          slug: `gq41-copy-${stamp}`,
          status: "PUBLISHED",
        },
      });
      const sp = await tx.poll.findUnique({
        where: { id: srcPoll.id },
        include: { options: { orderBy: { order: "asc" } } },
      });
      const created = await tx.poll.create({
        data: {
          eventId: event.id,
          title: sp.title,
          question: sp.question,
          type: sp.type,
          status: "ACTIVE",
          order: 0,
          options: {
            create: sp.options.map((o) => ({
              label: o.label,
              order: o.order,
              isCorrect:
                String(sp.type || "").toUpperCase() === "QUIZ"
                  ? Boolean(o.isCorrect)
                  : false,
            })),
          },
        },
        include: { options: { orderBy: { order: "asc" } }, votes: true },
      });
      return { event, created };
    });
    assert.notEqual(duplicated.created.id, srcPoll.id);
    assert.equal(duplicated.created.options[0].isCorrect, true);
    assert.equal(duplicated.created.options[1].isCorrect, false);
    assert.notEqual(duplicated.created.options[0].id, srcPoll.options[0].id);
    assert.equal(duplicated.created.votes.length, 0);
    assert.equal(
      await prisma.vote.count({ where: { pollId: srcPoll.id } }),
      1,
    );
    await prisma.event.delete({ where: { id: duplicated.event.id } });
    await prisma.event.delete({ where: { id: source.id } });
  });

  await prisma.user.delete({ where: { id: user.id } });
  await prisma.$disconnect();
  await prismaB.$disconnect();
}

if (failed > 0) {
  console.error(`\n${failed} test(s) en échec`);
  process.exit(1);
}
console.log(
  skippedPg
    ? "\nOK — GQ.4.1 source ; PostgreSQL non exécuté"
    : "\nOK — GQ.4.1 intégrité des votes",
);
