/**
 * V1H Lot B — signalement des contributions publiques.
 * Réutilise les statuts de traitement des échanges, sans mélanger les commentaires.
 */

const crypto = require("crypto");
const {
  isOpenTextPollType,
  isWordCloudPollType,
} = require("./openContribution");

function normalizeReportReason(raw) {
  const reason = typeof raw === "string" ? raw.trim() : "";
  if (!reason || reason.length < 3) {
    return { ok: false, status: 400, error: "Motif de signalement requis." };
  }
  if (reason.length > 500 || /[<>]/.test(reason)) {
    return { ok: false, status: 400, error: "Motif invalide." };
  }
  return { ok: true, reason };
}

function reporterKeyFor({ userId, voterSessionId }) {
  const source = userId
    ? `user:${userId}`
    : voterSessionId
      ? `session:${voterSessionId}`
      : "";
  if (!source) return null;
  return crypto.createHash("sha256").update(source).digest("hex");
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{
 *   pollId: string;
 *   contributionId?: string;
 *   term?: string;
 *   reason: unknown;
 *   userId?: string | null;
 *   voterSessionId?: string | null;
 * }} input
 */
async function reportPublicContribution(prisma, input) {
  const reason = normalizeReportReason(input.reason);
  if (!reason.ok) return reason;
  const reporterKey = reporterKeyFor(input);
  if (!reporterKey) {
    return { ok: false, status: 400, error: "Signalement incomplet." };
  }
  const poll = await prisma.poll.findUnique({
    where: { id: input.pollId },
    select: { id: true, type: true, openTextPublic: true },
  });
  if (!poll) return { ok: false, status: 404, error: "Question introuvable." };

  let targetKey = "";
  let contributionId = null;
  let wordTermId = null;
  if (isOpenTextPollType(poll.type)) {
    if (!poll.openTextPublic) {
      return { ok: false, status: 404, error: "Contenu introuvable." };
    }
    const row = await prisma.pollContribution.findFirst({
      where: {
        id: String(input.contributionId || ""),
        pollId: poll.id,
        status: "APPROVED",
      },
      select: { id: true },
    });
    if (!row) return { ok: false, status: 404, error: "Contenu introuvable." };
    contributionId = row.id;
    targetKey = `contribution:${row.id}`;
  } else if (isWordCloudPollType(poll.type)) {
    const term = await prisma.pollWordTerm.findFirst({
      where: {
        pollId: poll.id,
        normalizedTerm: String(input.term || "").trim(),
        status: "APPROVED",
      },
      select: { id: true, normalizedTerm: true },
    });
    if (!term) return { ok: false, status: 404, error: "Contenu introuvable." };
    wordTermId = term.id;
    targetKey = `term:${term.normalizedTerm}`;
  } else {
    return { ok: false, status: 404, error: "Contenu introuvable." };
  }

  try {
    const created = await prisma.pollContributionReport.create({
      data: {
        pollId: poll.id,
        contributionId,
        wordTermId,
        targetKey,
        reporterUserId: input.userId || null,
        reporterKey,
        reason: reason.reason,
      },
      select: { id: true, status: true },
    });
    return { ok: true, report: created };
  } catch (err) {
    if (err?.code === "P2002") {
      return {
        ok: false,
        status: 409,
        error: "Ce contenu a déjà été signalé.",
      };
    }
    throw err;
  }
}

function publicReportJson(report) {
  const publishedText =
    report.contribution?.status === "APPROVED" && report.poll?.openTextPublic
      ? report.contribution.text
      : report.wordTerm?.status === "APPROVED"
        ? report.wordTerm.displayText
        : null;
  if (!publishedText) return null;
  return {
    id: report.id,
    pollId: report.pollId,
    question: report.poll?.question || "",
    text: publishedText,
    reason: report.reason,
    status: report.status,
    createdAt: report.createdAt.toISOString(),
    reviewedAt: report.reviewedAt ? report.reviewedAt.toISOString() : null,
  };
}

async function listContributionReports(prisma, { eventId, status, adminPublicOnly }) {
  const where = {
    poll: { eventId },
    ...(status ? { status } : {}),
  };
  const rows = await prisma.pollContributionReport.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      poll: { select: { question: true, openTextPublic: true, type: true, eventId: true } },
      contribution: { select: { text: true, status: true } },
      wordTerm: { select: { displayText: true, status: true } },
    },
  });
  return rows
    .map((row) => {
      const json = publicReportJson(row);
      if (!json) return null;
      if (adminPublicOnly && row.poll?.openTextPublic === false) return null;
      return json;
    })
    .filter(Boolean);
}

module.exports = {
  normalizeReportReason,
  reporterKeyFor,
  reportPublicContribution,
  listContributionReports,
  publicReportJson,
};
