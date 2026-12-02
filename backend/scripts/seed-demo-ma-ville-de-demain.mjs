/**
 * Fixture démo — « Ma ville de demain — Démonstration AVOTE »
 *
 * Slug stable : ma-ville-de-demain-demo
 * Dry-run par défaut. Écriture uniquement avec --apply.
 *
 * Exemples :
 *   node backend/scripts/seed-demo-ma-ville-de-demain.mjs
 *   node backend/scripts/seed-demo-ma-ville-de-demain.mjs --apply --owner-email=vous@example.com
 *   node backend/scripts/seed-demo-ma-ville-de-demain.mjs --apply --reset --owner-email=vous@example.com
 *
 * Variables : DATABASE_URL et/ou DIRECT_URL (jamais loguées).
 * Ne touche aucun autre événement. Aucun e-mail / Stripe.
 */
import { createRequire } from "node:module";
import { createHash } from "node:crypto";

const require = createRequire(import.meta.url);
const { PrismaClient } = require("@prisma/client");

const SLUG = "ma-ville-de-demain-demo";
const TITLE = "Ma ville de demain — Démonstration AVOTE";
const FICTIVE_TAG = "[FICTIF — démo AVOTE]";
const PARTICIPANT_COUNT = 250;
const EVENT_PLAN_TYPE = "P250";

const ARGS = new Set(process.argv.slice(2));
const APPLY = ARGS.has("--apply");
const RESET = ARGS.has("--reset");
const HELP = ARGS.has("--help") || ARGS.has("-h");

function argValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return null;
  const v = process.argv[idx + 1];
  if (!v || v.startsWith("--")) return null;
  return v.trim();
}

const OWNER_EMAIL =
  argValue("--owner-email") ||
  (typeof process.env.DEMO_OWNER_EMAIL === "string"
    ? process.env.DEMO_OWNER_EMAIL.trim()
    : "");

/** @param {string} seed */
function stableId(seed) {
  const h = createHash("sha256").update(`avote-demo-ville:${seed}`).digest("hex");
  // cuid-like stable token (pas un vrai cuid, mais unique et déterministe).
  return `c${h.slice(0, 24)}`;
}

function sessionId(i) {
  return `demo-ville-${String(i).padStart(3, "0")}`;
}

/**
 * Distribution déterministe 0..1
 * @param {number} i
 * @param {number} salt
 */
function unit(i, salt = 0) {
  const h = createHash("sha256")
    .update(`u:${i}:${salt}`)
    .digest();
  return h[0] / 255;
}

/**
 * @param {number} i
 * @param {number} n
 * @param {number} salt
 */
function pickIndex(i, n, salt = 0) {
  if (n <= 1) return 0;
  return Math.min(n - 1, Math.floor(unit(i, salt) * n));
}

/** Définition des 10 questions (types opérationnels uniquement). */
function buildPollSpecs() {
  return [
    {
      key: "q01-priorite",
      type: "SINGLE_CHOICE",
      leadEnabled: false,
      question: `${FICTIVE_TAG} Quelle priorité pour votre quartier ?`,
      options: [
        "Mobilités douces",
        "Espaces verts",
        "Commerce de proximité",
        "Sécurité et éclairage",
      ],
    },
    {
      key: "q02-amenagements",
      type: "MULTIPLE_CHOICE",
      leadEnabled: false,
      question: `${FICTIVE_TAG} Quels aménagements souhaitez-vous (plusieurs choix) ?`,
      options: [
        "Pistes cyclables",
        "Bancs et ombrage",
        "Place piétonne",
        "Aire de jeux",
        "Composteurs partagés",
      ],
    },
    {
      key: "q03-budget",
      type: "YES_NO",
      leadEnabled: false,
      question: `${FICTIVE_TAG} Accepteriez-vous un budget participatif annuel dédié ?`,
      options: ["Oui", "Non"],
    },
    {
      key: "q04-satisfaction",
      type: "RATING",
      leadEnabled: false,
      question: `${FICTIVE_TAG} Satisfaction à l’égard des espaces publics actuels`,
      options: ["1", "2", "3", "4", "5"],
    },
    {
      key: "q05-quiz",
      type: "QUIZ",
      leadEnabled: false,
      question: `${FICTIVE_TAG} Quiz — Part des trajets domicile-travail à vélo en France (ordre de grandeur) ?`,
      options: [
        { label: "Environ 2 à 5 %", correct: true },
        { label: "Environ 25 %", correct: false },
        { label: "Environ 50 %", correct: false },
        { label: "Environ 75 %", correct: false },
      ],
      quizRevealed: true,
    },
    {
      key: "q06-concours",
      type: "CONTEST_ENTRY",
      leadEnabled: false,
      contestPrize: "Lot symbolique fictif — atelier urbanisme (démo)",
      contestWinnerCount: 1,
      question: `${FICTIVE_TAG} Concours — Votez pour le projet-phare de la place centrale`,
      options: [
        "Jardin partagé",
        "Scène ouverte",
        "Marché couvert léger",
        "Parcours sportif",
      ],
    },
    {
      key: "q07-lead",
      type: "SINGLE_CHOICE",
      leadEnabled: true,
      question: `${FICTIVE_TAG} Lead — Souhaitez-vous être tenu informé des suites (données fictives) ?`,
      options: ["Oui, tenez-moi informé", "Non merci"],
    },
    {
      key: "q08-frequence",
      type: "SINGLE_CHOICE",
      leadEnabled: false,
      question: `${FICTIVE_TAG} À quelle fréquence utilisez-vous le centre-ville ?`,
      options: [
        "Plusieurs fois par semaine",
        "Une fois par semaine",
        "Quelques fois par mois",
        "Rarement",
      ],
    },
    {
      key: "q09-modes",
      type: "MULTIPLE_CHOICE",
      leadEnabled: false,
      question: `${FICTIVE_TAG} Quels modes de déplacement utilisez-vous le plus souvent ?`,
      options: ["Marche", "Vélo", "Transports en commun", "Voiture", "Deux-roues motorisé"],
    },
    {
      key: "q10-concertation",
      type: "YES_NO",
      leadEnabled: false,
      question: `${FICTIVE_TAG} Souhaitez-vous une nouvelle concertation dans six mois ?`,
      options: ["Oui", "Non"],
    },
  ];
}

function buildNewsBodies() {
  return [
    {
      title: `${FICTIVE_TAG} Ouverture de la concertation`,
      body: [
        "Bienvenue dans cette démonstration AVOTE entièrement fictive.",
        "Pendant deux semaines, habitants et usagers du centre-ville ont pu voter, commenter les priorités et découvrir les premiers scénarios d’aménagement.",
        "Les chiffres présentés sur ce mini-site sont générés pour la démo : ils n’ont aucune valeur décisionnelle réelle.",
      ].join("\n\n"),
    },
    {
      title: `${FICTIVE_TAG} Atelier « places et ombres »`,
      body: [
        "Un atelier public (simulé) a réuni riverains, commerçants et associations pour cartographier les îlots de chaleur et les trajets du quotidien.",
        "Trois pistes ressortent : végétalisation, ralentissement du trafic de transit, et prolongement des horaires du marché.",
        "Rappel : tous les contenus de cet événement sont fictifs et destinés aux tests AVOTE.",
      ].join("\n\n"),
    },
    {
      title: `${FICTIVE_TAG} Clôture et restitution`,
      body: [
        "La consultation est désormais close. Les résultats agrégés restent visibles sur l’onglet Résultats.",
        "Deux articles de restitution synthétisent les enseignements et les prochaines étapes imaginaires du projet.",
        "Merci aux 250 participants fictifs de cette démonstration.",
      ].join("\n\n"),
    },
  ];
}

/**
 * @param {Array<{ id: string; key: string }>} polls
 */
function buildArticles(polls) {
  const byKey = Object.fromEntries(polls.map((p) => [p.key, p.id]));
  const qPriorite = byKey["q01-priorite"];
  const qAmenagements = byKey["q02-amenagements"];
  const qBudget = byKey["q03-budget"];
  const qSatisfaction = byKey["q04-satisfaction"];

  const article1Doc = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: `${FICTIVE_TAG} Cet article synthétise une concertation imaginaire sur l’avenir du centre-ville. Les blocs ci-dessous reprennent des questions réellement posées pendant la démo.`,
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Ce que disent les priorités" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Les habitants placent en tête les mobilités douces et la qualité des espaces publics. La question suivante a structuré le débat de la première semaine.",
          },
        ],
      },
      { type: "articleQuestion", attrs: { pollId: qPriorite } },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Des aménagements concrets" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Au-delà des intentions, la concertation a testé des paniers d’aménagements combinables. Les choix multiples illustrent des coalitions d’usages plutôt qu’une opposition frontale.",
          },
        ],
      },
      { type: "articleQuestion", attrs: { pollId: qAmenagements } },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "La suite de la restitution (graphiques détaillés) pourra être enrichie manuellement via les blocs résultats AVOTE V1.2 — volontairement absents de ce seed.",
          },
        ],
      },
    ],
  };

  const article2Doc = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: `${FICTIVE_TAG} Deuxième article de restitution : budget participatif, satisfaction perçue et calendrier de suivi. Contenu fictif pour démonstration.`,
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Un budget dédié ?" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "La question oui/non ci-dessous mesure l’adhésion de principe à un enveloppe annuelle fléchée. Elle ne constitue pas un engagement municipal.",
          },
        ],
      },
      { type: "articleQuestion", attrs: { pollId: qBudget } },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Satisfaction actuelle" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "La note moyenne sert de point de départ pour comparer une éventuelle vague de suivi dans six mois.",
          },
        ],
      },
      { type: "articleQuestion", attrs: { pollId: qSatisfaction } },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Prochaines étapes fictives : atelier de restitution publique, scénarios chiffrés, puis nouvelle consultation ciblée.",
          },
        ],
      },
    ],
  };

  function flattenText(doc) {
    /** @type {string[]} */
    const parts = [];
    /** @param {unknown} node */
    function walk(node) {
      if (!node || typeof node !== "object") return;
      const raw = /** @type {Record<string, unknown>} */ (node);
      if (typeof raw.text === "string") parts.push(raw.text);
      if (Array.isArray(raw.content)) {
        for (const c of raw.content) walk(c);
      }
    }
    walk(doc);
    return parts.join("\n").trim();
  }

  // Garde : aucun articleResult dans le seed (insertions manuelles V1.2).
  const assertNoResult = (doc) => {
    const json = JSON.stringify(doc);
    if (json.includes('"articleResult"')) {
      throw new Error("Seed interdit : articleResult détecté dans un bodyDoc.");
    }
  };
  assertNoResult(article1Doc);
  assertNoResult(article2Doc);

  return [
    {
      title: `${FICTIVE_TAG} Restitution 1 — Priorités et aménagements`,
      dek: "Synthèse fictive de la première vague de votes et des paniers d’aménagements.",
      bodyDoc: article1Doc,
      bodyText: flattenText(article1Doc),
      questionKeys: ["q01-priorite", "q02-amenagements"],
    },
    {
      title: `${FICTIVE_TAG} Restitution 2 — Budget et suivi`,
      dek: "Adhésion au budget participatif, satisfaction perçue et suite du calendrier (démo).",
      bodyDoc: article2Doc,
      bodyText: flattenText(article2Doc),
      questionKeys: ["q03-budget", "q04-satisfaction"],
    },
  ];
}

/**
 * Construit le plan mémoire (sans I/O).
 */
function buildPlan() {
  const eventId = stableId("event");
  const specs = buildPollSpecs();
  const polls = specs.map((spec, order) => {
    const pollId = stableId(`poll:${spec.key}`);
    const rawOpts = spec.options;
    const options = rawOpts.map((opt, oi) => {
      const label = typeof opt === "string" ? opt : opt.label;
      const isCorrect =
        typeof opt === "object" && opt && "correct" in opt
          ? Boolean(opt.correct)
          : false;
      return {
        id: stableId(`opt:${spec.key}:${oi}`),
        label: `${label}`,
        order: oi,
        isCorrect: spec.type === "QUIZ" ? isCorrect : false,
      };
    });
    return {
      id: pollId,
      key: spec.key,
      type: spec.type,
      leadEnabled: Boolean(spec.leadEnabled),
      question: spec.question,
      title: spec.question.slice(0, 120),
      order,
      status: "CLOSED",
      quizRevealed: Boolean(spec.quizRevealed),
      contestPrize: spec.contestPrize || null,
      contestWinnerCount: Number(spec.contestWinnerCount || 1),
      landingResultHidden: false,
      options,
    };
  });

  /** @type {Array<{ pollId: string; optionId: string; voterSessionId: string }>} */
  const votes = [];
  /** @type {Array<Record<string, unknown>>} */
  const leads = [];

  for (let i = 1; i <= PARTICIPANT_COUNT; i += 1) {
    const sid = sessionId(i);
    for (const poll of polls) {
      if (poll.type === "MULTIPLE_CHOICE") {
        const count = 1 + pickIndex(i, Math.min(3, poll.options.length), 11);
        const chosen = new Set();
        let guard = 0;
        while (chosen.size < count && guard < 20) {
          chosen.add(pickIndex(i, poll.options.length, 20 + guard + chosen.size));
          guard += 1;
        }
        for (const oi of chosen) {
          votes.push({
            pollId: poll.id,
            optionId: poll.options[oi].id,
            voterSessionId: sid,
          });
        }
      } else {
        // Biais léger : YES_NO / premier choix plus fréquent.
        let oi = pickIndex(i, poll.options.length, 3);
        if (poll.type === "YES_NO" && unit(i, 9) < 0.62) oi = 0;
        if (poll.type === "RATING") {
          // Cloche autour de 3–4
          const u = unit(i, 4);
          oi = u < 0.1 ? 0 : u < 0.25 ? 1 : u < 0.55 ? 2 : u < 0.85 ? 3 : 4;
        }
        if (poll.leadEnabled && unit(i, 7) < 0.55) oi = 0;
        votes.push({
          pollId: poll.id,
          optionId: poll.options[oi].id,
          voterSessionId: sid,
        });

        if (poll.leadEnabled && oi === 0 && unit(i, 8) < 0.7) {
          leads.push({
            id: stableId(`lead:${i}`),
            eventId,
            pollId: poll.id,
            voterSessionId: sid,
            firstName: `HabitantFictif${i}`,
            lastName: "DemoAVOTE",
            email: `fictif.demo.${i}@example.invalid`,
            phone: null,
            answers: {
              note: "Lead fictif généré pour démo AVOTE — ne pas contacter.",
            },
            schemaVersion: 1,
            consents: { demoFictive: true },
          });
        }
      }
    }
  }

  // Sélection Libre-service (#95) : toutes sauf Lead CRM pur.
  // CONTEST_ENTRY reste dans la playlist (concours démo) mais hors catalogue SS public.
  const selfServiceSelectedPollIds = polls
    .filter((p) => !(p.leadEnabled === true && p.type !== "CONTEST_ENTRY"))
    .filter((p) => p.type !== "CONTEST_ENTRY")
    .map((p) => p.id);

  const news = buildNewsBodies().map((n, idx) => ({
    id: stableId(`news:${idx}`),
    title: n.title,
    body: n.body,
    hidden: false,
  }));

  const articles = buildArticles(polls).map((a, idx) => ({
    id: stableId(`article:${idx}`),
    ...a,
    status: "PUBLISHED",
    publishedAt: new Date(Date.UTC(2026, 10, 15 + idx, 10, 0, 0)),
  }));

  const partners = [
    {
      id: stableId("partner:1"),
      name: `${FICTIVE_TAG} Maison de quartier (démo)`,
      linkUrl: "https://example.invalid/maison-quartier",
      sortOrder: 0,
    },
    {
      id: stableId("partner:2"),
      name: `${FICTIVE_TAG} Collectif vélo (démo)`,
      linkUrl: "https://example.invalid/collectif-velo",
      sortOrder: 1,
    },
  ];

  const event = {
    id: eventId,
    title: TITLE,
    slug: SLUG,
    status: "PUBLISHED",
    visibility: "PRIVATE",
    description: `${FICTIVE_TAG} Concertation fictive pour démontrer AVOTE (Libre-service, mini-site, articles, résultats).`,
    liveState: "FINISHED",
    voteState: "CLOSED",
    displayState: "WAITING",
    consultationMode: "SELF_SERVICE",
    selfServiceOpen: false,
    selfServiceSelectedPollIds,
    isLiveConsumed: true,
    isLocked: true,
    consumedAt: new Date(Date.UTC(2026, 10, 1, 9, 0, 0)),
    participantsLimit: PARTICIPANT_COUNT,
    participantsUsed: PARTICIPANT_COUNT,
    eventPlanType: EVENT_PLAN_TYPE,
    landingEnabled: true,
    landingTitle: `${FICTIVE_TAG} Ma ville de demain`,
    landingDescription:
      "Mini-site de démonstration AVOTE — toutes les données sont fictives.",
    landingEventDate: "Novembre 2026 (fictif)",
    landingVenue: "Centre-ville — Place de la République (fictif)",
    landingHours: "Consultation en ligne — Libre-service",
    landingIntroTitle: `${FICTIVE_TAG} Imaginer ensemble l’espace public`,
    landingIntroBody: [
      "Cette consultation fictive illustre le parcours complet AVOTE : questions, votes, restitution et mini-site.",
      "Aucun vote ni contact n’est réel. Utilisez cet événement pour tester les articles et les futurs blocs résultats.",
    ].join("\n\n"),
    landingThanksTitle: `${FICTIVE_TAG} Merci pour votre participation`,
    landingThanksBody:
      "La démonstration est close. Explorez les résultats et les articles de restitution (contenus fictifs).",
    landingKeepPhotosAfter: true,
    landingKeepResultsAfter: true,
    landingKeepMessagesAfter: true,
    miniSiteShowKeyStats: true,
    miniSiteTabResults: true,
    miniSiteTabJournal: true,
    miniSiteTabGallery: true,
    miniSiteTabAbout: true,
    aboutOrganizerName: `${FICTIVE_TAG} Équipe démo AVOTE`,
    aboutBio:
      "Organisateur fictif créé pour les tests et démonstrations produit. Ne pas utiliser comme référence terrain.",
    aboutWebsite: "https://example.invalid/avote-demo",
    aboutEmail: "demo-fictif@example.invalid",
    aboutPhone: null,
    aboutSocialLinks: [{ network: "web", url: "https://example.invalid/avote-demo" }],
    articleLimit: 10,
    activePollId: null,
    autoReveal: true,
    autoRevealDelaySec: 5,
  };

  return {
    event,
    polls,
    votes,
    leads,
    news,
    articles,
    partners,
    stats: {
      participants: PARTICIPANT_COUNT,
      polls: polls.length,
      votes: votes.length,
      leads: leads.length,
      news: news.length,
      articles: articles.length,
      articleQuestions: articles.reduce(
        (n, a) => n + (a.questionKeys?.length || 0),
        0,
      ),
      distinctSessions: PARTICIPANT_COUNT,
    },
  };
}

function printPlan(plan) {
  console.log("=== Seed démo Ma ville de demain ===");
  console.log(`Mode            : ${APPLY ? "APPLY (écriture)" : "DRY-RUN (aucune écriture)"}`);
  console.log(`Reset si existe : ${RESET ? "oui (--reset)" : "non"}`);
  console.log(`Slug            : ${SLUG}`);
  console.log(`Titre           : ${TITLE}`);
  console.log(`Owner e-mail    : ${OWNER_EMAIL || "(requis pour --apply)"}`);
  console.log("---");
  console.log(
    `État cible      : SELF_SERVICE · isLiveConsumed=true · FINISHED · isLocked=true · plan ${EVENT_PLAN_TYPE}`,
  );
  console.log(
    `Compteurs       : ${plan.stats.participants} participants, ${plan.stats.polls} questions, ${plan.stats.votes} votes, ${plan.stats.leads} leads fictifs`,
  );
  console.log(
    `Contenus        : ${plan.stats.news} actualités, ${plan.stats.articles} articles, ${plan.stats.articleQuestions} blocs articleQuestion (0 articleResult)`,
  );
  console.log("Questions :");
  for (const p of plan.polls) {
    console.log(
      `  - [${p.type}${p.leadEnabled ? "+LEAD" : ""}] ${p.question.slice(0, 72)}… (${p.options.length} options)`,
    );
  }
}

/**
 * Vérifications purement locales du plan.
 * @param {ReturnType<typeof buildPlan>} plan
 */
function assertPlanCoherent(plan) {
  if (plan.polls.length !== 10) {
    throw new Error(`Attendu 10 questions, reçu ${plan.polls.length}`);
  }
  if (plan.stats.participants !== PARTICIPANT_COUNT) {
    throw new Error("participants ≠ 250");
  }
  if (plan.event.liveState !== "FINISHED" || plan.event.isLocked !== true) {
    throw new Error("Clôture définitive manquante (FINISHED && isLocked)");
  }
  if (plan.event.isLiveConsumed !== true) {
    throw new Error("isLiveConsumed doit être true (événement réel)");
  }
  if (plan.event.consultationMode !== "SELF_SERVICE") {
    throw new Error("consultationMode doit être SELF_SERVICE");
  }
  if (plan.event.slug !== SLUG) {
    throw new Error("Slug incorrect");
  }
  const sessions = new Set(plan.votes.map((v) => v.voterSessionId));
  if (sessions.size !== PARTICIPANT_COUNT) {
    throw new Error(
      `Sessions distinctes ${sessions.size} ≠ ${PARTICIPANT_COUNT}`,
    );
  }
  if (plan.event.participantsUsed !== sessions.size) {
    throw new Error("participantsUsed incohérent avec les sessions");
  }
  for (const a of plan.articles) {
    const json = JSON.stringify(a.bodyDoc);
    if (json.includes('"articleResult"')) {
      throw new Error("articleResult interdit dans le seed");
    }
    if (!json.includes('"articleQuestion"')) {
      throw new Error("articleQuestion manquant dans un article");
    }
  }
  // Unicité vote (pollId, voterSessionId, optionId)
  const voteKeys = new Set();
  for (const v of plan.votes) {
    const k = `${v.pollId}|${v.voterSessionId}|${v.optionId}`;
    if (voteKeys.has(k)) throw new Error(`Vote dupliqué ${k}`);
    voteKeys.add(k);
  }
  // IDs stables uniques
  const ids = [
    plan.event.id,
    ...plan.polls.map((p) => p.id),
    ...plan.polls.flatMap((p) => p.options.map((o) => o.id)),
  ];
  if (new Set(ids).size !== ids.length) {
    throw new Error("Collision d’IDs stables");
  }
}

async function applyPlan(plan) {
  if (!OWNER_EMAIL) {
    throw new Error(
      "Pour --apply, fournir --owner-email=… ou DEMO_OWNER_EMAIL.",
    );
  }
  const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error(
      "DIRECT_URL ou DATABASE_URL requis pour --apply (non logué).",
    );
  }

  const prisma = new PrismaClient({
    datasources: { db: { url: dbUrl } },
  });

  try {
    const owner = await prisma.user.findUnique({
      where: { email: OWNER_EMAIL },
      select: { id: true, email: true },
    });
    if (!owner) {
      throw new Error(
        `Utilisateur introuvable pour e-mail owner (aucun user créé par ce script).`,
      );
    }

    const existing = await prisma.event.findUnique({
      where: { slug: SLUG },
      select: { id: true, title: true, slug: true, userId: true },
    });

    if (existing && !RESET) {
      throw new Error(
        `Événement slug=${SLUG} existe déjà (id=${existing.id}). Relancer avec --reset pour le recréer (uniquement ce slug).`,
      );
    }

    if (existing && RESET) {
      if (existing.slug !== SLUG) {
        throw new Error("Sécurité : slug inattendu, abandon.");
      }
      // Double garde : ne supprimer que cet ID exact lié au slug.
      await prisma.event.delete({ where: { id: existing.id } });
      console.log(`Reset : événement ${existing.id} (slug=${SLUG}) supprimé.`);
    }

    // Collision d’IDs stables (re-seed après delete partiel) — vérifier absence.
    const idClash = await prisma.event.findUnique({
      where: { id: plan.event.id },
      select: { id: true, slug: true },
    });
    if (idClash) {
      throw new Error(
        `Collision id événement ${plan.event.id} (slug=${idClash.slug}). Abandon.`,
      );
    }

    await prisma.$transaction(
      async (tx) => {
        await tx.event.create({
          data: {
            id: plan.event.id,
            userId: owner.id,
            title: plan.event.title,
            slug: plan.event.slug,
            status: plan.event.status,
            visibility: plan.event.visibility,
            description: plan.event.description,
            liveState: plan.event.liveState,
            voteState: plan.event.voteState,
            displayState: plan.event.displayState,
            consultationMode: plan.event.consultationMode,
            selfServiceOpen: plan.event.selfServiceOpen,
            selfServiceSelectedPollIds: plan.event.selfServiceSelectedPollIds,
            isLiveConsumed: plan.event.isLiveConsumed,
            isLocked: plan.event.isLocked,
            consumedAt: plan.event.consumedAt,
            participantsLimit: plan.event.participantsLimit,
            participantsUsed: plan.event.participantsUsed,
            eventPlanType: plan.event.eventPlanType,
            landingEnabled: plan.event.landingEnabled,
            landingTitle: plan.event.landingTitle,
            landingDescription: plan.event.landingDescription,
            landingEventDate: plan.event.landingEventDate,
            landingVenue: plan.event.landingVenue,
            landingHours: plan.event.landingHours,
            landingIntroTitle: plan.event.landingIntroTitle,
            landingIntroBody: plan.event.landingIntroBody,
            landingThanksTitle: plan.event.landingThanksTitle,
            landingThanksBody: plan.event.landingThanksBody,
            landingKeepPhotosAfter: plan.event.landingKeepPhotosAfter,
            landingKeepResultsAfter: plan.event.landingKeepResultsAfter,
            landingKeepMessagesAfter: plan.event.landingKeepMessagesAfter,
            miniSiteShowKeyStats: plan.event.miniSiteShowKeyStats,
            miniSiteTabResults: plan.event.miniSiteTabResults,
            miniSiteTabJournal: plan.event.miniSiteTabJournal,
            miniSiteTabGallery: plan.event.miniSiteTabGallery,
            miniSiteTabAbout: plan.event.miniSiteTabAbout,
            aboutOrganizerName: plan.event.aboutOrganizerName,
            aboutBio: plan.event.aboutBio,
            aboutWebsite: plan.event.aboutWebsite,
            aboutEmail: plan.event.aboutEmail,
            aboutPhone: plan.event.aboutPhone,
            aboutSocialLinks: plan.event.aboutSocialLinks,
            articleLimit: plan.event.articleLimit,
            activePollId: null,
            autoReveal: plan.event.autoReveal,
            autoRevealDelaySec: plan.event.autoRevealDelaySec,
          },
        });

        for (const poll of plan.polls) {
          await tx.poll.create({
            data: {
              id: poll.id,
              eventId: plan.event.id,
              title: poll.title,
              question: poll.question,
              type: poll.type,
              leadEnabled: poll.leadEnabled,
              status: "CLOSED",
              order: poll.order,
              quizRevealed: poll.quizRevealed,
              contestPrize: poll.contestPrize,
              contestWinnerCount: poll.contestWinnerCount,
              landingResultHidden: false,
              options: {
                create: poll.options.map((o) => ({
                  id: o.id,
                  label: o.label,
                  order: o.order,
                  isCorrect: o.isCorrect,
                })),
              },
            },
          });
        }

        // Votes par lots
        const batchSize = 500;
        for (let i = 0; i < plan.votes.length; i += batchSize) {
          const slice = plan.votes.slice(i, i + batchSize);
          await tx.vote.createMany({
            data: slice.map((v) => ({
              pollId: v.pollId,
              optionId: v.optionId,
              voterSessionId: v.voterSessionId,
            })),
            skipDuplicates: true,
          });
        }

        if (plan.leads.length) {
          await tx.leadCapture.createMany({
            data: plan.leads.map((l) => ({
              id: l.id,
              eventId: plan.event.id,
              pollId: /** @type {string} */ (l.pollId),
              voterSessionId: /** @type {string} */ (l.voterSessionId),
              firstName: /** @type {string} */ (l.firstName),
              lastName: /** @type {string} */ (l.lastName),
              email: /** @type {string} */ (l.email),
              phone: null,
              answers: l.answers,
              schemaVersion: 1,
              consents: l.consents,
            })),
          });
        }

        for (const n of plan.news) {
          await tx.eventLandingMessage.create({
            data: {
              id: n.id,
              eventId: plan.event.id,
              title: n.title,
              body: n.body,
              hidden: false,
              createdByUserId: owner.id,
            },
          });
        }

        for (const a of plan.articles) {
          await tx.eventArticle.create({
            data: {
              id: a.id,
              eventId: plan.event.id,
              title: a.title,
              dek: a.dek,
              bodyDoc: a.bodyDoc,
              bodyText: a.bodyText,
              status: "PUBLISHED",
              publishedAt: a.publishedAt,
              createdByUserId: owner.id,
            },
          });
        }

        for (const p of plan.partners) {
          await tx.eventAboutPartner.create({
            data: {
              id: p.id,
              eventId: plan.event.id,
              name: p.name,
              linkUrl: p.linkUrl,
              sortOrder: p.sortOrder,
            },
          });
        }
      },
      { timeout: 120_000 },
    );

    // Vérifications post-écriture (hors transaction, lecture seule)
    const verify = await prisma.event.findUnique({
      where: { id: plan.event.id },
      select: {
        id: true,
        slug: true,
        title: true,
        liveState: true,
        isLocked: true,
        isLiveConsumed: true,
        consultationMode: true,
        participantsLimit: true,
        participantsUsed: true,
        miniSiteTabResults: true,
        miniSiteTabJournal: true,
        miniSiteTabGallery: true,
        miniSiteTabAbout: true,
        _count: {
          select: {
            polls: true,
            landingMessages: true,
            articles: true,
            aboutPartners: true,
            leads: true,
          },
        },
      },
    });
    if (!verify || verify.slug !== SLUG) {
      throw new Error("Vérification : événement introuvable après insert.");
    }
    if (
      verify.liveState !== "FINISHED" ||
      verify.isLocked !== true ||
      verify.isLiveConsumed !== true
    ) {
      throw new Error("Vérification : clôture réelle définitive incorrecte.");
    }
    if (verify.participantsUsed !== PARTICIPANT_COUNT) {
      throw new Error(
        `Vérification : participantsUsed=${verify.participantsUsed}`,
      );
    }
    if (verify._count.polls !== 10) {
      throw new Error(`Vérification : polls=${verify._count.polls}`);
    }
    if (verify._count.landingMessages !== 3) {
      throw new Error(`Vérification : news=${verify._count.landingMessages}`);
    }
    if (verify._count.articles !== 2) {
      throw new Error(`Vérification : articles=${verify._count.articles}`);
    }

    const openPolls = await prisma.poll.count({
      where: { eventId: plan.event.id, status: "ACTIVE" },
    });
    if (openPolls !== 0) {
      throw new Error(`Vérification : ${openPolls} question(s) encore ACTIVE`);
    }

    const voteCount = await prisma.vote.count({
      where: { poll: { eventId: plan.event.id } },
    });
    if (voteCount !== plan.votes.length) {
      throw new Error(
        `Vérification : votes DB=${voteCount} plan=${plan.votes.length}`,
      );
    }

    const articles = await prisma.eventArticle.findMany({
      where: { eventId: plan.event.id },
      select: { bodyDoc: true },
    });
    for (const a of articles) {
      const json = JSON.stringify(a.bodyDoc);
      if (json.includes('"articleResult"')) {
        throw new Error("Vérification : articleResult présent (interdit)");
      }
      if (!json.includes('"articleQuestion"')) {
        throw new Error("Vérification : articleQuestion manquant");
      }
    }

    // Aucun autre événement modifié : contrôle d’empreinte slug unique.
    const sameSlug = await prisma.event.count({ where: { slug: SLUG } });
    if (sameSlug !== 1) {
      throw new Error("Vérification : collision de slug inattendue");
    }

    console.log("---");
    console.log("APPLY OK");
    console.log(`eventId : ${verify.id}`);
    console.log(`slug    : ${verify.slug}`);
    console.log(`owner   : ${owner.email}`);
    console.log(
      `flags   : FINISHED=${verify.liveState} locked=${verify.isLocked} consumed=${verify.isLiveConsumed} mode=${verify.consultationMode}`,
    );
    console.log(
      `counts  : polls=${verify._count.polls} votes=${voteCount} news=${verify._count.landingMessages} articles=${verify._count.articles} leads=${verify._count.leads} partners=${verify._count.aboutPartners}`,
    );
    console.log(`mini-site tabs : R/J/G/A = ${[
      verify.miniSiteTabResults,
      verify.miniSiteTabJournal,
      verify.miniSiteTabGallery,
      verify.miniSiteTabAbout,
    ].join("/")}`);
    console.log(`URL mini-site (prod) : /e/${SLUG}`);
  } finally {
    await prisma.$disconnect();
  }
}

function printHelp() {
  console.log(`Usage:
  node backend/scripts/seed-demo-ma-ville-de-demain.mjs [options]

Options:
  (défaut)              Dry-run : plan + contrôles locaux, aucune écriture
  --apply               Écriture transactionnelle (exige owner + DATABASE_URL/DIRECT_URL)
  --reset               Avec --apply : supprime uniquement slug=${SLUG} puis recrée
  --owner-email EMAIL   Propriétaire existant (sinon DEMO_OWNER_EMAIL)
  --help                Aide

Sécurité:
  - N’écrit / ne supprime que l’événement au slug exact « ${SLUG} ».
  - Aucun e-mail, aucun paiement, aucune migration.
`);
}

async function main() {
  if (HELP) {
    printHelp();
    return;
  }

  const plan = buildPlan();
  assertPlanCoherent(plan);
  printPlan(plan);

  if (!APPLY) {
    console.log("---");
    console.log("DRY-RUN OK — aucune écriture. Relancer avec --apply pour créer.");
    return;
  }

  await applyPlan(plan);
}

main().catch((e) => {
  console.error("FAIL —", e instanceof Error ? e.message : e);
  process.exit(1);
});
