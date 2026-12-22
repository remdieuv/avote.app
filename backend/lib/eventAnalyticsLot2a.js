/**
 * Lot 2A — agrégats SQL + calculs (source backend pour API / futurs CSV Excel PDF).
 * Formules alignées sur frontend/lib/eventAnalyticsLot2a.js — pas de N+1, pas de dump FE.
 */

const LOT2A_MIN_VOTES_TREND = 5;
const LOT2A_MIN_PARTICIPANTS_RELIABLE = 3;
const LOT2A_MAX_PARTICIPANTS = 1000;
/** Choix uniques d’opinion seulement — quiz ≠ opinion ; lead/contest/multi exclus. */
const LOT2A_CONSENSUS_COMPATIBLE_TYPES = new Set(["single"]);

function isProposedQuestion(poll) {
  const s = String(poll?.status || "").toUpperCase();
  if (s === "ACTIVE" || s === "CLOSED" || s === "ARCHIVED") return true;
  const votes = Number(poll?.voteCount || 0) || 0;
  const parts = Number(poll?.participants || poll?.participantsQuestion || 0) || 0;
  return votes > 0 || parts > 0;
}

function normalizeAnalyticsQuestionType(raw, extra = {}) {
  const t = String(raw || "").toUpperCase();
  if (t === "CONTEST" || t === "CONTEST_ENTRY") return "contest";
  if (t === "QUIZ") return "quiz";
  if (t === "LEAD" || Boolean(extra?.leadEnabled)) return "lead";
  if (t === "MULTIPLE" || t === "MULTIPLE_CHOICE") return "multiple";
  if (t === "SINGLE" || t === "SINGLE_CHOICE" || t === "YES_NO") return "single";
  if (t === "RATING") return "rating";
  if (t === "RANKING") return "ranking";
  const low = String(raw || "").toLowerCase();
  if (["single", "multiple", "quiz", "lead", "contest"].includes(low)) return low;
  return low || "single";
}

function classifyEngagementCategory(answeredCount, proposedCount) {
  const a = Math.max(0, Math.floor(Number(answeredCount) || 0));
  const q = Math.max(0, Math.floor(Number(proposedCount) || 0));
  if (q <= 0 || a <= 0) return null;
  if (a >= q) return "all";
  if (a > q / 2) return "over_half";
  return "half_or_less";
}

function buildParticipantEngagement(input = {}) {
  const proposedCount = Math.max(0, Math.floor(Number(input.proposedCount) || 0));
  const participantsUnique = Math.max(
    0,
    Math.floor(Number(input.participantsUnique) || 0),
  );

  /** @type {Map<number, number>} */
  const hist = new Map();
  const raw = input.answeredHistogram;
  if (Array.isArray(raw)) {
    for (const row of raw) {
      const answered = Math.max(0, Math.floor(Number(row?.answered) || 0));
      const n = Math.max(0, Math.floor(Number(row?.participants) || 0));
      if (n > 0) hist.set(answered, (hist.get(answered) || 0) + n);
    }
  } else if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) {
      const answered = Math.max(0, Math.floor(Number(k) || 0));
      const n = Math.max(0, Math.floor(Number(v) || 0));
      if (n > 0) hist.set(answered, (hist.get(answered) || 0) + n);
    }
  }

  let counted = 0;
  let answeredSum = 0;
  let all = 0;
  let overHalf = 0;
  let halfOrLess = 0;
  for (const [answered, n] of hist.entries()) {
    counted += n;
    answeredSum += answered * n;
    const cat = classifyEngagementCategory(answered, proposedCount);
    if (cat === "all") all += n;
    else if (cat === "over_half") overHalf += n;
    else if (cat === "half_or_less") halfOrLess += n;
  }

  const denom = participantsUnique > 0 ? participantsUnique : counted;
  const pct = (n) => (denom > 0 ? Math.round((n / denom) * 1000) / 10 : 0);
  const avgAnswered =
    denom > 0 ? Math.round((answeredSum / denom) * 100) / 100 : 0;

  /** @type {string[]} */
  const reliabilityNotes = [];
  let reliable = true;
  if (proposedCount <= 0) {
    reliable = false;
    reliabilityNotes.push(
      "Aucune question effectivement proposée : engagement non fiable.",
    );
  }
  if (denom <= 0) {
    reliable = false;
    reliabilityNotes.push(
      "Aucun participant ayant répondu : engagement non calculable.",
    );
  } else if (denom < LOT2A_MIN_PARTICIPANTS_RELIABLE) {
    reliable = false;
    reliabilityNotes.push(
      `Peu de participants (${denom.toLocaleString("fr-FR")}) : engagement peu fiable.`,
    );
  }
  if (denom > LOT2A_MAX_PARTICIPANTS) {
    reliabilityNotes.push(
      `Plus de ${LOT2A_MAX_PARTICIPANTS.toLocaleString("fr-FR")} participants : agrégats plafonnés métier.`,
    );
  }
  if (proposedCount === 1 && denom > 0) {
    reliabilityNotes.push(
      "Une seule question proposée : les catégories « >½ » et « ≤½ » restent vides (tout répondant est en participation complète).",
    );
  }

  return {
    proposedCount,
    participantsUnique: denom,
    avgQuestionsAnswered: avgAnswered,
    completeParticipationRatePct: pct(all),
    categories: [
      {
        id: "all",
        label: "Toutes les questions",
        participants: all,
        pct: pct(all),
      },
      {
        id: "over_half",
        label: "Plus de la moitié (pas toutes)",
        participants: overHalf,
        pct: pct(overHalf),
      },
      {
        id: "half_or_less",
        label: "La moitié ou moins",
        participants: halfOrLess,
        pct: pct(halfOrLess),
      },
    ],
    reliable,
    reliabilityNotes,
    abandonmentClaimed: false,
  };
}

function buildParticipationExtremes(questions = []) {
  const list = (Array.isArray(questions) ? questions : []).map((q, i) => ({
    id: q?.id != null ? String(q.id) : `q-${i}`,
    label: typeof q?.label === "string" ? q.label : "",
    order: Number.isFinite(Number(q?.order)) ? Number(q.order) : i,
    responseRatePct: Number(q?.responseRatePct || 0) || 0,
    participants: Number(q?.participants || q?.participantsQuestion || 0) || 0,
    voteCount: Number(q?.voteCount || 0) || 0,
  }));

  if (!list.length) {
    return {
      kind: "empty",
      avgRatePct: 0,
      gapPct: 0,
      max: [],
      min: [],
      allRatesEqual: false,
      observations: [
        "Aucune question dans le périmètre pour comparer les taux de participation.",
      ],
      abandonmentClaimed: false,
    };
  }

  const avgRatePct =
    Math.round(
      (list.reduce((a, q) => a + q.responseRatePct, 0) / list.length) * 10,
    ) / 10;
  const maxRate = Math.max(...list.map((q) => q.responseRatePct));
  const minRate = Math.min(...list.map((q) => q.responseRatePct));
  const gapPct = Math.round((maxRate - minRate) * 10) / 10;
  const allRatesEqual = Math.abs(maxRate - minRate) < 0.05;
  const max = list
    .filter((q) => Math.abs(q.responseRatePct - maxRate) < 0.05)
    .sort((a, b) => a.order - b.order);
  const min = list
    .filter((q) => Math.abs(q.responseRatePct - minRate) < 0.05)
    .sort((a, b) => a.order - b.order);

  /** @type {string[]} */
  const observations = [];
  const titleOf = (q) => {
    const n = q.order + 1;
    const label = (q.label || "").trim();
    if (!label) return `Question #${n}`;
    const clipped = label.length > 64 ? `${label.slice(0, 61)}…` : label;
    return `#${n} « ${clipped} »`;
  };

  if (list.length === 1) {
    observations.push(
      `${titleOf(list[0])} : taux de participation ${list[0].responseRatePct.toLocaleString("fr-FR")} %.`,
    );
  } else if (allRatesEqual) {
    observations.push(
      `Les ${list.length.toLocaleString("fr-FR")} questions du périmètre ont le même taux de participation (${maxRate.toLocaleString("fr-FR")} %).`,
    );
  } else {
    if (max.length === 1) {
      observations.push(
        `Participation max : ${titleOf(max[0])} (${maxRate.toLocaleString("fr-FR")} %).`,
      );
    } else {
      observations.push(
        `Participation max ex æquo : ${max.map(titleOf).join(" · ")} (${maxRate.toLocaleString("fr-FR")} %).`,
      );
    }
    if (min.length === 1) {
      observations.push(
        `Participation min : ${titleOf(min[0])} (${minRate.toLocaleString("fr-FR")} %).`,
      );
    } else {
      observations.push(
        `Participation min ex æquo : ${min.map(titleOf).join(" · ")} (${minRate.toLocaleString("fr-FR")} %).`,
      );
    }
    observations.push(
      `Écart max−min : ${gapPct.toLocaleString("fr-FR")} points · taux moyen : ${avgRatePct.toLocaleString("fr-FR")} %.`,
    );
  }

  return {
    kind: allRatesEqual ? "equal" : "spread",
    avgRatePct,
    gapPct,
    max,
    min,
    allRatesEqual,
    observations,
    abandonmentClaimed: false,
  };
}

function computeOptionLeadGap(options, totalVotes) {
  const list = (Array.isArray(options) ? options : [])
    .map((o, i) => {
      const voteCount = Number(o?.voteCount || 0) || 0;
      const votePct =
        Number.isFinite(Number(o?.votePct)) && o?.votePct != null
          ? Number(o.votePct)
          : totalVotes > 0
            ? Math.round((voteCount / totalVotes) * 1000) / 10
            : 0;
      return {
        id: o?.id != null ? String(o.id) : `opt-${i}`,
        label: typeof o?.label === "string" ? o.label : `Option ${i + 1}`,
        order: Number.isFinite(Number(o?.order)) ? Number(o.order) : i,
        voteCount,
        votePct,
      };
    })
    .sort((a, b) => {
      const dv = b.voteCount - a.voteCount;
      if (dv !== 0) return dv;
      return a.order - b.order;
    });

  if (!list.length) {
    return { top: [], second: null, gapPct: 0, topPct: 0, tiedForFirst: false };
  }

  const topCount = list[0].voteCount;
  const top = list.filter((o) => o.voteCount === topCount);
  const tiedForFirst = top.length > 1;
  const second = list.find((o) => o.voteCount < topCount) || null;
  const topPct = top[0]?.votePct || 0;
  const secondPct = second ? second.votePct : 0;
  const gapPct = tiedForFirst ? 0 : Math.round((topPct - secondPct) * 10) / 10;
  return { top, second, gapPct, topPct, tiedForFirst };
}

function buildGrandTrends(questions = [], opts = {}) {
  const minVotes = Number.isFinite(Number(opts.minVotes))
    ? Math.max(1, Number(opts.minVotes))
    : LOT2A_MIN_VOTES_TREND;

  const scored = [];
  /** @type {string[]} */
  const skippedNotes = [];

  for (let i = 0; i < (Array.isArray(questions) ? questions : []).length; i += 1) {
    const q = questions[i];
    const type = normalizeAnalyticsQuestionType(q?.type);
    if (!LOT2A_CONSENSUS_COMPATIBLE_TYPES.has(type)) {
      if (type === "quiz") {
        skippedNotes.push(
          `Question #${Number(q?.order ?? i) + 1} (quiz) exclue des tendances : un quiz n’est pas une opinion.`,
        );
      } else if (type === "lead" || type === "contest") {
        skippedNotes.push(
          `Question #${Number(q?.order ?? i) + 1} (${type}) exclue des tendances (hors choix unique d’opinion).`,
        );
      } else if (type === "multiple") {
        skippedNotes.push(
          `Question #${Number(q?.order ?? i) + 1} (choix multiple) exclue des tendances.`,
        );
      }
      continue;
    }
    const voteCount = Number(q?.voteCount || 0) || 0;
    const options = Array.isArray(q?.options) ? q.options : [];
    if (voteCount < minVotes) {
      skippedNotes.push(
        `Question #${Number(q?.order ?? i) + 1} : moins de ${minVotes} votes — non classée (seuil technique, pas une garantie de représentativité).`,
      );
      continue;
    }
    if (options.length < 2) {
      skippedNotes.push(
        `Question #${Number(q?.order ?? i) + 1} : moins de 2 options — tendance non classée.`,
      );
      continue;
    }
    const gap = computeOptionLeadGap(options, voteCount);
    scored.push({
      id: q?.id != null ? String(q.id) : `q-${i}`,
      label: typeof q?.label === "string" ? q.label : "",
      order: Number.isFinite(Number(q?.order)) ? Number(q.order) : i,
      type,
      voteCount,
      percentBase: "votes",
      ...gap,
    });
  }

  /** @type {string[]} */
  const reliabilityNotes = [];
  let reliable = true;
  if (!scored.length) {
    reliable = false;
    reliabilityNotes.push(
      "Aucune question en choix unique éligible pour les grandes tendances (quiz, formulaires, concours et multi exclus).",
    );
    return {
      reliable,
      reliabilityNotes: reliabilityNotes.slice(0, 2),
      methodologyTip:
        `Classement sur les choix uniques d’opinion (≥ ${minVotes} votes). Consensus = part de la réponse dominante ; résultat le plus partagé = plus faible écart entre 1re et 2e option.`,
      strongestConsensus: [],
      mostShared: [],
      scored: [],
      observations: [
        "Aucune tendance à afficher sur le périmètre actuel.",
      ],
      minVotes,
      minVotesIsRepresentativenessGuarantee: false,
      eligibleTypes: ["single"],
      percentBase: "votes",
    };
  }

  if (scored.length < 2) {
    reliabilityNotes.push(
      "Une seule question classable : comparaison de tendances limitée.",
    );
  }

  const maxTopPct = Math.max(...scored.map((s) => s.topPct));
  const minGap = Math.min(...scored.map((s) => s.gapPct));
  const strongestConsensus = scored
    .filter((s) => Math.abs(s.topPct - maxTopPct) < 0.05)
    .sort((a, b) => a.order - b.order);
  const mostShared = scored
    .filter((s) => Math.abs(s.gapPct - minGap) < 0.05)
    .sort((a, b) => a.order - b.order);

  const titleOf = (q) => {
    const n = q.order + 1;
    const label = (q.label || "").trim();
    if (!label) return `Question #${n}`;
    return `#${n} « ${label} »`;
  };
  const topLabels = (q) =>
    (q.top || [])
      .map((o) => `« ${(o.label || "").trim() || "Option"} »`)
      .join(" / ");

  /** @type {string[]} */
  const observations = [];
  if (strongestConsensus.length === 1) {
    const c = strongestConsensus[0];
    if (c.tiedForFirst) {
      observations.push(
        `Consensus le plus marqué : ${titleOf(c)} — égalité en tête ${topLabels(c)} (${c.topPct.toLocaleString("fr-FR")} % chacun).`,
      );
    } else {
      observations.push(
        `Consensus le plus marqué : ${titleOf(c)} — ${topLabels(c)} à ${c.topPct.toLocaleString("fr-FR")} %.`,
      );
    }
  } else {
    observations.push(
      `Consensus le plus marqué ex æquo : ${strongestConsensus.map(titleOf).join(" · ")} (${maxTopPct.toLocaleString("fr-FR")} %).`,
    );
  }

  if (mostShared.length === 1) {
    const s = mostShared[0];
    if (s.tiedForFirst || s.gapPct === 0) {
      observations.push(
        `Résultat le plus partagé : ${titleOf(s)} — égalité ou écart nul entre options de tête (${topLabels(s)}).`,
      );
    } else {
      observations.push(
        `Résultat le plus partagé : ${titleOf(s)} — écart 1re−2e : ${s.gapPct.toLocaleString("fr-FR")} pts.`,
      );
    }
  } else {
    observations.push(
      `Résultat le plus partagé ex æquo : ${mostShared.map(titleOf).join(" · ")} (écart ${minGap.toLocaleString("fr-FR")} pts).`,
    );
  }

  const allTopEqual = scored.every((s) => Math.abs(s.topPct - maxTopPct) < 0.05);
  const allGapEqual = scored.every((s) => Math.abs(s.gapPct - minGap) < 0.05);
  if (scored.length > 1 && allTopEqual && allGapEqual) {
    observations.length = 0;
    observations.push(
      `Les ${scored.length.toLocaleString("fr-FR")} questions classables présentent le même profil de résultat (${maxTopPct.toLocaleString("fr-FR")} % en tête, écart ${minGap.toLocaleString("fr-FR")} pts).`,
    );
  }

  return {
    reliable,
    reliabilityNotes: reliabilityNotes.slice(0, 2),
    methodologyTip:
      `Classement sur les choix uniques d’opinion (≥ ${minVotes} votes). Consensus = part de la réponse dominante ; résultat le plus partagé = plus faible écart entre 1re et 2e option. Le seuil de votes est technique et ne garantit pas la représentativité.`,
    strongestConsensus,
    mostShared,
    scored: scored.sort((a, b) => b.topPct - a.topPct || a.order - b.order),
    observations,
    minVotes,
    minVotesIsRepresentativenessGuarantee: false,
    eligibleTypes: ["single"],
    percentBase: "votes",
  };
}

function buildQuizResults(questions = []) {
  const list = (Array.isArray(questions) ? questions : []).filter(
    (q) => normalizeAnalyticsQuestionType(q?.type) === "quiz",
  );

  if (!list.length) {
    return {
      present: false,
      questions: [],
      globalSuccessRatePct: null,
      totalCorrect: 0,
      totalEvaluable: 0,
      best: [],
      worst: [],
      observations: [],
      limitations: [],
    };
  }

  /** @type {string[]} */
  const limitations = [];
  /** @type {Array<any>} */
  const rows = [];

  for (let i = 0; i < list.length; i += 1) {
    const q = list[i];
    const order = Number.isFinite(Number(q?.order)) ? Number(q.order) : i;
    const label = typeof q?.label === "string" ? q.label : "";
    const options = Array.isArray(q?.options) ? q.options : [];
    const correctOpts = options.filter((o) => Boolean(o?.isCorrect));
    const respondents =
      Number(q?.participants ?? q?.participantsQuestion ?? 0) || 0;
    const evaluable = respondents;
    const correctCount = correctOpts.reduce(
      (a, o) => a + (Number(o?.voteCount || 0) || 0),
      0,
    );

    const correctionAvailable = correctOpts.length > 0;
    if (!correctionAvailable) {
      limitations.push(
        `#${order + 1} : correction indisponible (aucune bonne réponse définie).`,
      );
    }
    if (evaluable <= 0) {
      limitations.push(`#${order + 1} : aucune réponse évaluable.`);
    }

    const successRatePct =
      correctionAvailable && evaluable > 0
        ? Math.round((correctCount / evaluable) * 1000) / 10
        : null;

    rows.push({
      id: q?.id != null ? String(q.id) : `quiz-${i}`,
      label,
      order,
      respondents: evaluable,
      correctCount: correctionAvailable ? correctCount : null,
      successRatePct,
      correctionAvailable,
      noAnswers: evaluable <= 0,
    });
  }

  const evaluableRows = rows.filter(
    (r) => r.correctionAvailable && !r.noAnswers && r.successRatePct != null,
  );
  const totalCorrect = evaluableRows.reduce((a, r) => a + (r.correctCount || 0), 0);
  const totalEvaluable = evaluableRows.reduce((a, r) => a + r.respondents, 0);
  const globalSuccessRatePct =
    totalEvaluable > 0
      ? Math.round((totalCorrect / totalEvaluable) * 1000) / 10
      : null;

  /** @type {string[]} */
  const observations = [];
  /** @type {Array<any>} */
  let best = [];
  /** @type {Array<any>} */
  let worst = [];

  if (evaluableRows.length === 0) {
    observations.push(
      "Aucun quiz évaluable sur le périmètre (sans réponse ou correction indisponible).",
    );
  } else {
    observations.push(
      `Taux global de bonnes réponses : ${Number(globalSuccessRatePct).toLocaleString("fr-FR")} % (${totalCorrect.toLocaleString("fr-FR")} / ${totalEvaluable.toLocaleString("fr-FR")} réponses évaluables).`,
    );
    const maxRate = Math.max(...evaluableRows.map((r) => r.successRatePct));
    const minRate = Math.min(...evaluableRows.map((r) => r.successRatePct));
    best = evaluableRows
      .filter((r) => Math.abs(r.successRatePct - maxRate) < 0.05)
      .sort((a, b) => a.order - b.order);
    worst = evaluableRows
      .filter((r) => Math.abs(r.successRatePct - minRate) < 0.05)
      .sort((a, b) => a.order - b.order);

    const titleOf = (r) => {
      const n = r.order + 1;
      const lab = (r.label || "").trim();
      if (!lab) return `Question #${n}`;
      const clipped = lab.length > 56 ? `${lab.slice(0, 53)}…` : lab;
      return `#${n} « ${clipped} »`;
    };

    if (evaluableRows.length === 1) {
      observations.push(
        `${titleOf(evaluableRows[0])} : ${evaluableRows[0].successRatePct.toLocaleString("fr-FR")} % de réussite.`,
      );
    } else if (Math.abs(maxRate - minRate) < 0.05) {
      observations.push(
        `Les ${evaluableRows.length.toLocaleString("fr-FR")} quiz évaluables ont le même taux de réussite (${maxRate.toLocaleString("fr-FR")} %).`,
      );
    } else {
      if (best.length === 1) {
        observations.push(
          `Mieux réussie : ${titleOf(best[0])} (${maxRate.toLocaleString("fr-FR")} %).`,
        );
      } else {
        observations.push(
          `Mieux réussies ex æquo : ${best.map(titleOf).join(" · ")} (${maxRate.toLocaleString("fr-FR")} %).`,
        );
      }
      if (worst.length === 1) {
        observations.push(
          `Moins réussie : ${titleOf(worst[0])} (${minRate.toLocaleString("fr-FR")} %).`,
        );
      } else {
        observations.push(
          `Moins réussies ex æquo : ${worst.map(titleOf).join(" · ")} (${minRate.toLocaleString("fr-FR")} %).`,
        );
      }
    }
  }

  limitations.push(
    "Les absences (non-réponses) ne sont pas comptées comme incorrectes — dénominateur = réponses évaluables uniquement.",
  );

  return {
    present: true,
    questions: rows.sort((a, b) => a.order - b.order),
    globalSuccessRatePct,
    totalCorrect,
    totalEvaluable,
    best,
    worst,
    observations,
    limitations,
  };
}

/**
 * Histogramme : nb de questions distinctes répondues par participant (multi = 1 Q).
 * Agrégé SQL — ne renvoie pas les voterSessionId au FE.
 * @param {{ $queryRaw: Function }} db
 * @param {string[]} pollIds
 * @param {{ from?: Date | null; to?: Date | null }} [range]
 * @returns {Promise<Array<{ answered: number; participants: number }>>}
 */
async function fetchAnsweredQuestionsHistogram(db, pollIds, range = {}) {
  const { Prisma } = require("@prisma/client");
  const ids = [
    ...new Set(
      (Array.isArray(pollIds) ? pollIds : [])
        .map((x) => String(x || "").trim())
        .filter(Boolean),
    ),
  ];
  if (!ids.length) return [];

  const from =
    range.from instanceof Date && !Number.isNaN(range.from.getTime())
      ? range.from
      : null;
  const to =
    range.to instanceof Date && !Number.isNaN(range.to.getTime())
      ? range.to
      : null;

  const rows = await db.$queryRaw`
    SELECT per."answered"::int AS "answered",
           COUNT(*)::int AS "participants"
    FROM (
      SELECT x."sid" AS "sid",
             COUNT(DISTINCT x."pollId")::int AS "answered"
      FROM (
        SELECT v."voterSessionId" AS "sid", v."pollId" AS "pollId"
        FROM "Vote" v
        WHERE v."pollId" IN (${Prisma.join(ids)})
          AND (${from}::timestamptz IS NULL OR v."createdAt" >= ${from})
          AND (${to}::timestamptz IS NULL OR v."createdAt" <= ${to})
        UNION
        SELECT r."voterSessionId" AS "sid", r."pollId" AS "pollId"
        FROM "PollRanking" r
        WHERE r."pollId" IN (${Prisma.join(ids)})
          AND (${from}::timestamptz IS NULL OR r."createdAt" >= ${from})
          AND (${to}::timestamptz IS NULL OR r."createdAt" <= ${to})
      ) x
      GROUP BY x."sid"
    ) per
    GROUP BY per."answered"
    ORDER BY per."answered" ASC
  `;

  if (!Array.isArray(rows)) return [];
  return rows
    .map((r) => ({
      answered: Number(r?.answered) || 0,
      participants: Number(r?.participants) || 0,
    }))
    .filter((r) => r.answered > 0 && r.participants > 0);
}

/**
 * Totaux votes par option pour un ensemble de polls (1 requête).
 * @param {{ $queryRaw: Function }} db
 * @param {string[]} pollIds
 * @param {{ from?: Date | null; to?: Date | null }} [range]
 * @returns {Promise<Map<string, Map<string, number>>>} pollId → optionId → count
 */
async function fetchOptionVoteCountsByPoll(db, pollIds, range = {}) {
  const { Prisma } = require("@prisma/client");
  /** @type {Map<string, Map<string, number>>} */
  const out = new Map();
  const ids = [
    ...new Set(
      (Array.isArray(pollIds) ? pollIds : [])
        .map((x) => String(x || "").trim())
        .filter(Boolean),
    ),
  ];
  for (const id of ids) out.set(id, new Map());
  if (!ids.length) return out;

  const from =
    range.from instanceof Date && !Number.isNaN(range.from.getTime())
      ? range.from
      : null;
  const to =
    range.to instanceof Date && !Number.isNaN(range.to.getTime())
      ? range.to
      : null;

  const rows = await db.$queryRaw`
    SELECT v."pollId" AS "pollId",
           v."optionId" AS "optionId",
           COUNT(*)::int AS "count"
    FROM "Vote" v
    WHERE v."pollId" IN (${Prisma.join(ids)})
      AND (${from}::timestamptz IS NULL OR v."createdAt" >= ${from})
      AND (${to}::timestamptz IS NULL OR v."createdAt" <= ${to})
    GROUP BY v."pollId", v."optionId"
  `;

  const rankingRows = await db.$queryRaw`
    SELECT r."pollId" AS "pollId",
           r."optionId" AS "optionId",
           SUM(
             (SELECT COUNT(*)::int FROM "PollOption" o WHERE o."pollId" = r."pollId")
             - r."position" + 1
           )::int AS "count"
    FROM "PollRanking" r
    WHERE r."pollId" IN (${Prisma.join(ids)})
      AND (${from}::timestamptz IS NULL OR r."createdAt" >= ${from})
      AND (${to}::timestamptz IS NULL OR r."createdAt" <= ${to})
    GROUP BY r."pollId", r."optionId"
  `;

  if (Array.isArray(rows)) {
    for (const row of rows) {
      const pid = row?.pollId != null ? String(row.pollId) : "";
      const oid = row?.optionId != null ? String(row.optionId) : "";
      if (!pid || !oid || !out.has(pid)) continue;
      out.get(pid).set(oid, Number(row.count) || 0);
    }
  }
  if (Array.isArray(rankingRows)) {
    for (const row of rankingRows) {
      const pid = row?.pollId != null ? String(row.pollId) : "";
      const oid = row?.optionId != null ? String(row.optionId) : "";
      if (!pid || !oid || !out.has(pid)) continue;
      out.get(pid).set(oid, Number(row.count) || 0);
    }
  }
  return out;
}

function buildMultipleChoiceDetails(questions = []) {
  const list = (Array.isArray(questions) ? questions : []).filter(
    (q) => normalizeAnalyticsQuestionType(q?.type) === "multiple",
  );
  if (!list.length) {
    return { present: false, questions: [] };
  }

  const rows = list.map((q, i) => {
    const order = Number.isFinite(Number(q?.order)) ? Number(q.order) : i;
    const participants =
      Number(q?.participants ?? q?.participantsQuestion ?? 0) || 0;
    const selections = Number(q?.voteCount || 0) || 0;
    const avgOptionsPerRespondent =
      participants > 0 ? Math.round((selections / participants) * 100) / 100 : 0;
    const options = (Array.isArray(q?.options) ? q.options : [])
      .map((o, oi) => {
        const voteCount = Number(o?.voteCount || 0) || 0;
        const respondentPct =
          participants > 0
            ? Math.round((voteCount / participants) * 1000) / 10
            : 0;
        return {
          id: o?.id != null ? String(o.id) : `opt-${oi}`,
          label: typeof o?.label === "string" ? o.label : `Option ${oi + 1}`,
          order: Number.isFinite(Number(o?.order)) ? Number(o.order) : oi,
          voteCount,
          respondentPct,
        };
      })
      .sort((a, b) => {
        const dv = b.voteCount - a.voteCount;
        if (dv !== 0) return dv;
        return a.order - b.order;
      });

    return {
      id: q?.id != null ? String(q.id) : `multi-${i}`,
      label: typeof q?.label === "string" ? q.label : "",
      order,
      participants,
      selections,
      avgOptionsPerRespondent,
      options,
      percentMayExceed100: true,
    };
  });

  return {
    present: true,
    questions: rows.sort((a, b) => a.order - b.order),
  };
}

function buildAnalysisSynthesis(input = {}) {
  if (input.emptySelection) {
    return {
      kpis: {
        participantsUnique: 0,
        questionsCount: 0,
        totalVotes: 0,
        avgResponseRatePct: 0,
      },
      observations: [],
      highlights: [],
    };
  }
  const questions = Array.isArray(input.questions) ? input.questions : [];
  const participantsUnique = Math.max(
    0,
    Math.floor(Number(input.participantsUnique) || 0),
  );
  const totalVotes = questions.reduce(
    (a, q) => a + (Number(q?.voteCount || 0) || 0),
    0,
  );
  const extremes = input.participationExtremes || {};
  const avgResponseRatePct = Number.isFinite(Number(extremes.avgRatePct))
    ? Number(extremes.avgRatePct)
    : questions.length
      ? Math.round(
          (questions.reduce(
            (a, q) => a + (Number(q?.responseRatePct || 0) || 0),
            0,
          ) /
            questions.length) *
            10,
        ) / 10
      : 0;

  const engagement = input.engagement || {};
  const proposedCount = Math.max(
    0,
    Math.floor(Number(engagement.proposedCount || questions.length) || 0),
  );
  const completePct = Number(engagement.completeParticipationRatePct || 0) || 0;

  /** @type {Array<{ id: string; icon: string; text: string }>} */
  const highlights = [];

  if (participantsUnique > 0 && proposedCount > 0 && completePct >= 99.95) {
    highlights.push({
      id: "complete",
      icon: "check",
      text: `Les ${participantsUnique.toLocaleString("fr-FR")} participants ont répondu aux ${proposedCount.toLocaleString("fr-FR")} question${proposedCount > 1 ? "s" : ""}.`,
    });
  } else if (participantsUnique > 0 && completePct > 0 && completePct < 99.95) {
    highlights.push({
      id: "complete-partial",
      icon: "users",
      text: `Participation complète : ${completePct.toLocaleString("fr-FR")} % des participants ont répondu à toutes les questions proposées.`,
    });
  }

  if (questions.length > 1 && extremes.allRatesEqual) {
    const rate = Number(
      extremes.max?.[0]?.responseRatePct ?? avgResponseRatePct,
    );
    highlights.push({
      id: "homogeneous",
      icon: "equal",
      text: `Toutes les questions affichent un taux de participation de ${Number(rate || 0).toLocaleString("fr-FR")} %.`,
    });
  } else if (questions.length > 1 && Number(extremes.gapPct || 0) >= 10) {
    highlights.push({
      id: "spread",
      icon: "gap",
      text: `Écart de participation de ${Number(extremes.gapPct).toLocaleString("fr-FR")} points entre les questions les plus et les moins suivies.`,
    });
  }

  const multiQs = Array.isArray(input.multipleResults?.questions)
    ? input.multipleResults.questions
    : [];
  if (input.multipleResults?.present && multiQs.length) {
    const selections = multiQs.reduce(
      (a, q) => a + (Number(q?.selections || 0) || 0),
      0,
    );
    if (selections > 0) {
      highlights.push({
        id: "multi",
        icon: "multi",
        text: `${selections.toLocaleString("fr-FR")} sélection${selections > 1 ? "s" : ""} enregistrée${selections > 1 ? "s" : ""} sur ${multiQs.length === 1 ? "la question" : `les ${multiQs.length.toLocaleString("fr-FR")} questions`} à choix multiples.`,
      });
    }
  }

  const quiz = input.quizResults || {};
  if (
    quiz.present &&
    Number(quiz.totalEvaluable || 0) > 0 &&
    quiz.globalSuccessRatePct != null
  ) {
    const correct = Number(quiz.totalCorrect || 0) || 0;
    const evaluable = Number(quiz.totalEvaluable || 0) || 0;
    const pct = Number(quiz.globalSuccessRatePct || 0) || 0;
    highlights.push({
      id: "quiz",
      icon: "quiz",
      text: `${correct.toLocaleString("fr-FR")} bonne${correct > 1 ? "s" : ""} réponse${correct > 1 ? "s" : ""} sur ${evaluable.toLocaleString("fr-FR")}, soit ${pct.toLocaleString("fr-FR")} % de réussite au quiz.`,
    });
  }

  if (!highlights.length && participantsUnique === 0 && totalVotes === 0) {
    highlights.push({
      id: "empty",
      icon: "empty",
      text: "Aucune participation sur le périmètre filtré.",
    });
  }

  return {
    kpis: {
      participantsUnique,
      questionsCount: questions.length,
      totalVotes,
      avgResponseRatePct,
    },
    observations: highlights.map((h) => h.text),
    highlights,
  };
}

/**
 * Construit le bloc lot2a pour une réponse analytics/v2.
 * @param {{
 *   polls: Array<any>;
 *   questionRows: Array<any>;
 *   participantsUnique: number;
 *   answeredHistogram: Array<{ answered: number; participants: number }>;
 *   optionCountsByPoll: Map<string, Map<string, number>>;
 *   emptySelection?: boolean;
 * }} args
 */
function buildLot2aAnalyticsPayload(args = {}) {
  const emptySelection = Boolean(args.emptySelection);
  if (emptySelection) {
    return {
      emptySelection: true,
      engagement: buildParticipantEngagement({
        proposedCount: 0,
        participantsUnique: 0,
        answeredHistogram: [],
      }),
      participationExtremes: buildParticipationExtremes([]),
      grandTrends: buildGrandTrends([]),
      quizResults: buildQuizResults([]),
      multipleResults: buildMultipleChoiceDetails([]),
      synthesis: buildAnalysisSynthesis({ emptySelection: true }),
      notes: [
        "Sélection vide : aucun indicateur recalculé sur ce périmètre. Elargissez les filtres.",
      ],
    };
  }

  const polls = Array.isArray(args.polls) ? args.polls : [];
  const questionRows = Array.isArray(args.questionRows) ? args.questionRows : [];
  const optionCountsByPoll =
    args.optionCountsByPoll instanceof Map ? args.optionCountsByPoll : new Map();

  const proposedPolls = polls.filter((p) => {
    const row = questionRows.find((q) => q.id === p.id);
    const voteCount = Number(row?.voteCount || 0) || 0;
    const aggParticipants = Number(row?.participants || 0) || 0;
    return isProposedQuestion({
      status: p.status,
      voteCount,
      participants: aggParticipants,
    });
  });
  const proposedCount = proposedPolls.length;

  const engagement = buildParticipantEngagement({
    proposedCount,
    participantsUnique: args.participantsUnique,
    answeredHistogram: args.answeredHistogram,
  });

  const participationExtremes = buildParticipationExtremes(questionRows);

  const questionsWithOptions = questionRows.map((q) => {
    const optMap = optionCountsByPoll.get(q.id) || new Map();
    const poll = polls.find((p) => p.id === q.id);
    const optionsRaw = Array.isArray(poll?.options) ? poll.options : [];
    const totalVotes = Number(q.voteCount || 0) || 0;
    const options = optionsRaw.map((o, i) => {
      const voteCount = optMap.get(String(o.id)) || 0;
      const votePct =
        totalVotes > 0 ? Math.round((voteCount / totalVotes) * 1000) / 10 : 0;
      return {
        id: o.id,
        label: o.label,
        order: typeof o.order === "number" ? o.order : i,
        voteCount,
        votePct,
        isCorrect: Boolean(o.isCorrect),
      };
    });
    return { ...q, options };
  });

  const grandTrends = buildGrandTrends(questionsWithOptions);
  const quizResults = buildQuizResults(questionsWithOptions);
  const multipleResults = buildMultipleChoiceDetails(questionsWithOptions);
  const synthesis = buildAnalysisSynthesis({
    participantsUnique:
      args.synthesisParticipantsUnique != null
        ? args.synthesisParticipantsUnique
        : args.participantsUnique,
    questions: questionRows,
    participationExtremes,
    engagement,
    multipleResults,
    quizResults,
  });

  return {
    emptySelection: false,
    engagement,
    participationExtremes,
    grandTrends,
    quizResults,
    multipleResults,
    synthesis,
    notes: [],
    meta: {
      proposedCount,
      proposedPollIds: proposedPolls.map((p) => p.id),
      minVotesTrend: LOT2A_MIN_VOTES_TREND,
      minParticipantsReliable: LOT2A_MIN_PARTICIPANTS_RELIABLE,
      maxParticipants: LOT2A_MAX_PARTICIPANTS,
      /** Preuve : calcul sur Vote.voterSessionId + COUNT DISTINCT pollId (multi = 1). */
      basedOnRealVotes: true,
      noPersonalData: true,
      trendEligibleTypes: ["single"],
    },
  };
}

module.exports = {
  LOT2A_MIN_VOTES_TREND,
  LOT2A_MIN_PARTICIPANTS_RELIABLE,
  LOT2A_MAX_PARTICIPANTS,
  isProposedQuestion,
  normalizeAnalyticsQuestionType,
  classifyEngagementCategory,
  buildParticipantEngagement,
  buildParticipationExtremes,
  computeOptionLeadGap,
  buildGrandTrends,
  buildQuizResults,
  buildMultipleChoiceDetails,
  buildAnalysisSynthesis,
  fetchAnsweredQuestionsHistogram,
  fetchOptionVoteCountsByPoll,
  buildLot2aAnalyticsPayload,
};
