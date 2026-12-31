/**
 * V1J.A — gestion organisateur du module Concours.
 * Création, modification, prévisualisation. Pas d’ouverture participant (V1J.B).
 */

const {
  DEFAULT_RETENTION_DAYS,
  MAX_PRIZES,
  MAX_QUESTIONS,
  RULES_DISCLAIMER,
  STATUS_LABELS,
  fail,
  cleanText,
  summarizePrizes,
  contestConfigHash,
  buildContestRulesTemplate,
  normalizePrizeInput,
  normalizeQuestionInput,
  applyContestConfigPatch,
  contestReadiness,
  rulesAreValidated,
  contestMaxScore,
  minScoreChoices,
  reconcileMinScore,
  parseBulkContestQuestions,
} = require("./contestModule");
const { buildContestDefinition, FORM_DEFINITION_VERSION } = require("./forms/formCapture");

const contestInclude = {
  prizes: { orderBy: [{ attributionOrder: "asc" }, { createdAt: "asc" }] },
  questions: { orderBy: { position: "asc" } },
  event: {
    select: {
      startsAt: true,
      organizerProfile: {
        select: {
          displayName: true,
          publicEmail: true,
          publicPhone: true,
          websiteUrl: true,
          city: true,
        },
      },
      user: { select: { firstName: true, lastName: true } },
    },
  },
};

function withContestContext(contest) {
  if (!contest) return contest;
  const profile = contest.event?.organizerProfile;
  const user = contest.event?.user;
  const displayName =
    profile?.displayName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    null;
  return {
    ...contest,
    eventStartsAt: contest.event?.startsAt || null,
    organizer: displayName
      ? {
          displayName,
          publicEmail: profile?.publicEmail || null,
          publicPhone: profile?.publicPhone || null,
          websiteUrl: profile?.websiteUrl || null,
          city: profile?.city || null,
        }
      : null,
  };
}

function serializePrize(prize) {
  return {
    id: prize.id,
    name: prize.name,
    quantity: prize.quantity,
    description: prize.description ?? null,
    imageUrl: prize.imageUrl ?? null,
    valueCents: prize.valueCents ?? null,
    attributionOrder: prize.attributionOrder,
    substituteCount: prize.substituteCount,
  };
}

function serializeQuestion(question) {
  return {
    id: question.id,
    position: question.position,
    question: question.question,
    description: question.description ?? null,
    options: Array.isArray(question.options) ? question.options : [],
    points: question.points,
  };
}

function serializeContest(contest, { includeDetails = true } = {}) {
  contest = withContestContext(contest);
  const prizes = Array.isArray(contest.prizes) ? contest.prizes : [];
  const questions = Array.isArray(contest.questions) ? contest.questions : [];
  const summary = summarizePrizes(prizes);
  const readiness = contestReadiness({ ...contest, prizes, questions });
  return {
    id: contest.id,
    eventId: contest.eventId,
    title: contest.title,
    description: contest.description ?? null,
    status: contest.status,
    statusLabel: STATUS_LABELS[contest.status] || contest.status,
    questionMode: contest.questionMode,
    selectionMode: contest.selectionMode,
    minScore: contest.minScore ?? null,
    freeParticipation: true,
    accountRequired: false,
    participationMode: contest.participationMode,
    maxParticipations: contest.maxParticipations,
    identityMode: contest.identityMode,
    collectContacts: Boolean(contest.collectContacts),
    scheduleMode: contest.scheduleMode,
    scheduledOpenAt: contest.scheduledOpenAt
      ? new Date(contest.scheduledOpenAt).toISOString()
      : null,
    scheduledCloseAt: contest.scheduledCloseAt
      ? new Date(contest.scheduledCloseAt).toISOString()
      : null,
    eligibilityText: contest.eligibilityText ?? null,
    eligibilityMinAge: contest.eligibilityMinAge ?? null,
    onePrizePerWinner: contest.onePrizePerWinner !== false,
    formDefinition: contest.formDefinition ?? null,
    formTemplateKey: contest.formTemplateKey ?? null,
    formSchemaVersion: contest.formSchemaVersion,
    rulesSource: contest.rulesSource,
    rulesText: contest.rulesText ?? null,
    rulesDisclaimer: RULES_DISCLAIMER,
    rulesValidated: rulesAreValidated({ ...contest, prizes, questions }),
    rulesValidatedAt: contest.rulesValidatedAt
      ? new Date(contest.rulesValidatedAt).toISOString()
      : null,
    retentionDays: contest.retentionDays,
    prizeCount: summary.prizeCount,
    prizeLotCount: summary.prizeLotCount,
    totalValueCents: summary.totalValueCents,
    totalValueComplete: summary.totalValueComplete,
    questionCount: questions.length || Number(contest._count?.questions || 0),
    ready: readiness.ok,
    readinessErrors: readiness.errors,
    readinessItems: readiness.items,
    maxScore: contestMaxScore(questions),
    minScoreChoices: minScoreChoices(questions),
    organizer: contest.organizer,
    organizerComplete: Boolean(
      contest.organizer?.displayName &&
        (contest.organizer.publicEmail ||
          contest.organizer.publicPhone ||
          contest.organizer.websiteUrl),
    ),
    locked: false,
    prizes: includeDetails ? prizes.map(serializePrize) : undefined,
    questions: includeDetails ? questions.map(serializeQuestion) : undefined,
    createdAt: contest.createdAt ? new Date(contest.createdAt).toISOString() : null,
    updatedAt: contest.updatedAt ? new Date(contest.updatedAt).toISOString() : null,
  };
}

async function loadContestForOwner(db, eventId, contestId) {
  return db.contest.findFirst({
    where: { id: String(contestId || ""), eventId },
    include: contestInclude,
  });
}

async function listEventContests(db, eventId, opts = {}) {
  const includeDetails = opts.includeDetails !== false;
  const rows = await db.contest.findMany({
    where: { eventId },
    orderBy: { createdAt: "asc" },
    include: includeDetails
      ? contestInclude
      : { _count: { select: { prizes: true, questions: true } }, prizes: true },
  });
  return rows.map((row) => serializeContest(row, { includeDetails }));
}

async function assertEventWritable(db, eventId) {
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { id: true, isLocked: true, consultationMode: true },
  });
  if (!event) return fail(404, "Événement introuvable.");
  if (event.isLocked) return fail(403, "Cet événement est terminé.");
  return { ok: true, event };
}

async function createContest(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const title = cleanText(input.title, 160) || "Nouveau concours";
  const formDefinition = buildContestDefinition();
  const draft = {
    title,
    description: cleanText(input.description, 1000),
    questionMode: "NONE",
    selectionMode: "FULL_DRAW",
    participationMode: "SINGLE",
    maxParticipations: 1,
    identityMode: "NOMINATIVE",
    collectContacts: true,
    scheduleMode: "MANUAL",
    onePrizePerWinner: true,
    retentionDays: DEFAULT_RETENTION_DAYS,
    rulesSource: "GENERATED",
    formDefinition,
    prizes: [],
    questions: [],
  };
  const contest = await db.contest.create({
    data: {
      eventId: input.eventId,
      title: draft.title,
      description: draft.description,
      formDefinition,
      formTemplateKey: formDefinition.templateKey,
      formSchemaVersion: FORM_DEFINITION_VERSION,
      rulesText: buildContestRulesTemplate(
        withContestContext({
          ...draft,
          event: (
            await db.event.findUnique({
              where: { id: input.eventId },
              select: contestInclude.event.select,
            })
          ),
        }),
      ),
      retentionDays: DEFAULT_RETENTION_DAYS,
    },
    include: contestInclude,
  });
  return { ok: true, contest: serializeContest(contest) };
}

async function replacePrizes(tx, contestId, prizesInput) {
  if (!Array.isArray(prizesInput)) return fail(400, "Liste de lots invalide.");
  if (prizesInput.length > MAX_PRIZES) {
    return fail(400, `Maximum ${MAX_PRIZES} lots.`);
  }
  const prizes = [];
  for (let i = 0; i < prizesInput.length; i += 1) {
    const parsed = normalizePrizeInput(prizesInput[i], i);
    if (!parsed.ok) return parsed;
    prizes.push(parsed.prize);
  }
  await tx.contestPrize.deleteMany({ where: { contestId } });
  if (prizes.length) {
    await tx.contestPrize.createMany({
      data: prizes.map((prize, index) => ({
        contestId,
        ...prize,
        attributionOrder: prize.attributionOrder ?? index,
      })),
    });
  }
  return { ok: true };
}

async function invalidateRulesIfNeeded(tx, contestId) {
  const contest = await tx.contest.findUnique({
    where: { id: contestId },
    include: contestInclude,
  });
  if (!contest) return;
  if (!rulesAreValidated(contest) && contest.status === "READY") {
    await tx.contest.update({
      where: { id: contestId },
      data: { status: "DRAFT", rulesValidatedAt: null, rulesValidatedHash: null },
    });
    return;
  }
  if (contest.rulesValidatedAt && !rulesAreValidated(contest)) {
    await tx.contest.update({
      where: { id: contestId },
      data: {
        status: "DRAFT",
        rulesValidatedAt: null,
        rulesValidatedHash: null,
      },
    });
  }
}

async function updateContest(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const current = await loadContestForOwner(db, input.eventId, input.contestId);
  if (!current) return fail(404, "Concours introuvable.");
  const patch = applyContestConfigPatch(current, input.body || {});
  if (!patch.ok) return patch;

  await db.$transaction(async (tx) => {
    if (Object.keys(patch.data).length) {
      await tx.contest.update({
        where: { id: current.id },
        data: patch.data,
      });
    }
    if (input.body?.prizes !== undefined) {
      const replaced = await replacePrizes(tx, current.id, input.body.prizes);
      if (!replaced.ok) {
        const error = new Error(replaced.error);
        error.status = replaced.status;
        throw error;
      }
    }
    const fresh = await tx.contest.findUnique({
      where: { id: current.id },
      include: contestInclude,
    });
    if (fresh.rulesSource === "GENERATED" && input.body?.rulesText === undefined) {
      await tx.contest.update({
        where: { id: current.id },
        data: { rulesText: buildContestRulesTemplate(withContestContext(fresh)) },
      });
    }
    await invalidateRulesIfNeeded(tx, current.id);
  }).catch((error) => {
    if (error?.status) {
      throw Object.assign(error, {
        contestFail: fail(error.status, error.message),
      });
    }
    throw error;
  });

  const contest = await loadContestForOwner(db, input.eventId, input.contestId);
  return { ok: true, contest: serializeContest(contest) };
}

async function regenerateContestRules(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const current = await loadContestForOwner(db, input.eventId, input.contestId);
  if (!current) return fail(404, "Concours introuvable.");
  const rulesText = buildContestRulesTemplate(withContestContext(current));
  await db.contest.update({
    where: { id: current.id },
    data: {
      rulesSource: "GENERATED",
      rulesText,
      rulesValidatedAt: null,
      rulesValidatedHash: null,
      status: "DRAFT",
    },
  });
  const contest = await loadContestForOwner(db, input.eventId, input.contestId);
  return { ok: true, contest: serializeContest(contest) };
}

async function validateContestRules(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const current = await loadContestForOwner(db, input.eventId, input.contestId);
  if (!current) return fail(404, "Concours introuvable.");
  let rulesText = cleanText(input.body?.rulesText ?? current.rulesText, 20000);
  if (!rulesText && current.rulesSource === "GENERATED") {
    rulesText = buildContestRulesTemplate(withContestContext(current));
  }
  if (!rulesText) return fail(400, "Le règlement est obligatoire avant validation.");
  const next = { ...current, rulesText };
  const hash = contestConfigHash(next);
  await db.contest.update({
    where: { id: current.id },
    data: {
      rulesText,
      rulesValidatedAt: new Date(),
      rulesValidatedHash: hash,
    },
  });
  const contest = await loadContestForOwner(db, input.eventId, input.contestId);
  return { ok: true, contest: serializeContest(contest) };
}

async function markContestReady(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const current = await loadContestForOwner(db, input.eventId, input.contestId);
  if (!current) return fail(404, "Concours introuvable.");
  const readiness = contestReadiness(current);
  if (!readiness.ok) {
    return fail(400, readiness.errors[0] || "Le concours est incomplet.");
  }
  await db.contest.update({
    where: { id: current.id },
    data: { status: "READY" },
  });
  const contest = await loadContestForOwner(db, input.eventId, input.contestId);
  return { ok: true, contest: serializeContest(contest) };
}

async function createContestQuestion(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const current = await loadContestForOwner(db, input.eventId, input.contestId);
  if (!current) return fail(404, "Concours introuvable.");
  if (current.questionMode !== "WITH_QUESTIONS") {
    return fail(400, "Passez le concours en mode « avec questions » pour en ajouter.");
  }
  if ((current.questions || []).length >= MAX_QUESTIONS) {
    return fail(400, `Maximum ${MAX_QUESTIONS} questions.`);
  }
  const parsed = normalizeQuestionInput(input.body || {});
  if (!parsed.ok) return parsed;
  const position = (current.questions || []).length;
  await db.contestQuestion.create({
    data: {
      contestId: current.id,
      position,
      ...parsed.question,
    },
  });
  await reconcileContestScore(db, current.id);
  const contest = await loadContestForOwner(db, input.eventId, input.contestId);
  return { ok: true, contest: serializeContest(contest) };
}

async function updateContestQuestion(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const current = await loadContestForOwner(db, input.eventId, input.contestId);
  if (!current) return fail(404, "Concours introuvable.");
  const existing = (current.questions || []).find((row) => row.id === input.questionId);
  if (!existing) return fail(404, "Question introuvable.");
  const parsed = normalizeQuestionInput({ ...existing, ...(input.body || {}) });
  if (!parsed.ok) return parsed;
  await db.contestQuestion.update({
    where: { id: existing.id },
    data: parsed.question,
  });
  await reconcileContestScore(db, current.id);
  const contest = await loadContestForOwner(db, input.eventId, input.contestId);
  return { ok: true, contest: serializeContest(contest) };
}

async function deleteContestQuestion(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const current = await loadContestForOwner(db, input.eventId, input.contestId);
  if (!current) return fail(404, "Concours introuvable.");
  const existing = (current.questions || []).find((row) => row.id === input.questionId);
  if (!existing) return fail(404, "Question introuvable.");
  await db.$transaction(async (tx) => {
    await tx.contestQuestion.delete({ where: { id: existing.id } });
    const remaining = await tx.contestQuestion.findMany({
      where: { contestId: current.id },
      orderBy: { position: "asc" },
    });
    for (let i = 0; i < remaining.length; i += 1) {
      if (remaining[i].position !== i) {
        await tx.contestQuestion.update({
          where: { id: remaining[i].id },
          data: { position: i },
        });
      }
    }
    await tx.contest.update({
      where: { id: current.id },
      data: { status: "DRAFT", rulesValidatedAt: null, rulesValidatedHash: null },
    });
  });
  await reconcileContestScore(db, current.id);
  const contest = await loadContestForOwner(db, input.eventId, input.contestId);
  return { ok: true, contest: serializeContest(contest) };
}

async function reconcileContestScore(db, contestId) {
  const contest = await db.contest.findUnique({
    where: { id: contestId },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  if (!contest || contest.selectionMode !== "MIN_SCORE") {
    await db.contest.update({
      where: { id: contestId },
      data: { status: "DRAFT", rulesValidatedAt: null, rulesValidatedHash: null },
    });
    return;
  }
  const nextScore = reconcileMinScore(contest);
  await db.contest.update({
    where: { id: contestId },
    data: {
      minScore: nextScore,
      status: "DRAFT",
      rulesValidatedAt: null,
      rulesValidatedHash: null,
    },
  });
}

async function importContestQuestions(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const current = await loadContestForOwner(db, input.eventId, input.contestId);
  if (!current) return fail(404, "Concours introuvable.");
  if (current.questionMode !== "WITH_QUESTIONS") {
    return fail(400, "Passez le concours en mode « avec questions » pour en ajouter.");
  }
  const parsed = parseBulkContestQuestions(input.body?.text);
  if (!parsed.ok) return parsed;
  const existing = (current.questions || []).length;
  if (existing + parsed.questions.length > MAX_QUESTIONS) {
    return fail(400, `Maximum ${MAX_QUESTIONS} questions.`);
  }
  await db.$transaction(async (tx) => {
    for (let i = 0; i < parsed.questions.length; i += 1) {
      await tx.contestQuestion.create({
        data: {
          contestId: current.id,
          position: existing + i,
          ...parsed.questions[i],
        },
      });
    }
  });
  await reconcileContestScore(db, current.id);
  const contest = await loadContestForOwner(db, input.eventId, input.contestId);
  return { ok: true, contest: serializeContest(contest) };
}

async function duplicateContest(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const current = await loadContestForOwner(db, input.eventId, input.contestId);
  if (!current) return fail(404, "Concours introuvable.");
  const copy = await db.contest.create({
    data: {
      eventId: input.eventId,
      title: `${current.title} (copie)`.slice(0, 160),
      description: current.description,
      status: "DRAFT",
      questionMode: current.questionMode,
      selectionMode: current.selectionMode,
      minScore: current.minScore,
      participationMode: current.participationMode,
      maxParticipations: current.maxParticipations,
      identityMode: current.identityMode,
      collectContacts: current.collectContacts,
      scheduleMode: current.scheduleMode,
      scheduledOpenAt: current.scheduledOpenAt,
      scheduledCloseAt: current.scheduledCloseAt,
      eligibilityText: current.eligibilityText,
      eligibilityMinAge: current.eligibilityMinAge,
      onePrizePerWinner: current.onePrizePerWinner,
      formDefinition: current.formDefinition,
      formTemplateKey: current.formTemplateKey,
      formSchemaVersion: current.formSchemaVersion,
      rulesSource: current.rulesSource,
      rulesText: current.rulesText,
      retentionDays: current.retentionDays,
      prizes: {
        create: (current.prizes || []).map((prize) => ({
          name: prize.name,
          quantity: prize.quantity,
          description: prize.description,
          imageUrl: prize.imageUrl,
          valueCents: prize.valueCents,
          attributionOrder: prize.attributionOrder,
          substituteCount: prize.substituteCount,
        })),
      },
      questions: {
        create: (current.questions || []).map((question) => ({
          position: question.position,
          question: question.question,
          description: question.description,
          options: question.options,
          points: question.points,
        })),
      },
    },
    include: contestInclude,
  });
  return { ok: true, contest: serializeContest(copy) };
}

async function deleteContest(db, input) {
  const writable = await assertEventWritable(db, input.eventId);
  if (!writable.ok) return writable;
  const current = await loadContestForOwner(db, input.eventId, input.contestId);
  if (!current) return fail(404, "Concours introuvable.");
  await db.contest.delete({ where: { id: current.id } });
  return { ok: true };
}

async function copyContestsForDuplicate(tx, sourceEventId, targetEventId) {
  const contests = await tx.contest.findMany({
    where: { eventId: sourceEventId },
    orderBy: { createdAt: "asc" },
    include: contestInclude,
  });
  for (const contest of contests) {
    await tx.contest.create({
      data: {
        eventId: targetEventId,
        title: contest.title,
        description: contest.description,
        status: "DRAFT",
        questionMode: contest.questionMode,
        selectionMode: contest.selectionMode,
        minScore: contest.minScore,
        participationMode: contest.participationMode,
        maxParticipations: contest.maxParticipations,
        identityMode: contest.identityMode,
        collectContacts: contest.collectContacts,
        scheduleMode: contest.scheduleMode,
        scheduledOpenAt: contest.scheduledOpenAt,
        scheduledCloseAt: contest.scheduledCloseAt,
        eligibilityText: contest.eligibilityText,
        eligibilityMinAge: contest.eligibilityMinAge,
        onePrizePerWinner: contest.onePrizePerWinner,
        formDefinition: contest.formDefinition,
        formTemplateKey: contest.formTemplateKey,
        formSchemaVersion: contest.formSchemaVersion,
        rulesSource: contest.rulesSource,
        rulesText: contest.rulesText,
        retentionDays: contest.retentionDays,
        prizes: {
          create: (contest.prizes || []).map((prize) => ({
            name: prize.name,
            quantity: prize.quantity,
            description: prize.description,
            imageUrl: prize.imageUrl,
            valueCents: prize.valueCents,
            attributionOrder: prize.attributionOrder,
            substituteCount: prize.substituteCount,
          })),
        },
        questions: {
          create: (contest.questions || []).map((question) => ({
            position: question.position,
            question: question.question,
            description: question.description,
            options: question.options,
            points: question.points,
          })),
        },
      },
    });
  }
}

module.exports = {
  serializeContest,
  listEventContests,
  loadContestForOwner,
  createContest,
  updateContest,
  regenerateContestRules,
  validateContestRules,
  markContestReady,
  createContestQuestion,
  updateContestQuestion,
  deleteContestQuestion,
  importContestQuestions,
  duplicateContest,
  deleteContest,
  copyContestsForDuplicate,
};
