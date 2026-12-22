/**
 * Lot 2A — calculs purs stats événementielles (réutilisable Lot 2B CSV/Excel + Lot 3 PDF).
 * Aucune dépendance React / Prisma. Agrégats déjà calculés en entrée.
 */

/** Seuil minimal de votes (question) pour classer une tendance. */
export const LOT2A_MIN_VOTES_TREND = 5;
/** Seuil minimal de participants pour juger l’engagement « fiable ». */
export const LOT2A_MIN_PARTICIPANTS_RELIABLE = 3;
/** Cap métier participants uniques (dénominateur). */
export const LOT2A_MAX_PARTICIPANTS = 1000;

/**
 * Types éligibles aux « Grandes tendances » (consensus / résultat le plus partagé).
 * Choix uniques d’opinion seulement — quiz ≠ opinion ; lead/contest/multi exclus.
 */
export const LOT2A_CONSENSUS_COMPATIBLE_TYPES = new Set(["single"]);

/**
 * Statuts considérés comme « question effectivement proposée » aux participants.
 * DRAFT / SCHEDULED exclus sauf s’il existe déjà des votes (preuve d’exposition).
 * @param {{ status?: string; voteCount?: number; participants?: number }} poll
 */
export function isProposedQuestion(poll) {
  const s = String(poll?.status || "").toUpperCase();
  if (s === "ACTIVE" || s === "CLOSED" || s === "ARCHIVED") return true;
  const votes = Number(poll?.voteCount || 0) || 0;
  const parts = Number(poll?.participants || poll?.participantsQuestion || 0) || 0;
  return votes > 0 || parts > 0;
}

/**
 * Normalise un type API analytics (« single », « MULTIPLE_CHOICE », …).
 * @param {unknown} raw
 * @param {{ leadEnabled?: boolean }} [extra]
 */
export function normalizeAnalyticsQuestionType(raw, extra = {}) {
  const t = String(raw || "").toUpperCase();
  if (t === "CONTEST" || t === "CONTEST_ENTRY") return "contest";
  if (t === "QUIZ") return "quiz";
  if (t === "LEAD" || Boolean(extra?.leadEnabled)) return "lead";
  if (t === "MULTIPLE" || t === "MULTIPLE_CHOICE") return "multiple";
  if (t === "SINGLE" || t === "SINGLE_CHOICE" || t === "YES_NO") return "single";
  if (t === "RATING") return "rating";
  if (t === "RANKING") return "ranking";
  const low = String(raw || "").toLowerCase();
  if (["single", "multiple", "quiz", "lead", "contest", "rating", "ranking"].includes(low)) return low;
  return low || "single";
}

/**
 * Types pertinents pour affichage segments (unique / multi / quiz / autres présents).
 * @param {string} type
 */
export function isRelevantAnalyticsType(type) {
  const t = normalizeAnalyticsQuestionType(type);
  return ["single", "multiple", "quiz", "lead", "contest", "rating", "ranking"].includes(t);
}

/**
 * Catégorie d’engagement exclusive pour un participant.
 * @param {number} answeredCount questions distinctes répondues (multi = 1)
 * @param {number} proposedCount questions effectivement proposées
 * @returns {"all"|"over_half"|"half_or_less"|null}
 */
export function classifyEngagementCategory(answeredCount, proposedCount) {
  const a = Math.max(0, Math.floor(Number(answeredCount) || 0));
  const q = Math.max(0, Math.floor(Number(proposedCount) || 0));
  if (q <= 0 || a <= 0) return null;
  if (a >= q) return "all";
  if (a > q / 2) return "over_half";
  return "half_or_less";
}

/**
 * Construit l’engagement participants à partir d’un histogramme
 * { answeredQuestions → participantCount } (IDs/réponses déjà agrégés côté API).
 *
 * @param {{
 *   proposedCount: number;
 *   participantsUnique: number;
 *   answeredHistogram?: Record<string|number, number> | Map<number, number> | Array<{ answered: number; participants: number }>;
 * }} input
 */
export function buildParticipantEngagement(input = {}) {
  const proposedCount = Math.max(0, Math.floor(Number(input.proposedCount) || 0));
  const participantsUnique = Math.max(
    0,
    Math.floor(Number(input.participantsUnique) || 0),
  );

  /** @type {Map<number, number>} */
  const hist = new Map();
  const raw = input.answeredHistogram;
  if (raw instanceof Map) {
    for (const [k, v] of raw.entries()) {
      const answered = Math.max(0, Math.floor(Number(k) || 0));
      const n = Math.max(0, Math.floor(Number(v) || 0));
      if (n > 0) hist.set(answered, (hist.get(answered) || 0) + n);
    }
  } else if (Array.isArray(raw)) {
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
  const pct = (n) =>
    denom > 0 ? Math.round((n / denom) * 1000) / 10 : 0;

  const avgAnswered =
    denom > 0 ? Math.round((answeredSum / denom) * 100) / 100 : 0;
  const completeRatePct = pct(all);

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
    reliabilityNotes.push("Aucun participant ayant répondu : engagement non calculable.");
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

  const categories = [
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
  ];

  return {
    proposedCount,
    participantsUnique: denom,
    avgQuestionsAnswered: avgAnswered,
    completeParticipationRatePct: completeRatePct,
    categories,
    reliable,
    reliabilityNotes,
    /** Pas d’« abandon » : aucune preuve temporelle d’abandon n’est produite ici. */
    abandonmentClaimed: false,
  };
}

/**
 * Max / min / écart / moyenne de participation (intitulés réels, ex æquo).
 * @param {Array<{ id?: string; label?: string; order?: number; responseRatePct?: number; participants?: number; voteCount?: number }>} questions
 */
export function buildParticipationExtremes(questions = []) {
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

/**
 * Score d’écart (points de %) entre 1re et 2e option — base votes (pas multi).
 * @param {Array<{ voteCount?: number; votePct?: number; label?: string; order?: number; id?: string }>} options
 * @param {number} totalVotes
 */
export function computeOptionLeadGap(options, totalVotes) {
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
    return {
      top: [],
      second: null,
      gapPct: 0,
      topPct: 0,
      tiedForFirst: false,
    };
  }

  const topCount = list[0].voteCount;
  const top = list.filter((o) => o.voteCount === topCount);
  const tiedForFirst = top.length > 1;
  const second = list.find((o) => o.voteCount < topCount) || null;
  const topPct = top[0]?.votePct || 0;
  const secondPct = second ? second.votePct : 0;
  const gapPct = tiedForFirst
    ? 0
    : Math.round((topPct - secondPct) * 10) / 10;

  return { top, second, gapPct, topPct, tiedForFirst };
}

/**
 * Grandes tendances — consensus le plus marqué + résultat le plus partagé.
 * Réservé aux choix uniques (`single`) — quiz / lead / contest / multiple exclus.
 *
 * @param {Array<{
 *   id?: string; label?: string; order?: number; type?: string;
 *   voteCount?: number; participants?: number;
 *   options?: Array<{ id?: string; label?: string; order?: number; voteCount?: number; votePct?: number }>;
 * }>} questions
 * @param {{ minVotes?: number }} [opts]
 */
export function buildGrandTrends(questions = [], opts = {}) {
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

  // Consensus = proportion de la réponse dominante (topPct), pas l’écart.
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

  // Tous les topPct égaux et tous les gaps égaux → une obs. synthétique.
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

/**
 * Résultats des quiz (périmètre filtré) — correction AVOTE via `option.isCorrect`.
 * Taux Q = réponses correctes / réponses évaluables (répondants).
 * Global = Σ correctes / Σ évaluables. Absences ≠ incorrectes.
 *
 * @param {Array<{
 *   id?: string; label?: string; order?: number; type?: string;
 *   voteCount?: number; participants?: number; participantsQuestion?: number;
 *   options?: Array<{ id?: string; label?: string; order?: number; voteCount?: number; isCorrect?: boolean }>;
 * }>} questions
 */
export function buildQuizResults(questions = []) {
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
    // Quiz AVOTE = choix unique : 1 réponse évaluable = 1 répondant.
    const evaluable = respondents;
    const correctCount = correctOpts.reduce(
      (a, o) => a + (Number(o?.voteCount || 0) || 0),
      0,
    );

    let correctionAvailable = correctOpts.length > 0;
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
 * Détail choix multiples — % = part des répondants ayant coché l’option (peut > 100 %).
 * @param {Array<{
 *   id?: string; label?: string; order?: number; type?: string;
 *   voteCount?: number; participants?: number; participantsQuestion?: number;
 *   options?: Array<{ id?: string; label?: string; order?: number; voteCount?: number }>;
 * }>} questions
 */
export function buildMultipleChoiceDetails(questions = []) {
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

/**
 * Synthèse Analyse — KPI périmètre + faits marquants dynamiques.
 * Participation complète = engagement (pas la moyenne des taux par Q).
 * @param {{
 *   participantsUnique?: number;
 *   questions?: Array<{ voteCount?: number; responseRatePct?: number }>;
 *   participationExtremes?: { observations?: string[]; avgRatePct?: number; gapPct?: number; allRatesEqual?: boolean; max?: any[]; min?: any[] };
 *   engagement?: { proposedCount?: number; completeParticipationRatePct?: number; participantsUnique?: number };
 *   multipleResults?: { present?: boolean; questions?: Array<{ selections?: number }> };
 *   quizResults?: { present?: boolean; totalCorrect?: number; totalEvaluable?: number; globalSuccessRatePct?: number | null };
 *   emptySelection?: boolean;
 * }} input
 */
export function buildAnalysisSynthesis(input = {}) {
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
  const avgResponseRatePct =
    Number.isFinite(Number(extremes.avgRatePct))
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

  // Participation complète — basée sur l’engagement, pas la moyenne des taux.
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

  // Homogène / écarts (taux par question).
  if (questions.length > 1 && extremes.allRatesEqual) {
    const rate = Number(
      extremes.max?.[0]?.responseRatePct ?? avgResponseRatePct,
    );
    highlights.push({
      id: "homogeneous",
      icon: "equal",
      text: `Toutes les questions affichent un taux de participation de ${Number(rate || 0).toLocaleString("fr-FR")} %.`,
    });
  } else if (
    questions.length > 1 &&
    Number(extremes.gapPct || 0) >= 10
  ) {
    highlights.push({
      id: "spread",
      icon: "gap",
      text: `Écart de participation de ${Number(extremes.gapPct).toLocaleString("fr-FR")} points entre les questions les plus et les moins suivies.`,
    });
  }

  // Choix multiples — sélections.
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

  // Quiz — réussite globale.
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
 * Jeu de test participation partielle (4 Q × 4 part.) — formules Lot 2A.
 * A:4 B:3 C:2 D:1 → moy 2,5 ; complet 25 % ; cat. 1/1/2 ; taux moy Q 62,5 %.
 */
export function expectedPartialParticipationFixture() {
  const proposedCount = 4;
  const answeredHistogram = [
    { answered: 4, participants: 1 },
    { answered: 3, participants: 1 },
    { answered: 2, participants: 1 },
    { answered: 1, participants: 1 },
  ];
  const engagement = buildParticipantEngagement({
    proposedCount,
    participantsUnique: 4,
    answeredHistogram,
  });
  // Taux par Q si A répond aux 4, B aux 3 premières, C aux 2, D à 1 →
  // Q1:4/4=100, Q2:3/4=75, Q3:2/4=50, Q4:1/4=25 → moyenne 62,5
  const questionRates = [100, 75, 50, 25];
  const avgQuestionRate =
    Math.round(
      (questionRates.reduce((a, r) => a + r, 0) / questionRates.length) * 10,
    ) / 10;
  return {
    engagement,
    avgQuestionRate,
    expected: {
      participantsUnique: 4,
      avgQuestionsAnswered: 2.5,
      completeParticipationRatePct: 25,
      all: 1,
      overHalf: 1,
      halfOrLess: 2,
      avgQuestionRate: 62.5,
    },
  };
}

/**
 * Sous-onglets Analyse disponibles selon le périmètre.
 * @param {{
 *   emptySelection?: boolean;
 *   hasFunnel?: boolean;
 *   grandTrends?: { scored?: unknown[]; strongestConsensus?: unknown[] };
 *   multipleResults?: { present?: boolean };
 *   quizResults?: { present?: boolean };
 * }} input
 */
export function listAnalysisSubTabs(input = {}) {
  if (input.emptySelection) {
    return [{ id: "synthesis", label: "Synthèse" }];
  }
  /** @type {Array<{ id: string; label: string }>} */
  const tabs = [
    { id: "synthesis", label: "Synthèse" },
    { id: "participation", label: "Participation" },
  ];
  const scored = Array.isArray(input.grandTrends?.scored)
    ? input.grandTrends.scored
    : Array.isArray(input.grandTrends?.strongestConsensus)
      ? input.grandTrends.strongestConsensus
      : [];
  if (scored.length > 0) tabs.push({ id: "trends", label: "Tendances" });
  if (input.multipleResults?.present) {
    tabs.push({ id: "multiple", label: "Choix multiples" });
  }
  if (input.quizResults?.present) tabs.push({ id: "quiz", label: "Quiz" });
  tabs.push({ id: "chronology", label: "Chronologie" });
  return tabs;
}

/**
 * Filtre les segments aux types pertinents (présents seulement).
 * @param {Array<{ type?: string; questions?: number }>} segments
 */
export function filterRelevantSegments(segments = []) {
  return (Array.isArray(segments) ? segments : []).filter((s) => {
    if (!isRelevantAnalyticsType(s?.type)) return false;
    return Number(s?.questions || 0) > 0;
  });
}

/**
 * Payload Lot 2A complet (UI + futurs CSV/Excel/PDF).
 * @param {{
 *   proposedCount: number;
 *   participantsUnique: number;
 *   answeredHistogram?: unknown;
 *   questions?: Array<any>;
 *   questionsWithOptions?: Array<any>;
 *   emptySelection?: boolean;
 * }} input
 */
export function buildLot2aAnalyticsPayload(input = {}) {
  const emptySelection = Boolean(input.emptySelection);
  const questions = Array.isArray(input.questions) ? input.questions : [];
  const questionsWithOptions = Array.isArray(input.questionsWithOptions)
    ? input.questionsWithOptions
    : questions;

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

  const engagement = buildParticipantEngagement({
    proposedCount: input.proposedCount,
    participantsUnique: input.participantsUnique,
    answeredHistogram: input.answeredHistogram,
  });
  const participationExtremes = buildParticipationExtremes(questions);
  const grandTrends = buildGrandTrends(questionsWithOptions);
  const quizResults = buildQuizResults(questionsWithOptions);
  const multipleResults = buildMultipleChoiceDetails(questionsWithOptions);
  const synthesis = buildAnalysisSynthesis({
    participantsUnique:
      input.synthesisParticipantsUnique != null
        ? input.synthesisParticipantsUnique
        : input.participantsUnique,
    questions,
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
  };
}
