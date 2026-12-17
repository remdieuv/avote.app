"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { CreateEventPrepChecklist } from "@/components/admin/CreateEventPrepChecklist";
import { EventLivePreview } from "@/components/admin/EventLivePreview";
import { EventOrganizerTemplateFields } from "@/components/admin/EventOrganizerTemplateFields";
import { EventStructuredInfoFields } from "@/components/admin/EventStructuredInfoFields";
import { FormBuilderPanel } from "@/components/admin/FormBuilderPanel";
import { PollDescriptionField } from "@/components/admin/PollDescriptionField";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { normalizePollDescriptionClient } from "@/lib/pollDescription";
import {
  ADMIN_CONTENT_PADDING,
  adminContentMaxWidth,
} from "@/lib/adminLayout";
import {
  CONTEST_PRIZE_PLACEHOLDER,
  QUESTION_TYPE_META,
  applyQuestionType,
  buildContestQuestion,
  buildCreateEventPrepChecklist,
  clearCreateEventDraft,
  createBlankQuestion,
  duplicateQuestion,
  isContestEntryQuestion,
  isCreateEventDraftMeaningful,
  isLeadLikeQuestionType,
  isQuizQuestion,
  listCreatePublicDiscoverGaps,
  loadCreateEventDraft,
  moveItem,
  DEFAULT_CREATE_VISIBILITY_INTENT,
  normalizeContestWinnerCount,
  normalizeCreateVisibilityIntent,
  saveCreateEventDraft,
  summarizeQuestionTypes,
  validateCreateEventForm,
  validateCreateVisibilityIntent,
} from "@/lib/createEventForm";
import {
  blankEventStructuredInfo,
  buildDiscoverMetaPatchBody,
  hasAnyStructuredInfo,
} from "@/lib/eventDiscoverMeta";
import { EVENT_PAGE_ROLE_HINT } from "@/lib/eventPageLabels";
import { PUBLISH_PUBLIC_WARNING_LINES } from "@/lib/eventVisibility";
import { formatDatetimeLocalFr } from "@/lib/frDateTime";
import { rememberMyEvent } from "@/lib/myEventsStorage";
import {
  CREATE_EVENT_AFTER_FOOTNOTE,
  NEW_USER_FREE_LIVE_LINE,
} from "@/lib/testModeActivationCopy";

const inputStyle = {
  width: "100%",
  minHeight: "42px",
  padding: "0.58rem 0.68rem",
  fontSize: "0.9rem",
  borderRadius: "10px",
  border: "1px solid #cbd5e1",
  boxSizing: "border-box",
  outline: "none",
};

const inputErrorStyle = {
  ...inputStyle,
  borderColor: "#f87171",
  boxShadow: "0 0 0 3px rgba(248, 113, 113, 0.18)",
};

const btnGhost = {
  padding: "0.45rem 0.65rem",
  fontSize: "0.85rem",
  borderRadius: "8px",
  border: "1px solid #cbd5e1",
  background: "#fff",
  cursor: "pointer",
};

const QUESTION_INITIALE = createBlankQuestion("q-1");
const AVOTE_ACCENT = "#7c3aed";

/** Icônes alignées sur le tableau de bord organisateur (AccountDashboardPanels). */
function QuestionTypeIcon({ type }) {
  const t = String(type || "");
  if (t === "SINGLE_CHOICE") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <circle
          cx="12"
          cy="12"
          r="7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <circle cx="12" cy="12" r="3.2" fill="currentColor" />
      </svg>
    );
  }
  if (t === "MULTIPLE_CHOICE") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <rect
          x="4"
          y="4"
          width="16"
          height="16"
          rx="3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M8 12.2 10.4 14.6 16 9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (t === "QUIZ") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path
          d="M12 3.5 14.2 9.2 20 9.6 15.6 13.5 17 19.2 12 16.2 7 19.2 8.4 13.5 4 9.6 9.8 9.2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (t === "LEAD") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path
          d="M5 6h14M5 12h14M5 18h9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 4.5 14 10h5.5L15.5 13.5 17.2 19 12 15.8 6.8 19 8.5 13.5 4.5 10H10Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function AdminPage() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  const [eventTitle, setEventTitle] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  /** @type {["private" | "public", Function]} */
  const [visibilityIntent, setVisibilityIntent] = useState(
    /** @type {"private" | "public"} */ (DEFAULT_CREATE_VISIBILITY_INTENT),
  );
  const [publicConfirmed, setPublicConfirmed] = useState(false);
  /** @type {[Array<{ id?: string; isPublic?: boolean; displayName?: string }>, Function]} */
  const [organizerProfiles, setOrganizerProfiles] = useState([]);
  /** @type {[Array<{ id: string; name?: string; organizerProfileId?: string|null; isDefault?: boolean }>, Function]} */
  const [eventTemplates, setEventTemplates] = useState([]);
  const [eventTemplateId, setEventTemplateId] = useState("");
  /** @type {[Array<{ id: string; slug?: string; label?: string }>, Function]} */
  const [discoverThemes, setDiscoverThemes] = useState([]);
  const [structuredInfo, setStructuredInfo] = useState(() =>
    blankEventStructuredInfo(),
  );
  const [questions, setQuestions] = useState(() => [{ ...QUESTION_INITIALE }]);
  const [openQuestionId, setOpenQuestionId] = useState(QUESTION_INITIALE.id);
  /** Bloc « Informations événement » — déplié par défaut */
  const [eventInfoOpen, setEventInfoOpen] = useState(true);
  const [formError, setFormError] = useState(null);
  /** @type {[Record<string, unknown>, Function]} */
  const [fieldErrors, setFieldErrors] = useState({ questions: {} });
  const [draftBanner, setDraftBanner] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [mobilePanel, setMobilePanel] = useState(
    /** @type {"form" | "preview"} */ ("form"),
  );

  const createLockRef = useRef(false);
  const nextQuestionIdRef = useRef(2);
  const questionCardRefs = useRef(/** @type {Record<string, HTMLElement|null>} */ ({}));
  const titleInputRef = useRef(/** @type {HTMLInputElement|null} */ (null));
  const skipNextDraftSaveRef = useRef(false);
  /** Import en masse des réponses (une question à la fois) */
  const [importMasseQuestionId, setImportMasseQuestionId] = useState(null);
  const [importMasseTexte, setImportMasseTexte] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const draft = loadCreateEventDraft(window.localStorage);
    if (draft && isCreateEventDraftMeaningful(draft)) {
      skipNextDraftSaveRef.current = true;
      setEventTitle(draft.eventTitle);
      setEventDescription(draft.eventDescription);
      setVisibilityIntent(
        normalizeCreateVisibilityIntent(draft.visibilityIntent),
      );
      setPublicConfirmed(false);
      if (draft.structuredInfo) {
        setStructuredInfo(draft.structuredInfo);
      }
      setQuestions(draft.questions);
      setOpenQuestionId(draft.questions[draft.questions.length - 1]?.id || "q-1");
      let maxN = 1;
      for (const q of draft.questions) {
        const m = /^q-(\d+)$/.exec(String(q.id || ""));
        if (m) maxN = Math.max(maxN, Number(m[1]));
      }
      nextQuestionIdRef.current = maxN + 1;
      setDraftBanner(true);
    }
    setDraftHydrated(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [profilesRes, themesRes, templatesRes] = await Promise.all([
          adminFetch(`${apiBaseBrowser()}/me/profiles`, { cache: "no-store" }),
          adminFetch(`${apiBaseBrowser()}/discover/themes`, {
            cache: "no-store",
          }),
          adminFetch(`${apiBaseBrowser()}/me/event-templates`, {
            cache: "no-store",
          }),
        ]);
        if (profilesRes.ok) {
          const body = await profilesRes.json().catch(() => ({}));
          const list = Array.isArray(body?.profiles)
            ? body.profiles
            : Array.isArray(body)
              ? body
              : [];
          if (!cancelled) setOrganizerProfiles(list);
        }
        if (templatesRes.ok) {
          const body = await templatesRes.json().catch(() => ({}));
          const list = Array.isArray(body?.templates) ? body.templates : [];
          if (!cancelled) setEventTemplates(list);
        }
        if (themesRes.ok) {
          const body = await themesRes.json().catch(() => ({}));
          const list = Array.isArray(body?.themes)
            ? body.themes
            : Array.isArray(body)
              ? body
              : [];
          if (!cancelled) {
            setDiscoverThemes(
              list.map((t) => ({
                id: String(t.id),
                slug: t.slug,
                label: t.label,
              })),
            );
          }
        }
      } catch {
        /* ignore — gaps UI reste informative */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!draftHydrated || typeof window === "undefined") return;
    if (skipNextDraftSaveRef.current) {
      skipNextDraftSaveRef.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      saveCreateEventDraft(window.localStorage, {
        eventTitle,
        eventDescription,
        visibilityIntent,
        structuredInfo,
        questions,
      });
    }, 350);
    return () => window.clearTimeout(t);
  }, [
    eventTitle,
    eventDescription,
    visibilityIntent,
    structuredInfo,
    questions,
    draftHydrated,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const dirty = isCreateEventDraftMeaningful({
      eventTitle,
      eventDescription,
      questions,
    });
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [eventTitle, eventDescription, questions]);

  useEffect(() => {
    if (importMasseQuestionId === null) setImportMasseTexte("");
  }, [importMasseQuestionId]);

  function resetFormToBlank() {
    const blank = createBlankQuestion("q-1");
    nextQuestionIdRef.current = 2;
    skipNextDraftSaveRef.current = true;
    setEventTitle("");
    setEventDescription("");
    setVisibilityIntent(DEFAULT_CREATE_VISIBILITY_INTENT);
    setPublicConfirmed(false);
    setStructuredInfo(blankEventStructuredInfo());
    setQuestions([{ ...blank }]);
    setOpenQuestionId(blank.id);
    setFormError(null);
    setFieldErrors({ questions: {} });
    setError(null);
    setImportMasseQuestionId(null);
    setDraftBanner(false);
    if (typeof window !== "undefined") {
      clearCreateEventDraft(window.localStorage);
    }
  }

  function ajouterQuestion() {
    const nid = `q-${nextQuestionIdRef.current++}`;
    setQuestions((q) => [...q, createBlankQuestion(nid)]);
    setOpenQuestionId(nid);
    setImportMasseQuestionId(null);
    window.setTimeout(() => {
      const el = questionCardRefs.current[nid];
      el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 50);
  }

  function retirerQuestion(id) {
    if (questions.length <= 1) return;
    const next = questions.filter((item) => item.id !== id);
    setImportMasseQuestionId((ouvert) => (ouvert === id ? null : ouvert));
    setQuestions(next);
    setOpenQuestionId((cur) =>
      cur === id ? next[next.length - 1]?.id || next[0]?.id || null : cur,
    );
    setFieldErrors((fe) => {
      const qs = { ...(fe.questions || {}) };
      delete qs[id];
      return { ...fe, questions: qs };
    });
  }

  function dupliquerQuestion(id) {
    const nid = `q-${nextQuestionIdRef.current++}`;
    setQuestions((q) => {
      const idx = q.findIndex((item) => item.id === id);
      if (idx < 0) return q;
      const copy = duplicateQuestion(q[idx], nid);
      const next = [...q];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setOpenQuestionId(nid);
    window.setTimeout(() => {
      questionCardRefs.current[nid]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 50);
  }

  function deplacerQuestion(id, direction) {
    setQuestions((q) => {
      const from = q.findIndex((item) => item.id === id);
      if (from < 0) return q;
      const to = direction === "up" ? from - 1 : from + 1;
      return moveItem(q, from, to);
    });
  }

  function majQuestion(id, patch) {
    setQuestions((q) =>
      q.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  function majTexteQuestion(id, texte) {
    setQuestions((q) =>
      q.map((item) => {
        if (item.id !== id) return item;
        if (!isContestEntryQuestion(item.type)) {
          return { ...item, question: texte };
        }
        const autoQuestion = buildContestQuestion(item.contestPrize);
        return {
          ...item,
          question: texte,
          contestQuestionCustomized: texte.trim() !== autoQuestion,
        };
      }),
    );
  }

  function majTypeQuestion(id, type) {
    setQuestions((q) =>
      q.map((item) =>
        item.id === id ? applyQuestionType(item, type) : item,
      ),
    );
  }

  function majContestPrize(id, contestPrize) {
    setQuestions((q) =>
      q.map((item) => {
        if (item.id !== id) return item;
        if (!isContestEntryQuestion(item.type)) {
          return { ...item, contestPrize };
        }
        const prevAuto = buildContestQuestion(item.contestPrize);
        const nextAuto = buildContestQuestion(contestPrize);
        const questionTrim = item.question.trim();
        const shouldAutoSync =
          !item.contestQuestionCustomized ||
          !questionTrim ||
          questionTrim === prevAuto;
        return {
          ...item,
          contestPrize,
          question: shouldAutoSync ? nextAuto : item.question,
        };
      }),
    );
  }

  function majContestWinnerCount(id, rawValue) {
    const contestWinnerCount = normalizeContestWinnerCount(rawValue);
    setQuestions((q) =>
      q.map((item) =>
        item.id === id ? { ...item, contestWinnerCount } : item,
      ),
    );
  }

  function ajouterOption(id) {
    setQuestions((q) =>
      q.map((item) =>
        item.id === id
          ? item.type === "CONTEST_ENTRY"
            ? item
            : { ...item, options: [...item.options, ""] }
          : item,
      ),
    );
  }

  function retirerOption(qid, indexOption) {
    setQuestions((q) =>
      q.map((item) => {
        if (item.id !== qid) return item;
        if (item.type === "CONTEST_ENTRY") return item;
        if (item.options.length <= 2) return item;
        return {
          ...item,
          options: item.options.filter((_, i) => i !== indexOption),
        };
      }),
    );
  }

  function majOption(qid, indexOption, valeur) {
    setQuestions((q) =>
      q.map((item) => {
        if (item.id !== qid) return item;
        if (item.type === "CONTEST_ENTRY") return item;
        const next = [...item.options];
        next[indexOption] = valeur;
        return { ...item, options: next };
      }),
    );
  }

  function majLeadTriggerOrder(qid, order) {
    const n = Number(order);
    if (!Number.isFinite(n) || n < 0) return;
    majQuestion(qid, { leadTriggerOrder: Math.floor(n) });
  }

  function majFormBuilder(qid, next) {
    majQuestion(qid, {
      formTemplateKey: next.formTemplateKey,
      formDefinition: next.formDefinition,
    });
    if (fieldErrors?.questions?.[qid]?.formDefinition) {
      setFieldErrors((fe) => {
        const questionsErr = { ...(fe.questions || {}) };
        const qErr = { ...(questionsErr[qid] || {}) };
        delete qErr.formDefinition;
        if (Object.keys(qErr).length === 0) delete questionsErr[qid];
        else questionsErr[qid] = qErr;
        return { ...fe, questions: questionsErr };
      });
    }
  }

  function basculerPanneauImportMasse(questionId) {
    if (importMasseQuestionId === questionId) {
      setImportMasseQuestionId(null);
      return;
    }
    setImportMasseTexte("");
    setImportMasseQuestionId(questionId);
  }

  function importerOptionsEnMasse(questionId) {
    const brutes = importMasseTexte.split(/\r?\n/);
    setQuestions((q) =>
      q.map((item) => {
        if (item.id !== questionId) return item;
        if (item.type === "CONTEST_ENTRY") return item;
        const deja = new Set();
        for (const o of item.options) {
          const t = o.trim();
          if (t) deja.add(t);
        }
        const aAjouter = [];
        const vuBloc = new Set();
        for (const ligne of brutes) {
          const t = ligne.trim();
          if (!t || vuBloc.has(t) || deja.has(t)) continue;
          vuBloc.add(t);
          deja.add(t);
          aAjouter.push(t);
        }
        return { ...item, options: [...item.options, ...aAjouter] };
      }),
    );
    setImportMasseTexte("");
  }

  function focusValidationError(result) {
    setFormError(result.formError);
    setFieldErrors(result.fieldErrors);
    if (result.fieldErrors?.eventTitle) {
      setMobilePanel("form");
      window.setTimeout(() => titleInputRef.current?.focus(), 40);
      return;
    }
    const qid = result.firstErrorQuestionId;
    if (qid) {
      setOpenQuestionId(qid);
      setMobilePanel("form");
      window.setTimeout(() => {
        questionCardRefs.current[qid]?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 60);
    }
  }

  async function handleCreatePoll(e) {
    e.preventDefault();
    const result = validateCreateEventForm({ eventTitle, questions });
    if (!result.ok) {
      focusValidationError(result);
      return;
    }
    const visResult = validateCreateVisibilityIntent({
      visibilityIntent,
      publicConfirmed,
    });
    if (!visResult.ok) {
      setFormError(visResult.formError);
      setFieldErrors((fe) => ({
        ...fe,
        ...visResult.fieldErrors,
        questions: fe?.questions || {},
      }));
      setMobilePanel("form");
      window.setTimeout(() => {
        const el = document.getElementById("create-public-confirm-block");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        const cb = document.getElementById("create-public-confirm-checkbox");
        cb?.focus?.();
      }, 40);
      return;
    }
    setFormError(null);
    setFieldErrors({ questions: {} });

    if (createLockRef.current) return;
    createLockRef.current = true;
    setCreating(true);
    setError(null);

    const premier = questions[0];
    const descTrim = eventDescription.trim();
    const createOrganizerProfileId = String(
      structuredInfo?.organizerProfileId || "",
    ).trim();
    const createEventTemplateId = String(eventTemplateId || "").trim();
    const payload = {
      title: eventTitle.trim(),
      ...(descTrim ? { description: descTrim } : {}),
      /** Lot 2 — snapshot mini-site côté serveur à la création seulement. */
      ...(createOrganizerProfileId
        ? { organizerProfileId: createOrganizerProfileId }
        : {}),
      /** Lot 3 — instantané modèle (salle / mini-site), indépendant ensuite. */
      ...(createEventTemplateId
        ? { eventTemplateId: createEventTemplateId }
        : {}),
      /** Rétro-compat : anciens serveurs / legacy sans tableau `polls` */
      question: premier.question.trim(),
      type: premier.type,
      contestPrize: isContestEntryQuestion(premier.type)
        ? premier.contestPrize.trim() || null
        : null,
      contestWinnerCount: isContestEntryQuestion(premier.type)
        ? normalizeContestWinnerCount(premier.contestWinnerCount)
        : 1,
      options: premier.options.map((s) => s.trim()).filter(Boolean),
      leadTriggerOrder: isLeadLikeQuestionType(premier.type)
        ? Number(premier.leadTriggerOrder ?? 0)
        : 0,
      quizCorrectOrder: isQuizQuestion(premier.type)
        ? Number(premier.quizCorrectOrder ?? 0)
        : null,
      polls: questions.map((x, order) => ({
        question: x.question.trim(),
        description: normalizePollDescriptionClient(x.description),
        type: x.type,
        contestPrize: isContestEntryQuestion(x.type)
          ? x.contestPrize.trim() || null
          : null,
        contestWinnerCount: isContestEntryQuestion(x.type)
          ? normalizeContestWinnerCount(x.contestWinnerCount)
          : 1,
        order,
        options: x.options.map((s) => s.trim()).filter(Boolean),
        leadTriggerOrder: isLeadLikeQuestionType(x.type)
          ? Number(x.leadTriggerOrder ?? 0)
          : 0,
        quizCorrectOrder: isQuizQuestion(x.type)
          ? Number(x.quizCorrectOrder ?? 0)
          : null,
        ...(isLeadLikeQuestionType(x.type) && x.formDefinition
          ? {
              formTemplateKey: x.formTemplateKey || x.formDefinition.templateKey,
              formDefinition: x.formDefinition,
            }
          : {}),
      })),
    };

    try {
      const res = await adminFetch(`${apiBaseBrowser()}/polls`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const code = String(errBody?.error || "").trim();
        const serverMessage =
          typeof errBody?.message === "string" ? errBody.message.trim() : "";
        if (code === "EVENT_ALREADY_ACTIVE") {
          throw new Error(
            "Vous avez déjà un événement actif. Terminez-le avant d’en créer un nouveau.",
          );
        }
        throw new Error(serverMessage || code || `Erreur ${res.status}`);
      }
      const created = await res.json();
      const eventId = created.eventId;
      const slug = created.eventSlug;

      if (eventId) {
        /** Métas structurées via discover-meta (optionnelles si privé). */
        if (hasAnyStructuredInfo(structuredInfo)) {
          const built = buildDiscoverMetaPatchBody(structuredInfo);
          if (!built.ok) {
            throw new Error(
              `Événement créé, mais infos structurées invalides : ${built.error}`,
            );
          }
          const metaRes = await adminFetch(
            `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/discover-meta`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(built.body),
            },
          );
          if (!metaRes.ok) {
            const errBody = await metaRes.json().catch(() => ({}));
            throw new Error(
              errBody?.error ||
                errBody?.message ||
                "Événement créé, mais l’enregistrement des infos (date, ville, thèmes, profil) a échoué. Complétez-les dans Mes événements.",
            );
          }
        }

        /** Création toujours privée côté API ; publication = PATCH confirmé. */
        if (visibilityIntent === "public" && publicConfirmed === true) {
          const visRes = await adminFetch(
            `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/visibility`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                visibility: "public",
                confirmPublic: true,
              }),
            },
          );
          if (!visRes.ok) {
            const errBody = await visRes.json().catch(() => ({}));
            const serverMessage =
              typeof errBody?.message === "string"
                ? errBody.message.trim()
                : "";
            const code = String(errBody?.error || "").trim();
            throw new Error(
              serverMessage ||
                code ||
                "Événement créé en privé, mais la publication a échoué. Vous pourrez le rendre public depuis Mes événements.",
            );
          }
        }
        if (typeof window !== "undefined") {
          clearCreateEventDraft(window.localStorage);
        }
        const titre = eventTitle.trim();
        if (slug) {
          rememberMyEvent({ id: eventId, title: titre, slug });
        }
        router.replace(`/admin/event/${eventId}`);
        return;
      }
    } catch (err) {
      setError(err.message || "Échec de la création du sondage");
    } finally {
      setCreating(false);
      createLockRef.current = false;
    }
  }

  const discoverGaps = useMemo(
    () =>
      listCreatePublicDiscoverGaps({
        profiles: organizerProfiles,
        startsAtLocal: structuredInfo.startsAtLocal,
        primaryThemeId: structuredInfo.primaryThemeId,
        organizerProfileId: structuredInfo.organizerProfileId,
      }),
    [organizerProfiles, structuredInfo],
  );

  const stats = useMemo(() => summarizeQuestionTypes(questions), [questions]);
  const prepChecklist = useMemo(
    () =>
      buildCreateEventPrepChecklist({
        eventTitle,
        questions,
        visibilityIntent,
        publicConfirmed,
      }),
    [eventTitle, questions, visibilityIntent, publicConfirmed],
  );
  const eventTitlePreview = eventTitle.trim() || "Titre de l’événement";
  const activeQuestionIndex = Math.max(
    0,
    questions.findIndex((q) => q.id === openQuestionId),
  );
  const titleHasError = Boolean(fieldErrors?.eventTitle);

  function questionSummaryLine(item) {
    const meta = QUESTION_TYPE_META.find((t) => t.type === item.type);
    const filled = (item.options || []).filter((o) => String(o).trim()).length;
    const label = meta?.label || item.type;
    const qText = item.question.trim();
    return `${label} · ${filled} réponse(s)${qText ? ` · ${qText.slice(0, 42)}${qText.length > 42 ? "…" : ""}` : ""}`;
  }

  function eventInfoSummaryLine() {
    const title = eventTitle.trim() || "Sans titre";
    const vis = visibilityIntent === "public" ? "Public" : "Privé";
    const date = formatDatetimeLocalFr(structuredInfo?.startsAtLocal);
    const city = String(structuredInfo?.city || "").trim();
    const parts = [title, vis];
    if (date) parts.push(date);
    if (city) parts.push(city);
    return parts.join(" · ");
  }

  return (
    <main className="admin-create-page">
      <div className="admin-create-shell">
        <AdminPageHeader
          title="Créer un événement"
          subtitle="Préparez vos questions, structurez le vote et lancez votre régie en quelques secondes."
          breadcrumbs={
            <Link
              href="/admin/events"
              className="admin-create-back"
            >
              ← Mes événements
            </Link>
          }
        />

        {draftBanner ? (
          <div className="admin-draft-banner" role="status">
            <p>
              Brouillon récupéré automatiquement. Vous pouvez continuer ou
              repartir de zéro.
            </p>
            <div className="admin-draft-actions">
              <button
                type="button"
                className="admin-draft-continue"
                onClick={() => setDraftBanner(false)}
              >
                Continuer
              </button>
              <button type="button" style={btnGhost} onClick={resetFormToBlank}>
                Repartir de zéro
              </button>
            </div>
          </div>
        ) : null}

        <div
          className="admin-mobile-tabs"
          role="tablist"
          aria-label="Formulaire ou aperçu"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === "form"}
            className={mobilePanel === "form" ? "active" : ""}
            onClick={() => setMobilePanel("form")}
          >
            Formulaire
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePanel === "preview"}
            className={mobilePanel === "preview" ? "active" : ""}
            onClick={() => setMobilePanel("preview")}
          >
            Aperçu
          </button>
        </div>

        <div
          className="admin-create-grid"
          data-mobile-panel={mobilePanel}
        >
          <form
            id="create-event-form"
            className="admin-create-form"
            onSubmit={handleCreatePoll}
          >
            <section
              className="admin-section-card admin-section-card--organizer-template"
              data-testid="create-event-organizer-template"
            >
              <h2
                className="admin-section-title"
                style={{ marginBottom: "0.35rem" }}
              >
                Organisateur et modèle d’événement
              </h2>
              <EventOrganizerTemplateFields
                organizerProfileId={structuredInfo?.organizerProfileId || ""}
                onOrganizerProfileChange={(nextOrg) => {
                  setStructuredInfo((prev) => ({
                    ...(prev || {}),
                    organizerProfileId: nextOrg,
                  }));
                }}
                profiles={organizerProfiles}
                templates={eventTemplates}
                eventTemplateId={eventTemplateId}
                onEventTemplateChange={setEventTemplateId}
                disabled={creating}
                idPrefix="create-org-tpl"
              />
            </section>

            <section
              className={`admin-section-card admin-section-card--event-info ${eventInfoOpen ? "is-open" : "is-collapsed"}`}
              data-testid="create-event-info"
            >
              <div className="admin-event-info-top">
                <button
                  type="button"
                  className="admin-event-info-toggle"
                  aria-expanded={eventInfoOpen}
                  disabled={creating}
                  onClick={() => setEventInfoOpen((v) => !v)}
                  data-testid="create-event-info-toggle"
                >
                  <span className="admin-event-info-toggle-row">
                    <span className="admin-section-title admin-event-info-title">
                      Informations événement
                    </span>
                    <span className="admin-event-info-chevron" aria-hidden>
                      {eventInfoOpen ? "▾" : "▸"}
                    </span>
                  </span>
                  {!eventInfoOpen ? (
                    <span className="admin-event-info-summary">
                      {eventInfoSummaryLine()}
                    </span>
                  ) : null}
                </button>
              </div>
              <div
                className="admin-event-info-body"
                hidden={!eventInfoOpen}
                data-testid="create-event-info-body"
              >
              <label className="admin-label" htmlFor="event-title">
                Titre de l’événement
              </label>
              <input
                id="event-title"
                ref={titleInputRef}
                type="text"
                value={eventTitle}
                onChange={(ev) => {
                  setEventTitle(ev.target.value);
                  if (fieldErrors?.eventTitle) {
                    setFieldErrors((fe) => {
                      const next = { ...fe };
                      delete next.eventTitle;
                      return next;
                    });
                  }
                }}
                placeholder="Ex. Soirée partenaires Q2"
                disabled={creating}
                aria-invalid={titleHasError ? "true" : undefined}
                style={{
                  ...(titleHasError ? inputErrorStyle : inputStyle),
                  marginBottom: titleHasError ? "0.35rem" : "0.95rem",
                }}
              />
              {titleHasError ? (
                <p className="admin-field-error" role="alert">
                  {fieldErrors.eventTitle}
                </p>
              ) : null}

              <label className="admin-label" htmlFor="event-desc">
                Description (optionnelle)
              </label>
              <textarea
                id="event-desc"
                value={eventDescription}
                onChange={(ev) => setEventDescription(ev.target.value)}
                placeholder="Contexte, infos utiles, message d’introduction..."
                disabled={creating}
                rows={3}
                maxLength={2000}
                style={{
                  ...inputStyle,
                  minHeight: "4rem",
                  resize: "vertical",
                  fontFamily: "inherit",
                  marginBottom: "1rem",
                }}
              />

              <fieldset
                className="admin-visibility-fieldset"
                disabled={creating}
                style={{
                  margin: 0,
                  padding: 0,
                  border: "none",
                  minWidth: 0,
                }}
              >
                <legend className="admin-label" style={{ padding: 0 }}>
                  Visibilité de votre événement
                </legend>
                <p
                  style={{
                    margin: "0 0 0.65rem",
                    fontSize: "0.8rem",
                    color: "#64748b",
                    lineHeight: 1.4,
                  }}
                >
                  Choisissez comment vous souhaitez partager votre événement avec
                  votre public.
                </p>
                <div
                  role="radiogroup"
                  aria-label="Visibilité de votre événement"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "0.55rem",
                    marginBottom: "0.55rem",
                  }}
                >
                  {[
                    {
                      value: "public",
                      label: "Public",
                      recommended: true,
                      help: "Donnez plus de visibilité à votre événement et permettez au public de le découvrir dans l’annuaire AVOTE.",
                      icon: "globe",
                    },
                    {
                      value: "private",
                      label: "Privé",
                      recommended: false,
                      help: "Votre événement n’apparaît pas dans l’annuaire. Partagez-le uniquement avec votre public grâce au lien ou au QR code.",
                      icon: "lock",
                    },
                  ].map((opt) => {
                    const selected = visibilityIntent === opt.value;
                    return (
                      <label
                        key={opt.value}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.35rem",
                          flex: "1 1 160px",
                          minWidth: "min(100%, 160px)",
                          maxWidth: "100%",
                          padding: "0.7rem 0.8rem",
                          borderRadius: "10px",
                          border: selected
                            ? "1.5px solid #7c3aed"
                            : "1px solid #e9e0ff",
                          background: selected ? "#f5f3ff" : "#fff",
                          boxShadow: selected
                            ? "0 0 0 3px rgba(124, 58, 237, 0.12)"
                            : "none",
                          cursor: creating ? "not-allowed" : "pointer",
                        }}
                      >
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.45rem",
                            fontWeight: 750,
                            fontSize: "0.9rem",
                            color: "#0f172a",
                          }}
                        >
                          <input
                            type="radio"
                            name="create-visibility"
                            value={opt.value}
                            checked={selected}
                            disabled={creating}
                            onChange={() => {
                              setVisibilityIntent(
                                /** @type {"private" | "public"} */ (
                                  opt.value
                                ),
                              );
                              if (opt.value !== "public") {
                                setPublicConfirmed(false);
                              }
                              if (fieldErrors?.publicConfirmed) {
                                setFieldErrors((fe) => {
                                  const next = { ...fe };
                                  delete next.publicConfirmed;
                                  return next;
                                });
                              }
                            }}
                          />
                          <span
                            aria-hidden
                            style={{
                              display: "inline-flex",
                              color: selected ? "#7c3aed" : "#64748b",
                              flexShrink: 0,
                            }}
                          >
                            {opt.icon === "globe" ? (
                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <circle cx="12" cy="12" r="10" />
                                <path d="M2 12h20" />
                                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                              </svg>
                            ) : (
                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <rect
                                  x="3"
                                  y="11"
                                  width="18"
                                  height="11"
                                  rx="2"
                                  ry="2"
                                />
                                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                              </svg>
                            )}
                          </span>
                          {opt.label}
                          {opt.recommended ? (
                            <span
                              style={{
                                marginLeft: "0.1rem",
                                fontSize: "0.65rem",
                                fontWeight: 800,
                                letterSpacing: "0.04em",
                                textTransform: "uppercase",
                                color: "#7c3aed",
                                background: "rgba(124, 58, 237, 0.1)",
                                borderRadius: "999px",
                                padding: "0.12rem 0.45rem",
                              }}
                            >
                              Recommandé
                            </span>
                          ) : null}
                        </span>
                        <span
                          style={{
                            fontSize: "0.72rem",
                            color: "#64748b",
                            lineHeight: 1.4,
                            paddingLeft: "1.35rem",
                          }}
                        >
                          {opt.help}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <p
                  style={{
                    margin: "0 0 0.65rem",
                    fontSize: "0.72rem",
                    color: "#64748b",
                    lineHeight: 1.4,
                  }}
                >
                  La publication dans l’annuaire nécessite une date de début, un
                  thème principal, un profil organisateur public et votre
                  confirmation.
                </p>

                {visibilityIntent === "public" ? (
                  <div
                    id="create-public-confirm-block"
                    data-testid="create-public-confirm-block"
                    aria-invalid={
                      fieldErrors?.publicConfirmed ? "true" : undefined
                    }
                    style={{
                      marginTop: "0.35rem",
                      padding: "0.75rem 0.85rem",
                      borderRadius: "10px",
                      border: fieldErrors?.publicConfirmed
                        ? "1.5px solid #f87171"
                        : "1px solid #e2e8f0",
                      background: fieldErrors?.publicConfirmed
                        ? "rgba(254, 242, 242, 0.95)"
                        : "#f8fafc",
                      boxShadow: fieldErrors?.publicConfirmed
                        ? "0 0 0 3px rgba(248, 113, 113, 0.18)"
                        : "none",
                    }}
                  >
                    <p
                      style={{
                        margin: "0 0 0.45rem",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        color: fieldErrors?.publicConfirmed
                          ? "#991b1b"
                          : "#0f172a",
                      }}
                    >
                      Avant de rendre public
                    </p>
                    <ul
                      style={{
                        margin: "0 0 0.65rem",
                        paddingLeft: "1.1rem",
                        color: "#475569",
                        fontSize: "0.8rem",
                        lineHeight: 1.45,
                      }}
                    >
                      {PUBLISH_PUBLIC_WARNING_LINES.map((line) => (
                        <li key={line} style={{ marginBottom: "0.28rem" }}>
                          {line}
                        </li>
                      ))}
                    </ul>
                    {discoverGaps.length > 0 ? (
                      <div
                        style={{
                          marginBottom: "0.65rem",
                          padding: "0.55rem 0.65rem",
                          borderRadius: "8px",
                          border: "1px solid rgba(245, 158, 11, 0.45)",
                          background: "rgba(255, 251, 235, 0.9)",
                        }}
                      >
                        <p
                          style={{
                            margin: "0 0 0.35rem",
                            fontSize: "0.78rem",
                            fontWeight: 750,
                            color: "#92400e",
                          }}
                        >
                          Pour apparaître dans « Les événements », il manque
                          encore :
                        </p>
                        <ul
                          style={{
                            margin: 0,
                            paddingLeft: "1.05rem",
                            fontSize: "0.76rem",
                            color: "#78350f",
                            lineHeight: 1.4,
                          }}
                        >
                          {discoverGaps.map((gap) => (
                            <li key={gap} style={{ marginBottom: "0.2rem" }}>
                              {gap}
                            </li>
                          ))}
                        </ul>
                        <p
                          style={{
                            margin: "0.4rem 0 0",
                            fontSize: "0.72rem",
                            color: "#92400e",
                          }}
                        >
                          Vous pourrez compléter ces infos après création. La
                          publication seule ne contourne pas ces conditions
                          Discover.
                        </p>
                      </div>
                    ) : null}
                    <label
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "0.5rem",
                        fontSize: "0.84rem",
                        color: "#0f172a",
                        fontWeight: 650,
                        cursor: creating ? "not-allowed" : "pointer",
                      }}
                    >
                      <input
                        id="create-public-confirm-checkbox"
                        type="checkbox"
                        checked={publicConfirmed}
                        disabled={creating}
                        aria-invalid={
                          fieldErrors?.publicConfirmed ? "true" : undefined
                        }
                        aria-describedby={
                          fieldErrors?.publicConfirmed
                            ? "create-public-confirm-error"
                            : undefined
                        }
                        onChange={(ev) => {
                          setPublicConfirmed(ev.target.checked);
                          if (fieldErrors?.publicConfirmed) {
                            setFieldErrors((fe) => {
                              const next = { ...fe };
                              delete next.publicConfirmed;
                              return next;
                            });
                            setFormError(null);
                          }
                        }}
                        style={{ marginTop: "0.15rem" }}
                      />
                      <span>
                        Je confirme vouloir publier cet événement (même
                        confirmation que « Rendre public » sur Mes événements).
                      </span>
                    </label>
                    {fieldErrors?.publicConfirmed ? (
                      <p
                        id="create-public-confirm-error"
                        className="admin-field-error"
                        role="alert"
                        style={{ marginTop: "0.45rem", marginBottom: 0 }}
                      >
                        {String(fieldErrors.publicConfirmed)}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </fieldset>

              <div
                style={{
                  marginTop: "1.1rem",
                  paddingTop: "0.95rem",
                  borderTop: "1px solid #e2e8f0",
                }}
              >
                <h3
                  className="admin-section-title"
                  style={{ fontSize: "0.95rem", marginBottom: "0.35rem" }}
                >
                  Informations structurées
                </h3>
                <p
                  style={{
                    margin: "0 0 0.65rem",
                    fontSize: "0.78rem",
                    color: "#64748b",
                    lineHeight: 1.4,
                  }}
                >
                  Facultatives si l’événement reste privé. Pour un événement
                  public dans « Les événements » : date de début, thème
                  principal et profil organisateur public.
                </p>
                <EventStructuredInfoFields
                  value={structuredInfo}
                  onChange={setStructuredInfo}
                  themes={discoverThemes}
                  profiles={organizerProfiles}
                  includeOrganizerTemplate={false}
                  disabled={creating}
                  idPrefix="create-ev-meta"
                />
              </div>
              </div>
            </section>

            <section
              className="admin-section-card admin-section-card--questions"
              data-testid="create-event-questions"
            >
              <div className="admin-questions-head">
                <div>
                  <p className="admin-questions-essential">
                    Essentiel pour le live
                  </p>
                  <h2 className="admin-section-title">Questions</h2>
                  <p className="admin-section-sub">
                    Préparez au moins une question (2 réponses min.). Une
                    question ouverte à la fois ; l’ordre = ordre du vote. Le
                    MODE TEST permet de tout répéter gratuitement après
                    création.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={creating}
                  onClick={ajouterQuestion}
                  className="admin-add-question"
                >
                  + Ajouter une question
                </button>
              </div>

              <div className="admin-question-list">
                {questions.map((item, indexQ) => {
                  const isOpen = openQuestionId === item.id;
                  const qErr = fieldErrors?.questions?.[item.id] || {};
                  const hasQErr = Object.keys(qErr).length > 0;
                  return (
                    <article
                      key={item.id}
                      ref={(el) => {
                        questionCardRefs.current[item.id] = el;
                      }}
                      className={`admin-question-card ${isOpen ? "is-open" : "is-collapsed"} ${hasQErr ? "has-error" : ""}`}
                      data-question-id={item.id}
                    >
                      <div className="admin-question-top">
                        <button
                          type="button"
                          className="admin-question-toggle"
                          aria-expanded={isOpen}
                          disabled={creating}
                          onClick={() =>
                            setOpenQuestionId(isOpen ? null : item.id)
                          }
                        >
                          <span className="admin-question-title">
                            Question {indexQ + 1}
                            {hasQErr ? (
                              <span className="admin-q-error-dot" aria-hidden>
                                !
                              </span>
                            ) : null}
                          </span>
                          {!isOpen ? (
                            <span className="admin-question-summary">
                              {questionSummaryLine(item)}
                            </span>
                          ) : null}
                        </button>
                        <div className="admin-question-toolbar">
                          <button
                            type="button"
                            className="admin-q-tool"
                            disabled={creating || indexQ === 0}
                            onClick={() => deplacerQuestion(item.id, "up")}
                            title="Monter"
                            aria-label={`Monter la question ${indexQ + 1}`}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="admin-q-tool"
                            disabled={
                              creating || indexQ === questions.length - 1
                            }
                            onClick={() => deplacerQuestion(item.id, "down")}
                            title="Descendre"
                            aria-label={`Descendre la question ${indexQ + 1}`}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="admin-q-tool"
                            disabled={creating}
                            onClick={() => dupliquerQuestion(item.id)}
                          >
                            Dupliquer
                          </button>
                          <button
                            type="button"
                            disabled={creating || questions.length <= 1}
                            onClick={() => retirerQuestion(item.id)}
                            className="admin-remove-question"
                          >
                            Supprimer
                          </button>
                        </div>
                      </div>

                      {isOpen ? (
                        <div className="admin-question-body">
                          <label
                            className="admin-label"
                            htmlFor={`q-text-${item.id}`}
                          >
                            Texte de la question
                          </label>
                          <input
                            id={`q-text-${item.id}`}
                            type="text"
                            value={item.question}
                            onChange={(ev) =>
                              majTexteQuestion(item.id, ev.target.value)
                            }
                            placeholder="Ex. Qui va marquer le prochain but ?"
                            disabled={creating}
                            aria-invalid={qErr.question ? "true" : undefined}
                            style={{
                              ...(qErr.question ? inputErrorStyle : inputStyle),
                              marginBottom: qErr.question
                                ? "0.35rem"
                                : "0.35rem",
                            }}
                          />
                          {qErr.question ? (
                            <p className="admin-field-error" role="alert">
                              {qErr.question}
                            </p>
                          ) : (
                            <p
                              style={{
                                margin: "0 0 0.35rem",
                                fontSize: "0.78rem",
                                color: "#64748b",
                                fontWeight: 500,
                                lineHeight: 1.4,
                              }}
                            >
                              Écrivez une vraie question pour vos participants — évitez les textes de démo du type « Placeholder ».
                            </p>
                          )}

                          <PollDescriptionField
                            id={`q-desc-${item.id}`}
                            value={
                              typeof item.description === "string"
                                ? item.description
                                : ""
                            }
                            onChange={(next) =>
                              majQuestion(item.id, { description: next })
                            }
                            disabled={creating}
                            error={qErr.description || null}
                          />

                          <div className="admin-question-separator" />

                          <fieldset
                            style={{
                              border: "none",
                              padding: 0,
                              margin: "0 0 0.9rem 0",
                            }}
                          >
                            <legend
                              className="admin-label"
                              style={{ marginBottom: "0.5rem" }}
                            >
                              Type de vote
                            </legend>
                            <div className="admin-type-grid">
                              {QUESTION_TYPE_META.map((meta) => {
                                const checked = item.type === meta.type;
                                return (
                                  <label
                                    key={meta.type}
                                    className={`admin-type-card ${checked ? "is-selected" : ""}`}
                                  >
                                    <input
                                      type="radio"
                                      name={`pollType-${item.id}`}
                                      checked={checked}
                                      disabled={creating}
                                      onChange={() =>
                                        majTypeQuestion(item.id, meta.type)
                                      }
                                    />
                                    <span className="admin-type-card-label">
                                      <span
                                        className="admin-type-card-icon"
                                        aria-hidden
                                      >
                                        <QuestionTypeIcon type={meta.type} />
                                      </span>
                                      {meta.label}
                                    </span>
                                    <span className="admin-type-card-help">
                                      {meta.help}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </fieldset>

                          {isContestEntryQuestion(item.type) ? (
                            <div style={{ marginBottom: "0.9rem" }}>
                              <label
                                className="admin-label"
                                htmlFor={`q-prize-${item.id}`}
                              >
                                Lot à gagner
                              </label>
                              <input
                                id={`q-prize-${item.id}`}
                                type="text"
                                value={item.contestPrize || ""}
                                onChange={(ev) =>
                                  majContestPrize(item.id, ev.target.value)
                                }
                                placeholder={CONTEST_PRIZE_PLACEHOLDER}
                                disabled={creating}
                                aria-invalid={
                                  qErr.contestPrize ? "true" : undefined
                                }
                                style={{
                                  ...(qErr.contestPrize
                                    ? inputErrorStyle
                                    : inputStyle),
                                  marginBottom: "0.45rem",
                                }}
                              />
                              {qErr.contestPrize ||
                              !(item.contestPrize || "").trim() ? (
                                <p
                                  className={
                                    qErr.contestPrize
                                      ? "admin-field-error"
                                      : undefined
                                  }
                                  style={
                                    qErr.contestPrize
                                      ? undefined
                                      : {
                                          margin: 0,
                                          fontSize: "0.86rem",
                                          color: "#b45309",
                                        }
                                  }
                                  role={qErr.contestPrize ? "alert" : undefined}
                                >
                                  {qErr.contestPrize ||
                                    "Précisez le lot à gagner pour rendre le concours clair pour les participants."}
                                </p>
                              ) : null}
                              <div style={{ marginTop: "0.65rem" }}>
                                <label
                                  className="admin-label"
                                  htmlFor={`q-winner-count-${item.id}`}
                                >
                                  Nombre de gagnants
                                </label>
                                <input
                                  id={`q-winner-count-${item.id}`}
                                  type="number"
                                  min={1}
                                  step={1}
                                  value={normalizeContestWinnerCount(
                                    item.contestWinnerCount,
                                  )}
                                  onChange={(ev) =>
                                    majContestWinnerCount(
                                      item.id,
                                      ev.target.value,
                                    )
                                  }
                                  disabled={creating}
                                  style={{
                                    ...inputStyle,
                                    marginBottom: "0.32rem",
                                  }}
                                />
                                <p
                                  style={{
                                    margin: 0,
                                    fontSize: "0.8rem",
                                    color: "#64748b",
                                  }}
                                >
                                  Nombre total de gagnants à tirer pour ce
                                  concours.
                                </p>
                              </div>
                            </div>
                          ) : null}

                          <div className="admin-question-separator" />

                          <p
                            className="admin-label"
                            style={{ marginBottom: "0.45rem" }}
                          >
                            Réponses
                          </p>
                          <ul className="admin-options-list">
                            {item.options.map((value, indexOpt) => (
                              <li
                                key={`${item.id}-opt-${indexOpt}`}
                                className="admin-option-row"
                              >
                                <span
                                  className={`admin-option-indicator ${
                                    item.type === "MULTIPLE_CHOICE"
                                      ? "checkbox"
                                      : "radio"
                                  }`}
                                  aria-hidden
                                />
                                <input
                                  type="text"
                                  value={value}
                                  onChange={(ev) =>
                                    majOption(
                                      item.id,
                                      indexOpt,
                                      ev.target.value,
                                    )
                                  }
                                  placeholder={`Option ${indexOpt + 1}`}
                                  disabled={
                                    creating || item.type === "CONTEST_ENTRY"
                                  }
                                  className="admin-option-input"
                                />
                                <button
                                  type="button"
                                  disabled={
                                    creating ||
                                    item.options.length <= 2 ||
                                    item.type === "CONTEST_ENTRY"
                                  }
                                  onClick={() =>
                                    retirerOption(item.id, indexOpt)
                                  }
                                  className="admin-option-remove"
                                >
                                  Supprimer
                                </button>
                              </li>
                            ))}
                          </ul>
                          {qErr.options ? (
                            <p className="admin-field-error" role="alert">
                              {qErr.options}
                            </p>
                          ) : null}

                          {isLeadLikeQuestionType(item.type) ? (
                            <>
                              <div className="admin-lead-config">
                                <label
                                  htmlFor={`lead-trigger-${item.id}`}
                                  className="admin-label"
                                >
                                  Option déclencheuse du formulaire
                                </label>
                                <select
                                  id={`lead-trigger-${item.id}`}
                                  value={Math.min(
                                    Math.max(
                                      0,
                                      Number(item.leadTriggerOrder ?? 0),
                                    ),
                                    Math.max(0, item.options.length - 1),
                                  )}
                                  onChange={(ev) =>
                                    majLeadTriggerOrder(
                                      item.id,
                                      Number(ev.target.value),
                                    )
                                  }
                                  disabled={creating}
                                  style={{
                                    ...inputStyle,
                                    padding: "0.45rem 0.6rem",
                                  }}
                                >
                                  {item.options.map((opt, idx) => (
                                    <option
                                      key={`${item.id}-lead-trigger-${idx}`}
                                      value={idx}
                                    >
                                      {opt.trim() || `Option ${idx + 1}`}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <FormBuilderPanel
                                pollKind={
                                  item.type === "CONTEST_ENTRY"
                                    ? "CONTEST_ENTRY"
                                    : "LEAD"
                                }
                                formTemplateKey={item.formTemplateKey}
                                formDefinition={item.formDefinition}
                                disabled={creating}
                                error={qErr.formDefinition || null}
                                onChange={(next) =>
                                  majFormBuilder(item.id, next)
                                }
                              />
                            </>
                          ) : null}
                          {isQuizQuestion(item.type) ? (
                            <div className="admin-lead-config">
                              <label
                                htmlFor={`quiz-correct-${item.id}`}
                                className="admin-label"
                              >
                                Bonne réponse
                              </label>
                              <select
                                id={`quiz-correct-${item.id}`}
                                value={Math.min(
                                  Math.max(
                                    0,
                                    Number(item.quizCorrectOrder ?? 0),
                                  ),
                                  Math.max(0, item.options.length - 1),
                                )}
                                onChange={(ev) =>
                                  majQuestion(item.id, {
                                    quizCorrectOrder: Number(ev.target.value),
                                  })
                                }
                                disabled={creating}
                                aria-invalid={
                                  qErr.quizCorrectOrder ? "true" : undefined
                                }
                                style={{
                                  ...(qErr.quizCorrectOrder
                                    ? inputErrorStyle
                                    : inputStyle),
                                  padding: "0.45rem 0.6rem",
                                }}
                              >
                                {item.options.map((opt, idx) => (
                                  <option
                                    key={`${item.id}-quiz-correct-${idx}`}
                                    value={idx}
                                  >
                                    {opt.trim() || `Option ${idx + 1}`}
                                  </option>
                                ))}
                              </select>
                              {qErr.quizCorrectOrder ? (
                                <p className="admin-field-error" role="alert">
                                  {qErr.quizCorrectOrder}
                                </p>
                              ) : null}
                            </div>
                          ) : null}

                          <div className="admin-option-actions">
                            <button
                              type="button"
                              disabled={
                                creating || item.type === "CONTEST_ENTRY"
                              }
                              onClick={() => ajouterOption(item.id)}
                              className="admin-option-add-btn"
                            >
                              {item.type === "CONTEST_ENTRY"
                                ? "Options fixées à Oui / Non"
                                : "Ajouter une option"}
                            </button>
                            <button
                              type="button"
                              disabled={
                                creating || item.type === "CONTEST_ENTRY"
                              }
                              onClick={() =>
                                basculerPanneauImportMasse(item.id)
                              }
                              className="admin-bulk-btn"
                            >
                              {importMasseQuestionId === item.id
                                ? "Fermer l’import en masse"
                                : "Ajouter en masse"}
                            </button>
                          </div>

                          {importMasseQuestionId === item.id ? (
                            <div className="admin-bulk-panel">
                              <p>
                                Collez une réponse par ligne. Les lignes vides et
                                doublons sont ignorés.
                              </p>
                              <textarea
                                value={importMasseTexte}
                                onChange={(ev) =>
                                  setImportMasseTexte(ev.target.value)
                                }
                                disabled={creating}
                                rows={6}
                                placeholder={"Mbappé\nDembélé\nVitinha"}
                                style={{
                                  ...inputStyle,
                                  display: "block",
                                  width: "100%",
                                  minHeight: "7rem",
                                  resize: "vertical",
                                  fontFamily: "inherit",
                                  marginBottom: "0.65rem",
                                }}
                              />
                              <div className="admin-bulk-actions">
                                <button
                                  type="button"
                                  disabled={creating}
                                  onClick={() =>
                                    importerOptionsEnMasse(item.id)
                                  }
                                  className="admin-bulk-import"
                                >
                                  Importer
                                </button>
                                <button
                                  type="button"
                                  disabled={creating}
                                  onClick={() => setImportMasseQuestionId(null)}
                                  style={btnGhost}
                                >
                                  Annuler
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>

              <div className="admin-questions-footer">
                <button
                  type="button"
                  disabled={creating}
                  onClick={ajouterQuestion}
                  className="admin-add-question"
                >
                  + Ajouter une question
                </button>
              </div>
            </section>

            {formError ? (
              <p
                className="admin-alert-error"
                role="alert"
                data-testid="create-event-form-error"
              >
                {formError}
              </p>
            ) : null}

            {error ? (
              <p className="admin-alert-error" role="alert">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={creating}
              className="admin-create-cta mobile"
            >
              {creating ? "Création en cours…" : "Créer l’événement"}
            </button>

            <p className="admin-footnote">
              {CREATE_EVENT_AFTER_FOOTNOTE} Vous pourrez activer la page de
              l’événement plus tard. Retrouvez vos événements dans{" "}
              <Link
                href="/admin/events"
                className="admin-create-inline-link"
              >
                Mes événements
              </Link>
              .
            </p>
            <p
              style={{
                margin: "0.35rem 0 0",
                fontSize: "0.78rem",
                color: "#64748b",
                lineHeight: 1.4,
              }}
            >
              {EVENT_PAGE_ROLE_HINT}
            </p>
          </form>

          <aside className="admin-side-panel">
            <div className="admin-side-sticky">
              <CreateEventPrepChecklist items={prepChecklist} />

              <section className="admin-side-card">
                <p className="admin-side-kicker">Résumé</p>
                <h3>{eventTitlePreview}</h3>
                <ul>
                  <li>{stats.totalQuestions} question(s)</li>
                  <li>{stats.totalOptions} option(s) au total</li>
                  <li>{stats.single} en choix unique</li>
                  <li>{stats.multiple} en choix multiples</li>
                  <li>{stats.quiz} quiz</li>
                  <li>
                    {stats.lead}{" "}
                    {stats.lead > 1
                      ? "formulaires de contact"
                      : "formulaire de contact"}
                  </li>
                  <li>{stats.contest} concours</li>
                </ul>
              </section>

              <section className="admin-side-card">
                <EventLivePreview
                  title={eventTitle}
                  questions={questions}
                  activeQuestionIndex={
                    activeQuestionIndex >= 0 ? activeQuestionIndex : 0
                  }
                />
              </section>

              <section className="admin-side-card">
                <p className="admin-side-kicker">Ce qui sera créé</p>
                <p className="admin-side-text">
                  Un événement en MODE TEST, des questions prêtes pour la régie,
                  et un accès salle / écran. {NEW_USER_FREE_LIVE_LINE} La page de
                  l’événement reste optionnelle.
                </p>
              </section>

              {formError ? (
                <p
                  className="admin-alert-error"
                  role="alert"
                  data-testid="create-event-form-error-desktop"
                  style={{ marginBottom: 0 }}
                >
                  {formError}
                </p>
              ) : null}

              <button
                type="submit"
                form="create-event-form"
                disabled={creating}
                className="admin-create-cta desktop"
              >
                {creating ? "Création en cours…" : "Créer l’événement"}
              </button>
            </div>
          </aside>
        </div>
      </div>

      <style>{`
        .admin-create-page {
          min-height: 100vh;
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
          box-sizing: border-box;
          background:
            radial-gradient(1200px 480px at 8% -10%, rgba(124, 58, 237, 0.10), transparent 60%),
            radial-gradient(900px 420px at 100% 0%, rgba(139, 92, 246, 0.08), transparent 55%),
            linear-gradient(180deg, #faf8ff 0%, #f8fafc 42%, #f1f5f9 100%);
          font-family: "Segoe UI", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif;
          line-height: 1.5;
          color: #0f172a;
        }
        .admin-create-shell {
          width: 100%;
          max-width: ${adminContentMaxWidth("workspace")};
          margin: 0 auto;
          padding: ${ADMIN_CONTENT_PADDING};
          box-sizing: border-box;
        }
        .admin-create-back {
          color: #64748b;
          font-weight: 600;
          text-decoration: none;
          font-size: 0.88rem;
        }
        .admin-create-back:hover { color: ${AVOTE_ACCENT}; text-decoration: underline; }
        .admin-create-inline-link {
          color: ${AVOTE_ACCENT};
          font-weight: 700;
        }
        .admin-draft-banner {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin-bottom: 0.85rem;
          padding: 0.85rem 1rem;
          border-radius: 12px;
          border: 1px solid #e9e0ff;
          background: #f5f3ff;
        }
        .admin-draft-banner p {
          margin: 0;
          font-size: 0.9rem;
          font-weight: 600;
          color: #4c1d95;
        }
        .admin-draft-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .admin-draft-continue {
          min-height: 36px;
          padding: 0.45rem 0.85rem;
          border-radius: 8px;
          border: 1px solid #c4b5fd;
          background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
          color: #fff;
          font-weight: 700;
          cursor: pointer;
        }
        .admin-mobile-tabs {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.4rem;
          margin-bottom: 0.75rem;
        }
        .admin-mobile-tabs button {
          min-height: 42px;
          border-radius: 10px;
          border: 1px solid #e9e0ff;
          background: #fff;
          color: #475569;
          font-weight: 700;
          font-size: 0.9rem;
          cursor: pointer;
        }
        .admin-mobile-tabs button.active {
          border-color: #c4b5fd;
          background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
          color: #fff;
        }
        .admin-create-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 0.75rem;
        }
        .admin-create-form {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .admin-create-grid[data-mobile-panel="form"] .admin-side-panel {
          display: none;
        }
        .admin-create-grid[data-mobile-panel="preview"] .admin-create-form {
          display: none;
        }
        .admin-section-card {
          border-radius: 16px;
          border: 1px solid #e9e0ff;
          background: #fff;
          padding: 1rem;
          box-shadow: 0 2px 10px rgba(124, 58, 237, 0.05);
        }
        .admin-section-card--event-info.is-collapsed {
          padding: 0.75rem 1rem;
        }
        .admin-event-info-top {
          display: flex;
          align-items: flex-start;
          gap: 0.45rem;
          margin-bottom: 0;
        }
        .admin-section-card--event-info.is-open .admin-event-info-top {
          margin-bottom: 0.75rem;
        }
        .admin-event-info-toggle {
          flex: 1;
          min-width: 0;
          text-align: left;
          border: none;
          background: transparent;
          padding: 0;
          cursor: pointer;
          display: grid;
          gap: 0.2rem;
        }
        .admin-event-info-toggle:disabled {
          cursor: not-allowed;
          opacity: 0.7;
        }
        .admin-event-info-toggle-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.45rem;
        }
        .admin-event-info-title {
          margin: 0;
        }
        .admin-event-info-summary {
          font-size: 0.8rem;
          color: #64748b;
          font-weight: 500;
          line-height: 1.35;
        }
        .admin-event-info-chevron {
          flex-shrink: 0;
          color: #7c3aed;
          font-size: 0.95rem;
          line-height: 1.4;
        }
        .admin-section-card--questions {
          border-color: #ddd6fe;
          box-shadow: 0 2px 12px rgba(124, 58, 237, 0.08);
        }
        .admin-questions-essential {
          margin: 0 0 0.28rem;
          display: inline-flex;
          align-items: center;
          padding: 0.18rem 0.5rem;
          border-radius: 999px;
          border: 1px solid #ddd6fe;
          background: #f5f3ff;
          color: #6d28d9;
          font-size: 0.68rem;
          font-weight: 800;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }
        .admin-section-title {
          margin: 0 0 0.65rem;
          font-size: 1.02rem;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #0f172a;
        }
        .admin-section-card--questions .admin-section-title {
          margin-bottom: 0.35rem;
        }
        .admin-section-sub {
          margin: 0.1rem 0 0;
          color: #64748b;
          font-size: 0.88rem;
        }
        .admin-label {
          display: block;
          font-size: 0.85rem;
          font-weight: 700;
          color: #334155;
          margin-bottom: 0.35rem;
        }
        .admin-field-error {
          margin: 0 0 0.75rem;
          font-size: 0.82rem;
          font-weight: 600;
          color: #b91c1c;
        }
        .admin-questions-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 0.65rem 0.8rem;
          margin-bottom: 0.75rem;
        }
        .admin-add-question {
          min-height: 40px;
          padding: 0.58rem 0.95rem;
          border-radius: 10px;
          border: 1px solid #c4b5fd;
          background: #f5f3ff;
          color: #6d28d9;
          font-weight: 700;
          cursor: pointer;
          transition: background-color .16s ease, border-color .16s ease, color .16s ease;
        }
        .admin-add-question:hover {
          background: #ede9fe;
          border-color: #a78bfa;
        }
        .admin-question-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .admin-question-card {
          border: 1px solid #e9e0ff;
          border-radius: 14px;
          padding: 0.9rem;
          background: linear-gradient(180deg, #ffffff 0%, #faf8ff 100%);
        }
        .admin-question-card.has-error {
          border-color: #fca5a5;
        }
        .admin-question-card.is-collapsed {
          padding: 0.7rem 0.85rem;
        }
        .admin-question-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.5rem;
          margin-bottom: 0;
          flex-wrap: wrap;
        }
        .admin-question-card.is-open .admin-question-top {
          margin-bottom: 0.65rem;
        }
        .admin-question-toggle {
          flex: 1;
          min-width: 0;
          text-align: left;
          border: none;
          background: transparent;
          padding: 0;
          cursor: pointer;
          display: grid;
          gap: 0.2rem;
        }
        .admin-question-title {
          font-weight: 800;
          font-size: 0.95rem;
          color: #0f172a;
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
        }
        .admin-q-error-dot {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 1.05rem;
          height: 1.05rem;
          border-radius: 999px;
          background: #fee2e2;
          color: #b91c1c;
          font-size: 0.72rem;
          font-weight: 900;
        }
        .admin-question-summary {
          font-size: 0.8rem;
          color: #64748b;
          font-weight: 500;
          line-height: 1.35;
          overflow-wrap: anywhere;
        }
        .admin-question-toolbar {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
          align-items: center;
        }
        .admin-q-tool {
          min-height: 36px;
          padding: 0.42rem 0.6rem;
          border-radius: 9px;
          border: 1px solid #e9e0ff;
          background: #fff;
          color: #334155;
          font-size: 0.78rem;
          font-weight: 700;
          cursor: pointer;
        }
        .admin-q-tool:hover:not(:disabled) {
          border-color: #c4b5fd;
          color: #6d28d9;
          background: #faf5ff;
        }
        .admin-q-tool:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .admin-remove-question {
          min-height: 36px;
          padding: 0.42rem 0.68rem;
          border-radius: 9px;
          border: 1px solid #fecaca;
          background: #fff;
          color: #b91c1c;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
        }
        .admin-question-separator {
          height: 1px;
          background: #ede9fe;
          margin: 0.15rem 0 0.85rem;
        }
        .admin-type-grid {
          display: grid;
          gap: 0.5rem;
        }
        .admin-type-card {
          display: grid;
          grid-template-columns: auto 1fr;
          grid-template-rows: auto auto;
          column-gap: 0.55rem;
          row-gap: 0.1rem;
          align-items: start;
          padding: 0.65rem 0.75rem;
          border-radius: 12px;
          border: 1px solid #e9e0ff;
          background: #fff;
          cursor: pointer;
          transition: border-color .16s ease, background-color .16s ease, box-shadow .16s ease;
        }
        .admin-type-card input {
          grid-row: 1 / span 2;
          margin-top: 0.2rem;
          accent-color: ${AVOTE_ACCENT};
        }
        .admin-type-card-label {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.9rem;
          font-weight: 800;
          color: #0f172a;
        }
        .admin-type-card-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 1.5rem;
          height: 1.5rem;
          border-radius: 8px;
          background: #f5f3ff;
          color: ${AVOTE_ACCENT};
          flex-shrink: 0;
        }
        .admin-type-card-help {
          font-size: 0.78rem;
          color: #64748b;
          line-height: 1.35;
        }
        .admin-type-card.is-selected {
          border-color: #c4b5fd;
          background: #f5f3ff;
          box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.12);
        }
        .admin-type-card.is-selected .admin-type-card-icon {
          background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
          color: #fff;
        }
        .admin-option-row {
          display: flex;
          gap: 0.55rem;
          align-items: center;
          min-height: 52px;
          border: 1px solid #e9e0ff;
          border-radius: 12px;
          background: linear-gradient(180deg, #ffffff 0%, #faf8ff 100%);
          padding: 0.45rem 0.5rem 0.45rem 0.6rem;
          transition: border-color .18s ease, box-shadow .18s ease, transform .18s ease, background-color .18s ease;
          animation: adminOptionAppear .2s ease-out;
        }
        .admin-option-row:hover {
          border-color: #c4b5fd;
          box-shadow: 0 6px 16px rgba(124, 58, 237, 0.08);
          transform: translateY(-1px);
          background: #fff;
        }
        .admin-options-list {
          list-style: none;
          padding: 0;
          margin: 0 0 0.75rem 0;
          display: grid;
          gap: 0.55rem;
        }
        .admin-option-indicator {
          width: 18px;
          height: 18px;
          flex-shrink: 0;
          border: 2px solid #c4b5fd;
          background: #fff;
          box-sizing: border-box;
          position: relative;
          transition: border-color .16s ease, background-color .16s ease;
        }
        .admin-option-indicator.radio { border-radius: 999px; }
        .admin-option-indicator.radio::after {
          content: "";
          position: absolute;
          inset: 4px;
          border-radius: 999px;
          background: #a78bfa;
          opacity: 0.95;
        }
        .admin-option-indicator.checkbox { border-radius: 5px; }
        .admin-option-indicator.checkbox::after {
          content: "";
          position: absolute;
          left: 4px;
          top: 1px;
          width: 5px;
          height: 9px;
          border: solid #7c3aed;
          border-width: 0 2px 2px 0;
          transform: rotate(45deg);
        }
        .admin-option-input {
          flex: 1;
          width: 100%;
          min-width: 0;
          border: none;
          outline: none;
          background: transparent;
          color: #0f172a;
          font-size: 0.95rem;
          font-weight: 600;
          padding: 0.25rem 0.15rem;
          line-height: 1.35;
        }
        .admin-option-row:focus-within {
          border-color: ${AVOTE_ACCENT};
          box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.14);
          background: #fff;
        }
        .admin-option-input::placeholder {
          color: #94a3b8;
          font-weight: 500;
        }
        .admin-option-remove {
          min-height: 36px;
          padding: 0.48rem 0.7rem;
          border-radius: 9px;
          border: 1px solid #fecaca;
          background: #fff5f5;
          color: #b91c1c;
          font-size: 0.78rem;
          font-weight: 700;
          cursor: pointer;
          flex-shrink: 0;
          transition: background-color .16s ease, border-color .16s ease, color .16s ease, opacity .16s ease;
        }
        .admin-option-remove:hover {
          background: #fef2f2;
          border-color: #fca5a5;
        }
        .admin-option-remove:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .admin-lead-config {
          margin: 0 0 0.75rem;
          padding: 0.7rem;
          border-radius: 10px;
          border: 1px solid #e9e0ff;
          background: #f5f3ff;
        }
        .admin-create-page .admin-form-builder {
          border-color: #e9e0ff;
          background: #faf8ff;
        }
        .admin-create-page .admin-form-builder-title { color: #4c1d95; }
        .admin-create-page .admin-form-builder-hint { color: #6d28d9; }
        .admin-create-page .admin-form-builder-add-row button {
          background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
        }
        .admin-option-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-top: 0.2rem;
        }
        .admin-option-add-btn {
          width: 100%;
          min-height: 40px;
          padding: 0.62rem 0.95rem;
          border-radius: 10px;
          border: 1px dashed #c4b5fd;
          background: #faf8ff;
          color: #6d28d9;
          font-size: 0.9rem;
          font-weight: 700;
          cursor: pointer;
          transition: background-color .18s ease, border-color .18s ease, transform .18s ease;
        }
        .admin-option-add-btn:hover {
          background: #f5f3ff;
          border-color: #a78bfa;
          transform: translateY(-1px);
        }
        .admin-bulk-btn {
          width: 100%;
          min-height: 40px;
          padding: 0.58rem 0.8rem;
          border-radius: 10px;
          border: 1px solid #e9e0ff;
          background: #fff;
          color: #6d28d9;
          font-size: 0.86rem;
          font-weight: 700;
          cursor: pointer;
        }
        .admin-bulk-btn:hover {
          border-color: #c4b5fd;
          background: #faf5ff;
        }
        .admin-bulk-panel {
          margin-top: 0.6rem;
          padding: 0.85rem;
          border-radius: 10px;
          border: 1px solid #e9e0ff;
          background: #faf8ff;
        }
        .admin-bulk-panel p {
          margin: 0 0 0.5rem;
          font-size: 0.82rem;
          color: #475569;
        }
        .admin-bulk-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }
        .admin-bulk-import {
          min-height: 40px;
          padding: 0.52rem 0.9rem;
          font-size: 0.88rem;
          border-radius: 10px;
          border: 1px solid #c4b5fd;
          background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
          color: #fff;
          font-weight: 700;
          cursor: pointer;
        }
        .admin-alert-error {
          margin: 0;
          padding: 0.75rem 0.95rem;
          border-radius: 10px;
          border: 1px solid #fecaca;
          background: #fef2f2;
          color: #b91c1c;
          font-size: 0.9rem;
          font-weight: 600;
        }
        .admin-create-cta {
          width: 100%;
          border: 1px solid #c4b5fd;
          border-radius: 10px;
          min-height: 44px;
          padding: 0.72rem 1.1rem;
          background: linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%);
          color: #fff;
          font-weight: 800;
          font-size: 1rem;
          cursor: pointer;
          box-shadow: 0 10px 26px rgba(124, 58, 237, 0.28);
          transition: transform .16s ease, box-shadow .16s ease, filter .16s ease;
        }
        .admin-create-cta:hover:not(:disabled) {
          filter: brightness(1.03);
          box-shadow: 0 12px 28px rgba(124, 58, 237, 0.34);
        }
        .admin-create-cta:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
        .admin-create-cta.desktop { display: none; }
        .admin-footnote {
          margin: 0.2rem 0 0;
          color: #94a3b8;
          font-size: 0.88rem;
        }
        .admin-side-panel { min-width: 0; }
        .admin-side-sticky {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .admin-side-card {
          border-radius: 16px;
          border: 1px solid #e9e0ff;
          background: #fff;
          padding: 0.95rem;
          box-shadow: 0 2px 10px rgba(124, 58, 237, 0.05);
        }
        .admin-side-kicker {
          margin: 0 0 0.35rem;
          font-size: 0.73rem;
          color: ${AVOTE_ACCENT};
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-weight: 800;
        }
        .admin-side-card h3 {
          margin: 0 0 0.5rem;
          font-size: 1rem;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.02em;
        }
        .admin-side-card ul {
          margin: 0;
          padding-left: 1.05rem;
          color: #334155;
          font-size: 0.88rem;
          display: grid;
          gap: 0.2rem;
        }
        .admin-side-text {
          margin: 0;
          color: #475569;
          font-size: 0.88rem;
          line-height: 1.45;
        }
        .admin-questions-footer {
          margin-top: 0.8rem;
          display: flex;
          justify-content: center;
        }
        .admin-create-page input:focus-visible,
        .admin-create-page textarea:focus-visible,
        .admin-create-page select:focus-visible {
          border-color: #c4b5fd !important;
          box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.14);
        }
        .admin-visibility-fieldset input[type="radio"],
        .admin-visibility-fieldset input[type="checkbox"] {
          accent-color: ${AVOTE_ACCENT};
        }
        @media (min-width: 980px) {
          .admin-mobile-tabs { display: none; }
          .admin-create-grid {
            grid-template-columns: minmax(0, 1fr) minmax(300px, 360px);
            align-items: start;
            gap: 1rem;
          }
          .admin-create-grid[data-mobile-panel="form"] .admin-side-panel {
            display: block;
          }
          .admin-create-grid[data-mobile-panel="preview"] .admin-create-form {
            display: flex;
          }
          .admin-create-form {
            gap: 1rem;
          }
          .admin-side-sticky {
            position: static;
          }
          .admin-create-cta.desktop { display: inline-flex; justify-content: center; align-items: center; }
          .admin-create-cta.mobile { display: none; }
          .admin-question-card {
            padding: 1rem;
          }
          .admin-option-actions {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 0.55rem;
          }
          .admin-type-grid {
            grid-template-columns: 1fr 1fr;
          }
        }
        @media (min-width: 1280px) {
          .admin-create-grid {
            grid-template-columns: minmax(0, 1fr) minmax(360px, 420px);
            gap: 1.25rem;
          }
          .admin-side-sticky {
            position: sticky;
            top: 5rem;
          }
        }
        @media (min-width: 1440px) {
          .admin-create-grid {
            grid-template-columns: minmax(0, 1fr) minmax(380px, 460px);
            gap: 1.5rem;
          }
        }
        @media (max-width: 640px) {
          .admin-option-row {
            padding: 0.42rem 0.45rem 0.42rem 0.55rem;
            min-height: 50px;
          }
          .admin-option-remove {
            padding: 0.46rem 0.6rem;
            font-size: 0.75rem;
          }
          .admin-question-toolbar {
            width: 100%;
          }
          .admin-type-card-label {
            font-size: 0.86rem;
          }
        }
        @keyframes adminOptionAppear {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </main>
  );
}
