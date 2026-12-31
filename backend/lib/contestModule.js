/**
 * V1J.A — règles pures du module Concours.
 * Aucune I/O. Le type historique CONTEST_ENTRY n’est pas modifié.
 */

const crypto = require("crypto");
const {
  FORM_DEFINITION_VERSION,
  buildContestDefinition,
  sanitizeClientFormDefinition,
  validateClientFormDefinitionLimits,
  definitionAllowsContestRules,
} = require("./forms/formCapture");

const DEFAULT_RETENTION_DAYS = 90;
const MAX_RETENTION_DAYS = 3650;
const MAX_PRIZES = 30;
const MAX_QUESTIONS = 50;
const RULES_DISCLAIMER =
  "Ce modèle est une aide à la rédaction. Il n’est pas un règlement juridiquement certifié. L’organisateur reste responsable du texte publié.";

const STATUS_LABELS = Object.freeze({
  DRAFT: "Brouillon",
  READY: "Prêt",
});

function fail(status, error) {
  return { ok: false, status, error };
}

function cleanText(value, max) {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.slice(0, max);
}

function asInt(value, fallback = null) {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.trunc(n);
}

function parseEnum(raw, allowed, fallback) {
  const value = String(raw || "")
    .trim()
    .toUpperCase();
  if (allowed.includes(value)) return value;
  return fallback;
}

function parseDate(raw) {
  if (raw == null || raw === "") return null;
  const date = raw instanceof Date ? raw : new Date(String(raw));
  if (Number.isNaN(date.getTime())) return undefined;
  return date;
}

function summarizePrizes(prizes) {
  const list = Array.isArray(prizes) ? prizes : [];
  let prizeCount = 0;
  let valued = list.length > 0;
  let totalValueCents = 0;
  for (const prize of list) {
    const quantity = Math.max(0, asInt(prize?.quantity, 0) || 0);
    prizeCount += quantity;
    if (prize?.valueCents == null || prize?.valueCents === "") {
      valued = false;
    } else {
      const cents = asInt(prize.valueCents, null);
      if (cents == null || cents < 0) valued = false;
      else totalValueCents += cents * quantity;
    }
  }
  return {
    prizeCount,
    prizeLotCount: list.length,
    totalValueCents: valued ? totalValueCents : null,
    totalValueComplete: valued,
  };
}

function formatEurosFromCents(cents) {
  if (cents == null) return null;
  return (Number(cents) / 100).toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDateTimeFr(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Paris",
  });
}

function questionPoints(question) {
  const points = asInt(question?.points, 1);
  return points && points > 0 ? points : 1;
}

function contestMaxScore(questions) {
  const list = Array.isArray(questions) ? questions : [];
  return list.reduce((sum, question) => sum + questionPoints(question), 0);
}

function questionsUseUnitPoints(questions) {
  const list = Array.isArray(questions) ? questions : [];
  return list.length > 0 && list.every((question) => questionPoints(question) === 1);
}

function minScoreChoices(questions) {
  const list = Array.isArray(questions) ? questions : [];
  const max = contestMaxScore(list);
  const unit = questionsUseUnitPoints(list);
  const choices = [];
  for (let score = 1; score <= max; score += 1) {
    const percent = max > 0 ? Math.round((score / max) * 100) : 0;
    const label = unit
      ? `Au moins ${score} bonne${score > 1 ? "s" : ""} réponse${score > 1 ? "s" : ""} sur ${list.length} (${percent} %)`
      : `Au moins ${score} point${score > 1 ? "s" : ""} sur ${max} (${percent} %)`;
    choices.push({ score, label, maxScore: max, questionCount: list.length });
  }
  return choices;
}

function reconcileMinScore(contest) {
  if (contest?.selectionMode !== "MIN_SCORE") return contest?.minScore ?? null;
  const max = contestMaxScore(contest?.questions);
  const current = asInt(contest?.minScore, null);
  if (current == null || current < 1) return null;
  if (max < 1) return null;
  return Math.min(current, max);
}

function organizerFromContest(contest) {
  if (contest?.organizer && typeof contest.organizer === "object") {
    return contest.organizer;
  }
  return null;
}

function selectionLabel(mode) {
  if (mode === "MIN_SCORE") return "tirage conditionné à un score minimum";
  if (mode === "RANKING") return "classement";
  return "tirage intégral";
}

function questionModeLabel(mode) {
  return mode === "WITH_QUESTIONS"
    ? "avec une ou plusieurs questions"
    : "sans question";
}

/**
 * Empreinte de la configuration qui alimente le règlement.
 * Une modification invalide une validation précédente.
 */
function contestConfigHash(contest) {
  const prizes = (Array.isArray(contest?.prizes) ? contest.prizes : [])
    .slice()
    .sort((a, b) => (a.attributionOrder || 0) - (b.attributionOrder || 0))
    .map((prize) => ({
      name: prize.name,
      quantity: prize.quantity,
      description: prize.description || null,
      valueCents: prize.valueCents ?? null,
      attributionOrder: prize.attributionOrder,
      substituteCount: prize.substituteCount,
    }));
  const questions = (Array.isArray(contest?.questions) ? contest.questions : [])
    .slice()
    .sort((a, b) => (a.position || 0) - (b.position || 0))
    .map((question) => ({
      question: question.question,
      points: question.points,
      options: question.options,
    }));
  const payload = {
    title: contest?.title || "",
    questionMode: contest?.questionMode,
    selectionMode: contest?.selectionMode,
    minScore: contest?.minScore ?? null,
    participationMode: contest?.participationMode,
    maxParticipations: contest?.maxParticipations,
    identityMode: contest?.identityMode,
    collectContacts: Boolean(contest?.collectContacts),
    scheduleMode: contest?.scheduleMode,
    scheduledOpenAt: contest?.scheduledOpenAt
      ? new Date(contest.scheduledOpenAt).toISOString()
      : null,
    scheduledCloseAt: contest?.scheduledCloseAt
      ? new Date(contest.scheduledCloseAt).toISOString()
      : null,
    eligibilityText: contest?.eligibilityText || null,
    eligibilityMinAge: contest?.eligibilityMinAge ?? null,
    onePrizePerWinner: contest?.onePrizePerWinner !== false,
    retentionDays: contest?.retentionDays,
    rulesSource: contest?.rulesSource,
    rulesText: contest?.rulesText || "",
    formDefinition: contest?.formDefinition || null,
    prizes,
    questions,
  };
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function buildContestRulesTemplate(contest) {
  const summary = summarizePrizes(contest?.prizes);
  const prizes = (Array.isArray(contest?.prizes) ? contest.prizes : [])
    .slice()
    .sort((a, b) => (a.attributionOrder || 0) - (b.attributionOrder || 0));
  const organizer = organizerFromContest(contest);
  const lines = [
    `Règlement du concours « ${String(contest?.title || "Concours").trim() || "Concours"} »`,
    "",
    "1. Organisateur",
  ];
  if (organizer?.displayName) {
    lines.push(`Le concours est organisé par ${organizer.displayName}.`);
    const contacts = [organizer.publicEmail, organizer.publicPhone, organizer.websiteUrl, organizer.city]
      .map((value) => (typeof value === "string" ? value.trim() : ""))
      .filter(Boolean);
    if (contacts.length) {
      lines.push(`Coordonnées de l’organisateur : ${contacts.join(" · ")}.`);
    } else {
      lines.push(
        "Les coordonnées de l’organisateur doivent être complétées avant publication du règlement.",
      );
    }
  } else {
    lines.push(
      "L’identité et les coordonnées de l’organisateur doivent être complétées avant publication du règlement.",
    );
  }
  lines.push(
    "AVOTE fournit l’outil technique et n’est pas l’organisateur du concours.",
    "",
    "2. Participation",
    "La participation est gratuite et ne nécessite pas de compte AVOTE.",
    contest?.participationMode === "MULTIPLE"
      ? `Chaque participant peut participer jusqu’à ${Math.max(2, asInt(contest?.maxParticipations, 2) || 2)} fois.`
      : "Chaque participant ne peut participer qu’une seule fois.",
    contest?.identityMode === "ANONYMOUS"
      ? "La participation est anonyme : l’identité n’est pas affichée publiquement."
      : "La participation est nominative : les coordonnées demandées servent à identifier le participant et à remettre un lot.",
    contest?.collectContacts
      ? "Les coordonnées sont collectées via le formulaire de participation configuré par l’organisateur."
      : "Aucune coordonnée n’est collectée pour ce concours.",
    "",
    "3. Déroulement",
    `Le concours est ${questionModeLabel(contest?.questionMode)}.`,
    `La sélection des gagnants se fait par ${selectionLabel(contest?.selectionMode)}.`,
  );
  if (contest?.selectionMode === "MIN_SCORE") {
    const minScore = asInt(contest?.minScore, null);
    const maxScore = contestMaxScore(contest?.questions);
    if (minScore && minScore > 0) {
      const unit = questionsUseUnitPoints(contest?.questions);
      const count = Array.isArray(contest?.questions) ? contest.questions.length : 0;
      lines.push(
        unit
          ? `Seuls les participants ayant au moins ${minScore} bonne${minScore > 1 ? "s" : ""} réponse${minScore > 1 ? "s" : ""} sur ${count} peuvent être tirés au sort.`
          : `Seuls les participants ayant atteint au moins ${minScore} point${minScore > 1 ? "s" : ""}${maxScore ? ` sur ${maxScore}` : ""} peuvent être tirés au sort.`,
      );
    } else {
      lines.push(
        "Le score minimum sera indiqué par l’organisateur. Aucun seuil n’est encore fixé.",
      );
    }
  }
  if (contest?.questionMode === "WITH_QUESTIONS") {
    const count = Array.isArray(contest?.questions) ? contest.questions.length : 0;
    lines.push(`Le concours comporte ${count} question${count > 1 ? "s" : ""}.`);
  }
  const openLabel = formatDateTimeFr(contest?.scheduledOpenAt);
  const closeLabel = formatDateTimeFr(contest?.scheduledCloseAt);
  if (contest?.scheduleMode === "SCHEDULED" && openLabel && closeLabel) {
    lines.push(`Ouverture : ${openLabel}. Clôture : ${closeLabel}.`);
  } else if (contest?.scheduleMode === "SCHEDULED") {
    lines.push(
      "L’ouverture et la clôture sont programmées. Les dates seront celles enregistrées par l’organisateur.",
    );
  } else {
    lines.push(
      "L’ouverture et la clôture sont déclenchées manuellement par l’organisateur, selon le mode de l’événement.",
    );
    const eventStart = formatDateTimeFr(contest?.eventStartsAt);
    if (eventStart) {
      lines.push(`L’événement est prévu à partir du ${eventStart}.`);
    }
  }
  lines.push("", "4. Conditions d’éligibilité");
  const eligibilityBits = [];
  if (contest?.eligibilityMinAge) {
    eligibilityBits.push(`Âge minimum : ${contest.eligibilityMinAge} ans.`);
  }
  const eligibilityText = cleanText(contest?.eligibilityText, 2000);
  if (eligibilityText) {
    const alreadyHasAge =
      contest?.eligibilityMinAge &&
      new RegExp(`âge minimum\\s*:\\s*${contest.eligibilityMinAge}`, "i").test(
        eligibilityText,
      );
    if (!alreadyHasAge) eligibilityBits.push(eligibilityText);
    else if (!eligibilityBits.length) eligibilityBits.push(eligibilityText);
  }
  if (!eligibilityBits.length) {
    eligibilityBits.push(
      "Les conditions d’éligibilité sont celles indiquées par l’organisateur.",
    );
  }
  lines.push(...eligibilityBits);
  lines.push("", "5. Lots");
  if (!prizes.length) {
    lines.push("Les lots seront précisés par l’organisateur.");
  } else {
    prizes.forEach((prize, index) => {
      const value =
        prize.valueCents != null
          ? ` — valeur unitaire indicative ${formatEurosFromCents(prize.valueCents)} €`
          : "";
      lines.push(
        `${index + 1}. ${prize.name} × ${prize.quantity}${value}${
          prize.substituteCount
            ? ` — ${prize.substituteCount} suppléant${prize.substituteCount > 1 ? "s" : ""}`
            : ""
        }`,
      );
      const description = cleanText(prize.description, 1000);
      if (
        description &&
        description.localeCompare(String(prize.name || "").trim(), "fr", {
          sensitivity: "accent",
        }) !== 0
      ) {
        lines.push(`   ${description}`);
      }
    });
    lines.push(`Nombre total de lots : ${summary.prizeCount}.`);
    if (summary.totalValueComplete) {
      lines.push(
        `Valeur totale indicative : ${formatEurosFromCents(summary.totalValueCents)} €.`,
      );
    }
  }
  lines.push(
    contest?.onePrizePerWinner !== false
      ? "Un même gagnant ne peut recevoir qu’un seul lot."
      : "Un même gagnant peut recevoir plusieurs lots, selon l’ordre d’attribution.",
  );
  lines.push(
    "",
    "6. Données personnelles",
    "L’organisateur est responsable du traitement des données collectées pour ce concours. AVOTE héberge ces données pour le compte de l’organisateur et n’en fait pas un usage commercial propre.",
    "Les données servent à gérer la participation, vérifier l’éligibilité et remettre les lots. Elles ne sont pas affichées publiquement dans la salle ni sur l’écran de diffusion.",
    "Le participant peut demander l’accès, la rectification, l’effacement, la limitation ou l’opposition au traitement de ses données auprès de l’organisateur. Il peut aussi introduire une réclamation auprès de la CNIL.",
    "L’acceptation du règlement est obligatoire pour participer. Elle est distincte de tout consentement commercial.",
    "Le consentement à des communications commerciales, s’il est proposé, est facultatif et n’est jamais précoché.",
    `Les données sont conservées ${asInt(contest?.retentionDays, DEFAULT_RETENTION_DAYS) || DEFAULT_RETENTION_DAYS} jours après la clôture, sous réserve des obligations légales applicables.`,
    "",
    "7. Acceptation",
    "Pour participer, le participant doit cocher la case d’acceptation du règlement. Cette case n’est pas précochée. L’acceptation est obligatoire, distincte de tout autre consentement, et sera enregistrée.",
  );
  return lines.join("\n");
}

function parseBulkContestQuestions(text) {
  const blocks = String(text || "")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  if (!blocks.length) return fail(400, "Collez au moins une question.");
  const questions = [];
  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length < 3) {
      return fail(
        400,
        "Chaque question doit avoir un intitulé et au moins deux propositions.",
      );
    }
    const options = [];
    for (let i = 1; i < lines.length; i += 1) {
      const raw = lines[i];
      const marked = raw.startsWith("*");
      const label = marked ? raw.slice(1).trim() : raw.replace(/^[-•]\s*/, "");
      options.push({ label, isCorrect: marked });
    }
    const parsed = normalizeQuestionInput({
      question: lines[0].replace(/^[-•]\s*/, ""),
      options,
      points: 1,
    });
    if (!parsed.ok) return parsed;
    questions.push(parsed.question);
  }
  return { ok: true, questions };
}

function normalizePrizeInput(raw, index) {
  const name = cleanText(raw?.name, 160);
  if (!name) return fail(400, "Chaque lot doit avoir un nom.");
  const quantity = asInt(raw?.quantity, 1);
  if (quantity == null || quantity < 1 || quantity > 10000) {
    return fail(400, "La quantité d’un lot doit être comprise entre 1 et 10 000.");
  }
  const substituteCount = asInt(raw?.substituteCount, 0);
  if (substituteCount == null || substituteCount < 0 || substituteCount > 1000) {
    return fail(400, "Le nombre de suppléants doit être compris entre 0 et 1 000.");
  }
  let valueCents = null;
  if (raw?.valueCents != null && raw.valueCents !== "") {
    valueCents = asInt(raw.valueCents, null);
    if (valueCents == null || valueCents < 0) {
      return fail(400, "La valeur d’un lot est invalide.");
    }
  } else if (raw?.valueEuros != null && raw.valueEuros !== "") {
    const euros = Number(String(raw.valueEuros).replace(",", "."));
    if (!Number.isFinite(euros) || euros < 0) {
      return fail(400, "La valeur d’un lot est invalide.");
    }
    valueCents = Math.round(euros * 100);
  }
  return {
    ok: true,
    prize: {
      name,
      quantity,
      description: cleanText(raw?.description, 1000),
      imageUrl: cleanText(raw?.imageUrl, 2048),
      valueCents,
      attributionOrder: asInt(raw?.attributionOrder, index) ?? index,
      substituteCount,
    },
  };
}

function normalizeQuestionInput(raw) {
  const question = cleanText(raw?.question, 500);
  if (!question) return fail(400, "Le texte de la question est obligatoire.");
  const optionsRaw = Array.isArray(raw?.options) ? raw.options : [];
  if (optionsRaw.length < 2 || optionsRaw.length > 8) {
    return fail(400, "Une question doit avoir entre 2 et 8 propositions.");
  }
  const options = [];
  let correctCount = 0;
  for (let i = 0; i < optionsRaw.length; i += 1) {
    const option = optionsRaw[i];
    const label =
      typeof option === "string"
        ? cleanText(option, 200)
        : cleanText(option?.label, 200);
    if (!label) return fail(400, "Chaque proposition doit avoir un libellé.");
    const isCorrect = Boolean(
      typeof option === "object" ? option?.isCorrect : false,
    );
    if (isCorrect) correctCount += 1;
    options.push({
      id:
        typeof option === "object" && typeof option?.id === "string" && option.id.trim()
          ? option.id.trim().slice(0, 64)
          : `opt_${i + 1}`,
      label,
      isCorrect,
    });
  }
  if (correctCount < 1) {
    return fail(400, "Indiquez au moins une bonne réponse.");
  }
  const points = asInt(raw?.points, 1);
  if (points == null || points < 1 || points > 1000) {
    return fail(400, "Les points d’une question doivent être compris entre 1 et 1 000.");
  }
  return {
    ok: true,
    question: {
      question,
      description: cleanText(raw?.description, 1000),
      options,
      points,
    },
  };
}

function normalizeFormDefinition(contest, rawDefinition, templateKey) {
  const collect = contest.collectContacts !== false;
  const nominative = contest.identityMode !== "ANONYMOUS";
  if (!collect && !nominative) {
    return {
      ok: true,
      formDefinition: null,
      formTemplateKey: null,
      formSchemaVersion: FORM_DEFINITION_VERSION,
    };
  }
  const limits = rawDefinition
    ? validateClientFormDefinitionLimits(rawDefinition)
    : { ok: true };
  if (!limits.ok) return fail(400, limits.error);
  const sanitized =
    sanitizeClientFormDefinition(rawDefinition, "CONTEST_ENTRY") ||
    buildContestDefinition();
  if (nominative && !definitionAllowsContestRules(sanitized, "CONTEST_ENTRY")) {
    return fail(
      400,
      "Participation nominative : le formulaire doit demander un prénom et un e-mail ou un téléphone.",
    );
  }
  if (collect && !nominative) {
    const fields = Array.isArray(sanitized.fields) ? sanitized.fields : [];
    const hasContact = fields.some(
      (field) =>
        field.type === "email" ||
        field.type === "phone" ||
        field.slot === "email" ||
        field.slot === "phone",
    );
    if (!hasContact) {
      return fail(
        400,
        "Collecte des coordonnées : le formulaire doit contenir un e-mail ou un téléphone.",
      );
    }
  }
  const key =
    typeof templateKey === "string" && templateKey.trim()
      ? templateKey.trim().slice(0, 64)
      : sanitized.templateKey || "contest";
  return {
    ok: true,
    formDefinition: sanitized,
    formTemplateKey: key,
    formSchemaVersion: FORM_DEFINITION_VERSION,
  };
}

function applyContestConfigPatch(current, body) {
  const data = {};
  if (body.title != null) {
    const title = cleanText(body.title, 160);
    if (!title) return fail(400, "Le titre du concours est obligatoire.");
    data.title = title;
  }
  if (body.description !== undefined) data.description = cleanText(body.description, 1000);
  if (body.questionMode != null) {
    const mode = parseEnum(body.questionMode, ["NONE", "WITH_QUESTIONS"], null);
    if (!mode) return fail(400, "Type de concours invalide.");
    data.questionMode = mode;
  }
  if (body.selectionMode != null) {
    const mode = parseEnum(body.selectionMode, ["FULL_DRAW", "MIN_SCORE", "RANKING"], null);
    if (!mode) return fail(400, "Mode de sélection invalide.");
    data.selectionMode = mode;
  }
  if (body.minScore !== undefined) {
    if (body.minScore == null || body.minScore === "") data.minScore = null;
    else {
      const minScore = asInt(body.minScore, null);
      if (minScore == null || minScore < 0 || minScore > 100000) {
        return fail(400, "Le score minimum est invalide.");
      }
      data.minScore = minScore;
    }
  }
  if (body.participationMode != null) {
    const mode = parseEnum(body.participationMode, ["SINGLE", "MULTIPLE"], null);
    if (!mode) return fail(400, "Modalité de participation invalide.");
    data.participationMode = mode;
    if (mode === "SINGLE") data.maxParticipations = 1;
  }
  if (body.maxParticipations !== undefined && (data.participationMode || current.participationMode) === "MULTIPLE") {
    const maxParticipations = asInt(body.maxParticipations, 2);
    if (maxParticipations == null || maxParticipations < 2 || maxParticipations > 50) {
      return fail(400, "Le nombre de participations doit être compris entre 2 et 50.");
    }
    data.maxParticipations = maxParticipations;
  }
  if (body.identityMode != null) {
    const mode = parseEnum(body.identityMode, ["ANONYMOUS", "NOMINATIVE"], null);
    if (!mode) return fail(400, "Mode d’identité invalide.");
    data.identityMode = mode;
    if (mode === "NOMINATIVE") data.collectContacts = true;
  }
  if (body.collectContacts !== undefined) {
    data.collectContacts = Boolean(body.collectContacts);
    if ((data.identityMode || current.identityMode) === "NOMINATIVE") {
      data.collectContacts = true;
    }
  }
  if (body.scheduleMode != null) {
    const mode = parseEnum(body.scheduleMode, ["MANUAL", "SCHEDULED"], null);
    if (!mode) return fail(400, "Mode d’ouverture invalide.");
    data.scheduleMode = mode;
  }
  if (body.scheduledOpenAt !== undefined) {
    const date = parseDate(body.scheduledOpenAt);
    if (date === undefined) return fail(400, "Date d’ouverture invalide.");
    data.scheduledOpenAt = date;
  }
  if (body.scheduledCloseAt !== undefined) {
    const date = parseDate(body.scheduledCloseAt);
    if (date === undefined) return fail(400, "Date de clôture invalide.");
    data.scheduledCloseAt = date;
  }
  if (body.eligibilityText !== undefined) {
    data.eligibilityText = cleanText(body.eligibilityText, 2000);
  }
  if (body.eligibilityMinAge !== undefined) {
    if (body.eligibilityMinAge == null || body.eligibilityMinAge === "") {
      data.eligibilityMinAge = null;
    } else {
      const age = asInt(body.eligibilityMinAge, null);
      if (age == null || age < 1 || age > 120) {
        return fail(400, "L’âge minimum est invalide.");
      }
      data.eligibilityMinAge = age;
    }
  }
  if (body.onePrizePerWinner !== undefined) {
    data.onePrizePerWinner = Boolean(body.onePrizePerWinner);
  }
  if (body.retentionDays !== undefined) {
    const days = asInt(body.retentionDays, DEFAULT_RETENTION_DAYS);
    if (days == null || days < 1 || days > MAX_RETENTION_DAYS) {
      return fail(400, "La durée de conservation est invalide.");
    }
    data.retentionDays = days;
  }
  if (body.rulesSource != null) {
    const source = parseEnum(body.rulesSource, ["GENERATED", "CUSTOM"], null);
    if (!source) return fail(400, "Source du règlement invalide.");
    data.rulesSource = source;
  }
  if (body.rulesText !== undefined) {
    data.rulesText = cleanText(body.rulesText, 20000);
  }

  const next = { ...current, ...data };
  if (next.questionMode === "NONE") {
    data.selectionMode = "FULL_DRAW";
    data.minScore = null;
    next.selectionMode = "FULL_DRAW";
    next.minScore = null;
  }
  if (next.selectionMode === "MIN_SCORE" && next.questionMode !== "WITH_QUESTIONS") {
    return fail(400, "Le score minimum nécessite un concours avec questions.");
  }
  if (next.selectionMode === "MIN_SCORE" && next.minScore != null) {
    const maxScore = contestMaxScore(current.questions || next.questions);
    if (next.minScore < 1) {
      return fail(400, "Le score minimum doit être d’au moins 1.");
    }
    if (maxScore > 0 && next.minScore > maxScore) {
      return fail(
        400,
        `Le score minimum ne peut pas dépasser ${maxScore}, score maximal actuel.`,
      );
    }
  }
  if (next.selectionMode === "RANKING" && next.questionMode !== "WITH_QUESTIONS") {
    return fail(400, "Le classement nécessite un concours avec questions.");
  }
  if (next.scheduleMode === "SCHEDULED") {
    const openAt = data.scheduledOpenAt !== undefined ? data.scheduledOpenAt : current.scheduledOpenAt;
    const closeAt = data.scheduledCloseAt !== undefined ? data.scheduledCloseAt : current.scheduledCloseAt;
    if (openAt && closeAt && new Date(closeAt).getTime() <= new Date(openAt).getTime()) {
      return fail(400, "La clôture doit être postérieure à l’ouverture.");
    }
  } else if (data.scheduleMode === "MANUAL") {
    data.scheduledOpenAt = null;
    data.scheduledCloseAt = null;
  }

  if (body.formDefinition !== undefined || body.formTemplateKey !== undefined || data.identityMode || data.collectContacts !== undefined) {
    const form = normalizeFormDefinition(
      next,
      body.formDefinition !== undefined ? body.formDefinition : current.formDefinition,
      body.formTemplateKey !== undefined ? body.formTemplateKey : current.formTemplateKey,
    );
    if (!form.ok) return form;
    data.formDefinition = form.formDefinition;
    data.formTemplateKey = form.formTemplateKey;
    data.formSchemaVersion = form.formSchemaVersion;
  }

  data.freeParticipation = true;
  data.accountRequired = false;
  return { ok: true, data, next };
}

function contestReadiness(contest) {
  const items = [];
  function add(ok, message, tab, field) {
    items.push({ ok, message, tab, field });
  }
  add(Boolean(cleanText(contest?.title, 160)), "Titre du concours", "config", "contest-title");
  const prizes = Array.isArray(contest?.prizes) ? contest.prizes : [];
  add(prizes.length > 0, "Au moins un lot", "prizes", "contest-add-prize");
  prizes.forEach((prize, index) => {
    add(Boolean(cleanText(prize?.name, 160)), `Nom du lot n°${index + 1}`, "prizes", `contest-prize-name-${index}`);
    add((asInt(prize?.quantity, 0) || 0) >= 1, `Quantité du lot n°${index + 1}`, "prizes", `contest-prize-name-${index}`);
  });
  if (contest?.questionMode === "WITH_QUESTIONS") {
    const questions = Array.isArray(contest?.questions) ? contest.questions : [];
    add(questions.length > 0, "Au moins une question", "questions", "contest-add-question");
  }
  if (contest?.selectionMode === "MIN_SCORE") {
    const minScore = asInt(contest?.minScore, null);
    const maxScore = contestMaxScore(contest?.questions);
    add(
      minScore != null && minScore >= 1 && (maxScore < 1 || minScore <= maxScore),
      "Score minimum cohérent avec les questions",
      "config",
      "contest-min-score",
    );
  }
  if (contest?.scheduleMode === "SCHEDULED") {
    add(
      Boolean(contest?.scheduledOpenAt && contest?.scheduledCloseAt),
      "Dates d’ouverture et de clôture",
      "config",
      "contest-open-at",
    );
  }
  if (contest?.identityMode === "NOMINATIVE" || contest?.collectContacts) {
    add(Boolean(contest?.formDefinition), "Formulaire de participation", "form", "contest-form");
  }
  add(Boolean(cleanText(contest?.rulesText, 20000)), "Règlement rédigé", "rules", "contest-rules-text");
  const hash = contestConfigHash(contest);
  add(
    Boolean(contest?.rulesValidatedAt && contest?.rulesValidatedHash === hash),
    "Règlement validé",
    "rules",
    "contest-validate-rules",
  );
  const errors = items.filter((item) => !item.ok).map((item) => item.message);
  return { ok: errors.length === 0, errors, items, hash };
}

function rulesAreValidated(contest) {
  if (!contest?.rulesValidatedAt || !contest?.rulesValidatedHash) return false;
  return contest.rulesValidatedHash === contestConfigHash(contest);
}

module.exports = {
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
  normalizeFormDefinition,
  applyContestConfigPatch,
  contestReadiness,
  rulesAreValidated,
  contestMaxScore,
  minScoreChoices,
  reconcileMinScore,
  parseBulkContestQuestions,
  questionsUseUnitPoints,
};
