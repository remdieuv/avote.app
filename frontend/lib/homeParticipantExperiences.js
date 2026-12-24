/**
 * HOME.9.1 — contenu du bloc « Ce que vivent vos participants ».
 * Exemples fictifs uniquement. Aucune participation réelle.
 */

export const HOME_PARTICIPANT_TABS = Object.freeze([
  {
    id: "vote",
    label: "Voter et décider",
    items: Object.freeze(["Choix unique", "Choix multiple", "Classement par préférence", "Échelle de notation"]),
  },
  {
    id: "express",
    label: "S’exprimer et contribuer",
    items: Object.freeze(["Texte libre", "Nuage de mots"]),
  },
  {
    id: "animate",
    label: "Animer et engager",
    items: Object.freeze(["Quiz", "Formulaire de contact", "Concours"]),
  },
  {
    id: "advanced",
    label: "Quiz avancé",
    items: Object.freeze(["Connaissances", "Défi chronométré", "Compétition"]),
  },
]);

export const HOME_PARTICIPANT_DEFAULT_TAB = "vote";

export const HOME_WORD_CLOUD_RESULTS = Object.freeze({
  terms: Object.freeze([
    { term: "convivialite", displayText: "Convivialité", count: 14, status: "APPROVED" },
    { term: "musique", displayText: "Musique", count: 11, status: "APPROVED" },
    { term: "gateau", displayText: "Gâteau", count: 9, status: "APPROVED" },
    { term: "amis", displayText: "Amis", count: 8, status: "APPROVED" },
    { term: "danse", displayText: "Danse", count: 6, status: "APPROVED" },
    { term: "rire", displayText: "Rire", count: 5, status: "APPROVED" },
    { term: "cadeaux", displayText: "Cadeaux", count: 4, status: "APPROVED" },
  ]),
});

export const HOME_RATING_RESULTS = Object.freeze({
  responseCount: 32,
  mean: 4.3,
  median: 4,
  distribution: Object.freeze([
    { value: 1, count: 1, percent: 3.1 },
    { value: 2, count: 2, percent: 6.3 },
    { value: 3, count: 4, percent: 12.5 },
    { value: 4, count: 11, percent: 34.4 },
    { value: 5, count: 14, percent: 43.8 },
  ]),
});

export const HOME_RANKING_RESULTS = Object.freeze({
  participantCount: 18,
  ranking: Object.freeze([
    { optionId: "atelier", rank: 1, tied: false, label: "Atelier cuisine", points: 48, averageRank: 1.4 },
    { optionId: "visite", rank: 2, tied: false, label: "Visite du quartier", points: 39, averageRank: 1.9 },
    { optionId: "quiz", rank: 3, tied: false, label: "Quiz d’équipe", points: 27, averageRank: 2.6 },
  ]),
});
