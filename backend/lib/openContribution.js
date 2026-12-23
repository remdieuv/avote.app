/**
 * V1H Lot B — texte libre et nuage de mots.
 * Normalisation, agrégats et vues publiques. Aucune session dans les sorties.
 */

const OPEN_TEXT_MAX = 500;
const WORD_CLOUD_MAX = 30;
const WORD_CLOUD_PUBLIC_LIMIT = 50;
const ORGANIZER_PAGE_SIZE = 40;

function normalizePollType(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase();
}

function isOpenTextPollType(raw) {
  return normalizePollType(raw) === "OPEN_TEXT";
}

function isWordCloudPollType(raw) {
  return normalizePollType(raw) === "WORD_CLOUD";
}

function isContributionPollType(raw) {
  return isOpenTextPollType(raw) || isWordCloudPollType(raw);
}

function stripControls(value) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

/**
 * Espaces inutiles et espaces multiples. Accents et casse conservés dans le texte original.
 * @param {unknown} raw
 */
function collapseContributionText(raw) {
  return stripControls(raw).replace(/\s+/g, " ").trim();
}

/**
 * @param {unknown} raw
 */
function normalizeWordTerm(raw) {
  const collapsed = collapseContributionText(raw);
  if (!collapsed) return "";
  return collapsed.toLocaleLowerCase("fr");
}

/**
 * @param {unknown} type
 * @param {unknown} raw
 */
function validateContributionText(type, raw) {
  if (typeof raw !== "string") {
    return { ok: false, error: "La contribution est requise." };
  }
  const text = collapseContributionText(raw);
  if (!text) {
    return { ok: false, error: "La contribution ne peut pas être vide." };
  }
  const max = isWordCloudPollType(type) ? WORD_CLOUD_MAX : OPEN_TEXT_MAX;
  if (text.length > max) {
    return {
      ok: false,
      error: `La contribution ne peut pas dépasser ${max} caractères.`,
    };
  }
  if (isWordCloudPollType(type) && /[\n\r]/.test(String(raw))) {
    return { ok: false, error: "Indiquez un mot ou une expression courte." };
  }
  return {
    ok: true,
    text,
    normalizedTerm: isWordCloudPollType(type) ? normalizeWordTerm(text) : null,
  };
}

function normalizeModerationStatus(raw) {
  const status = String(raw || "")
    .trim()
    .toUpperCase();
  if (status === "PENDING" || status === "APPROVED" || status === "HIDDEN") {
    return status;
  }
  return null;
}

/**
 * @param {Array<{ text?: string; status?: string; featured?: boolean; id?: string }>} rows
 * @param {{ publicView?: boolean; openTextPublic?: boolean }} [opts]
 */
function openTextResultsFromRows(rows, opts = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const publicView = opts.publicView === true;
  const openTextPublic = opts.openTextPublic === true;
  const counts = { pending: 0, approved: 0, hidden: 0 };
  for (const row of list) {
    const status = normalizeModerationStatus(row.status) || "PENDING";
    if (status === "APPROVED") counts.approved += 1;
    else if (status === "HIDDEN") counts.hidden += 1;
    else counts.pending += 1;
  }
  if (publicView) {
    if (!openTextPublic) {
      return {
        publicEnabled: false,
        contributionCount: null,
        approvedCount: null,
        featuredText: null,
        items: [],
      };
    }
    const approved = list.filter(
      (row) => normalizeModerationStatus(row.status) === "APPROVED",
    );
    const featured = approved.find((row) => row.featured) || null;
    return {
      publicEnabled: true,
      contributionCount: approved.length,
      approvedCount: approved.length,
      featuredText: featured ? String(featured.text || "") : null,
      items: approved.map((row) => ({
        id: String(row.id || ""),
        text: String(row.text || ""),
      })),
    };
  }
  return {
    publicEnabled: openTextPublic,
    contributionCount: list.length,
    pendingCount: counts.pending,
    approvedCount: counts.approved,
    hiddenCount: counts.hidden,
    featuredId: list.find((row) => row.featured)?.id || null,
    items: list.map((row) => ({
      id: String(row.id || ""),
      text: String(row.text || ""),
      status: normalizeModerationStatus(row.status) || "PENDING",
      featured: Boolean(row.featured),
      createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
    })),
  };
}

/**
 * @param {Array<{ normalizedTerm?: string; displayText?: string; text?: string; status?: string }>} contributions
 * @param {Array<{ normalizedTerm?: string; displayText?: string; status?: string }>} terms
 * @param {{ publicView?: boolean }} [opts]
 */
function wordCloudResultsFromRows(contributions, terms, opts = {}) {
  const rows = Array.isArray(contributions) ? contributions : [];
  const termRows = Array.isArray(terms) ? terms : [];
  const statusByTerm = new Map();
  const displayByTerm = new Map();
  for (const term of termRows) {
    const key = String(term.normalizedTerm || "");
    if (!key) continue;
    statusByTerm.set(key, normalizeModerationStatus(term.status) || "PENDING");
    displayByTerm.set(key, String(term.displayText || key));
  }
  /** @type {Map<string, { term: string; displayText: string; count: number; status: string }>} */
  const grouped = new Map();
  const participants = new Set();
  for (const row of rows) {
    const key = String(row.normalizedTerm || normalizeWordTerm(row.text) || "");
    if (!key) continue;
    participants.add(String(row.voterSessionId || row.id || key + grouped.size));
    const current = grouped.get(key) || {
      term: key,
      displayText: displayByTerm.get(key) || String(row.text || key),
      count: 0,
      status: statusByTerm.get(key) || "PENDING",
    };
    current.count += 1;
    grouped.set(key, current);
  }
  const allTerms = [...grouped.values()].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.term.localeCompare(b.term, "fr");
  });
  const approved = allTerms.filter((term) => term.status === "APPROVED");
  const approvedOccurrences = approved.reduce((sum, term) => sum + term.count, 0);
  const publicView = opts.publicView === true;
  const visible = publicView ? approved.slice(0, WORD_CLOUD_PUBLIC_LIMIT) : allTerms;
  return {
    participantCount: publicView ? approvedOccurrences : rows.length,
    distinctCount: publicView ? approved.length : allTerms.length,
    approvedOccurrences,
    pendingCount: allTerms.filter((term) => term.status === "PENDING").length,
    hiddenCount: allTerms.filter((term) => term.status === "HIDDEN").length,
    terms: visible.map((term) => ({
      term: term.term,
      displayText: term.displayText,
      count: term.count,
      status: publicView ? "APPROVED" : term.status,
      percent:
        approvedOccurrences > 0 && term.status === "APPROVED"
          ? Math.round((term.count / approvedOccurrences) * 1000) / 10
          : 0,
    })),
  };
}

/**
 * Charge uniquement les champs nécessaires à une vue publique ou organisateur.
 * @param {import("@prisma/client").PrismaClient} db
 * @param {{ id: string; type?: string; openTextPublic?: boolean }} poll
 * @param {{ publicView?: boolean }} [opts]
 */
async function loadContributionResults(db, poll, opts = {}) {
  if (!poll?.id || !isContributionPollType(poll.type) || !db?.pollContribution) {
    return { openTextResults: null, wordCloudResults: null, participantCount: 0 };
  }
  const rows = await db.pollContribution.findMany({
    where: { pollId: poll.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      text: true,
      normalizedTerm: true,
      status: true,
      featured: true,
      createdAt: true,
    },
  });
  if (isOpenTextPollType(poll.type)) {
    return {
      openTextResults: openTextResultsFromRows(rows, {
        publicView: opts.publicView !== false,
        openTextPublic: Boolean(poll.openTextPublic),
      }),
      wordCloudResults: null,
      participantCount: rows.length,
    };
  }
  const terms = await db.pollWordTerm.findMany({
    where: { pollId: poll.id },
    select: { normalizedTerm: true, displayText: true, status: true },
  });
  const wordCloudResults = wordCloudResultsFromRows(rows, terms, {
    publicView: opts.publicView !== false,
  });
  return {
    openTextResults: null,
    wordCloudResults,
    participantCount: rows.length,
  };
}

/**
 * Agrégats organisateur sans charger les textes.
 * Le nuage renvoie au plus les 50 termes approuvés pour l’affichage.
 */
async function loadContributionAggregates(db, poll) {
  if (!poll?.id || !isContributionPollType(poll.type) || !db?.pollContribution) {
    return { openTextResults: null, wordCloudResults: null, participantCount: 0 };
  }
  const participantCount = await db.pollContribution.count({
    where: { pollId: poll.id },
  });
  if (isOpenTextPollType(poll.type)) {
    const grouped = await db.pollContribution.groupBy({
      by: ["status"],
      where: { pollId: poll.id },
      _count: { _all: true },
    });
    const counts = { PENDING: 0, APPROVED: 0, HIDDEN: 0 };
    for (const row of grouped) counts[row.status] = row._count._all;
    const featured = poll.openTextPublic
      ? await db.pollContribution.findFirst({
          where: { pollId: poll.id, featured: true, status: "APPROVED" },
          select: { id: true, text: true },
        })
      : null;
    return {
      openTextResults: {
        publicEnabled: Boolean(poll.openTextPublic),
        contributionCount: participantCount,
        pendingCount: counts.PENDING,
        approvedCount: counts.APPROVED,
        hiddenCount: counts.HIDDEN,
        featuredId: featured?.id || null,
        featuredText: featured?.text || null,
        items: [],
      },
      wordCloudResults: null,
      participantCount,
    };
  }
  const [terms, frequencies] = await Promise.all([
    db.pollWordTerm.findMany({
      where: { pollId: poll.id },
      select: { normalizedTerm: true, displayText: true, status: true },
    }),
    db.pollContribution.groupBy({
      by: ["normalizedTerm"],
      where: { pollId: poll.id },
      _count: { _all: true },
    }),
  ]);
  const countByTerm = new Map(
    frequencies.map((row) => [String(row.normalizedTerm || ""), row._count._all]),
  );
  const allTerms = terms
    .map((term) => ({
      term: term.normalizedTerm,
      displayText: term.displayText,
      count: countByTerm.get(term.normalizedTerm) || 0,
      status: term.status,
    }))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term, "fr"));
  const approved = allTerms.filter((term) => term.status === "APPROVED");
  const approvedOccurrences = approved.reduce((sum, term) => sum + term.count, 0);
  return {
    openTextResults: null,
    wordCloudResults: {
      participantCount,
      distinctCount: allTerms.length,
      approvedOccurrences,
      pendingCount: allTerms.filter((term) => term.status === "PENDING").length,
      approvedTermCount: approved.length,
      hiddenCount: allTerms.filter((term) => term.status === "HIDDEN").length,
      terms: approved.slice(0, WORD_CLOUD_PUBLIC_LIMIT).map((term) => ({
        ...term,
        percent:
          approvedOccurrences > 0
            ? Math.round((term.count / approvedOccurrences) * 1000) / 10
            : 0,
      })),
      termPage: allTerms.slice(0, ORGANIZER_PAGE_SIZE),
      termNextOffset:
        allTerms.length > ORGANIZER_PAGE_SIZE ? ORGANIZER_PAGE_SIZE : null,
    },
    participantCount,
  };
}

/**
 * Lignes d’export organisateur. Aucune session.
 */
async function loadContributionExportRows(db, polls) {
  const rows = [];
  for (const poll of Array.isArray(polls) ? polls : []) {
    if (!isContributionPollType(poll.type)) continue;
    const question =
      (typeof poll.question === "string" && poll.question.trim()) ||
      (typeof poll.title === "string" && poll.title.trim()) ||
      "Question";
    if (isOpenTextPollType(poll.type)) {
      const contributions = await db.pollContribution.findMany({
        where: { pollId: poll.id },
        orderBy: { createdAt: "asc" },
        select: { text: true, status: true, createdAt: true },
      });
      for (const row of contributions) {
        rows.push({
          kind: "open_text",
          question,
          text: row.text,
          status: poll.openTextPublic ? row.status : "PRIVATE",
          createdAt: row.createdAt.toISOString(),
        });
      }
      continue;
    }
    const loaded = await loadContributionAggregates(db, poll);
    const frequencies = await db.pollContribution.groupBy({
      by: ["normalizedTerm"],
      where: { pollId: poll.id },
      _count: { _all: true },
    });
    const terms = await db.pollWordTerm.findMany({
      where: { pollId: poll.id },
      select: { normalizedTerm: true, displayText: true, status: true },
    });
    const countByTerm = new Map(
      frequencies.map((row) => [String(row.normalizedTerm || ""), row._count._all]),
    );
    const approvedOccurrences = terms
      .filter((term) => term.status === "APPROVED")
      .reduce((sum, term) => sum + (countByTerm.get(term.normalizedTerm) || 0), 0);
    for (const term of terms) {
      const count = countByTerm.get(term.normalizedTerm) || 0;
      rows.push({
        kind: "word_cloud",
        question,
        text: term.displayText,
        count,
        status: term.status,
        percent:
          term.status === "APPROVED" && approvedOccurrences > 0
            ? Math.round((count / approvedOccurrences) * 1000) / 10
            : "",
      });
    }
    void loaded;
  }
  return rows;
}

module.exports = {
  loadContributionResults,
  loadContributionAggregates,
  loadContributionExportRows,
  OPEN_TEXT_MAX,
  WORD_CLOUD_MAX,
  WORD_CLOUD_PUBLIC_LIMIT,
  ORGANIZER_PAGE_SIZE,
  isOpenTextPollType,
  isWordCloudPollType,
  isContributionPollType,
  collapseContributionText,
  normalizeWordTerm,
  validateContributionText,
  normalizeModerationStatus,
  openTextResultsFromRows,
  wordCloudResultsFromRows,
};
