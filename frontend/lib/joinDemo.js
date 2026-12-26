/**
 * HOME.16 — démonstration interactive locale.
 * Aucune donnée réelle, aucun appel réseau.
 */

export const JOIN_DEMO_TITLE = "Essayez AVOTE comme votre public.";

export const JOIN_DEMO_FAMILIES = Object.freeze([
  {
    id: "vote",
    label: "Voter et décider",
    activities: Object.freeze([
      { id: "single", label: "Choix unique" },
      { id: "multiple", label: "Choix multiple" },
      { id: "ranking", label: "Classement par préférence" },
      { id: "rating", label: "Échelle de notation" },
    ]),
  },
  {
    id: "express",
    label: "S’exprimer et contribuer",
    activities: Object.freeze([
      { id: "open", label: "Texte libre" },
      { id: "cloud", label: "Nuage de mots" },
    ]),
  },
  {
    id: "animate",
    label: "Animer et engager",
    activities: Object.freeze([
      { id: "quiz", label: "Quiz" },
      { id: "lead", label: "Formulaire de contact" },
      { id: "contest", label: "Concours" },
    ]),
  },
  {
    id: "advanced",
    label: "Quiz avancé",
    activities: Object.freeze([
      { id: "knowledge", label: "Connaissances" },
      { id: "timed", label: "Défi chronométré" },
      { id: "competition", label: "Compétition" },
    ]),
  },
]);

export const JOIN_DEMO_DEFAULT_FAMILY = "vote";
export const JOIN_DEMO_DEFAULT_ACTIVITY = "single";

export const JOIN_DEMO_FICTIONAL_CONTACT = Object.freeze({
  firstName: "Camille Exemple",
  phone: "06 00 00 00 01",
  email: "camille.exemple@example.com",
});

export const JOIN_DEMO_ADVANCED_TIMER_SEC = 20;
export const JOIN_DEMO_ADVANCED_POINTS = 100;

export const JOIN_DEMO_ADVANCED_QUESTIONS = Object.freeze([
  {
    id: "q1",
    prompt: "Combien de parts prévoir pour un gâteau de 8 personnes, à raison de 2 parts chacun ?",
    options: Object.freeze(["8", "12", "16"]),
    correct: "16",
  },
  {
    id: "q2",
    prompt: "Quelle ville accueille le prochain séminaire de l’équipe ?",
    options: Object.freeze(["Lyon", "Nantes", "Lille"]),
    correct: "Nantes",
  },
  {
    id: "q3",
    prompt: "Combien d’équipes participent au quiz de la soirée ?",
    options: Object.freeze(["4", "6", "8"]),
    correct: "6",
  },
]);

/**
 * @param {string} activityId
 */
export function familyIdForActivity(activityId) {
  const family = JOIN_DEMO_FAMILIES.find((item) =>
    item.activities.some((activity) => activity.id === activityId),
  );
  return family?.id || JOIN_DEMO_DEFAULT_FAMILY;
}

/**
 * @param {Array<{ id: string, count: number }>} rows
 * @param {string | string[] | null} selected
 */
export function addChoiceVotes(rows, selected) {
  const picked = new Set(Array.isArray(selected) ? selected : selected ? [selected] : []);
  const next = rows.map((row) => ({
    ...row,
    count: row.count + (picked.has(row.id) ? 1 : 0),
  }));
  const total = next.reduce((sum, row) => sum + row.count, 0) || 1;
  return next.map((row) => ({
    ...row,
    percent: Math.round((row.count / total) * 1000) / 10,
  }));
}

/**
 * @param {number[]} values
 */
export function medianOf(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * @param {Record<string, number>} baseCounts
 * @param {number | null} visitorValue
 */
export function buildRatingResults(baseCounts, visitorValue) {
  const counts = { ...baseCounts };
  if (visitorValue != null && counts[visitorValue] != null) {
    counts[visitorValue] += 1;
  }
  const values = [];
  for (const [raw, count] of Object.entries(counts)) {
    const value = Number(raw);
    for (let i = 0; i < count; i += 1) values.push(value);
  }
  const responseCount = values.length;
  const mean = responseCount
    ? Math.round((values.reduce((sum, value) => sum + value, 0) / responseCount) * 10) / 10
    : 0;
  const distribution = Object.keys(counts)
    .map((raw) => {
      const value = Number(raw);
      const count = counts[raw];
      return {
        value,
        count,
        percent: responseCount ? Math.round((count / responseCount) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => a.value - b.value);
  return {
    responseCount,
    mean,
    median: medianOf(values),
    distribution,
  };
}

/**
 * Points de classement : 3 pour le premier, 2 pour le deuxième, 1 pour le troisième.
 * @param {string[]} order
 * @param {Record<string, number>} basePoints
 * @param {Record<string, string>} labels
 */
export function buildRankingResults(order, basePoints, labels) {
  const points = { ...basePoints };
  order.forEach((id, index) => {
    points[id] = (points[id] || 0) + (order.length - index);
  });
  const ranking = Object.keys(labels)
    .map((optionId) => ({
      optionId,
      label: labels[optionId],
      points: points[optionId] || 0,
    }))
    .sort((a, b) => b.points - a.points || a.label.localeCompare(b.label, "fr"));
  let rank = 0;
  let previous = null;
  const ranked = ranking.map((row, index) => {
    if (previous == null || row.points !== previous) rank = index + 1;
    previous = row.points;
    const tied = ranking.filter((item) => item.points === row.points).length > 1;
    return {
      ...row,
      rank,
      tied,
      averageRank: rank,
    };
  });
  return {
    participantCount: 18 + (order.length ? 1 : 0),
    ranking: ranked,
  };
}

/**
 * @param {Array<{ term: string, displayText: string, count: number, status: string }>} terms
 * @param {string} visitorTerm
 */
export function addWordCloudTerm(terms, visitorTerm) {
  const displayText = String(visitorTerm || "").trim();
  if (!displayText) return terms.map((term) => ({ ...term }));
  const key = displayText.toLocaleLowerCase("fr");
  const existing = terms.find((term) => term.term === key || term.displayText.toLocaleLowerCase("fr") === key);
  if (existing) {
    return terms.map((term) =>
      term === existing ? { ...term, count: term.count + 1 } : { ...term },
    );
  }
  return [...terms.map((term) => ({ ...term })), { term: key, displayText, count: 1, status: "APPROVED" }];
}

/**
 * @param {{
 *   playMode: string;
 *   correct: boolean;
 *   elapsedMs: number;
 *   durationSec: number;
 * }} input
 */
export function scoreAdvancedDemoAnswer(input) {
  const basePoints = JOIN_DEMO_ADVANCED_POINTS;
  if (!input.correct) return { correct: false, points: 0, bonus: 0, basePoints };
  const mode = String(input.playMode || "").toUpperCase();
  let bonus = 0;
  if (mode === "COMPETITION" && input.durationSec > 0) {
    const totalMs = input.durationSec * 1000;
    const remainingMs = Math.max(0, totalMs - Math.max(0, input.elapsedMs || 0));
    bonus = Math.round(basePoints * 0.5 * (remainingMs / totalMs));
    const cap = Math.round(basePoints * 0.5);
    if (bonus > cap) bonus = cap;
  }
  return { correct: true, points: basePoints + bonus, bonus, basePoints };
}

export function advancedModeConfig(activityId) {
  if (activityId === "timed") {
    return { playMode: "TIMED", label: "Défi chronométré", timer: true, speedBonus: false };
  }
  if (activityId === "competition") {
    return { playMode: "COMPETITION", label: "Compétition", timer: true, speedBonus: true };
  }
  return { playMode: "KNOWLEDGE", label: "Connaissances", timer: false, speedBonus: false };
}
