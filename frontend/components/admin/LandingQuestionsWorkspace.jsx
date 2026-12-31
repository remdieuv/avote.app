"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AjouterQuestionLiveModal } from "@/components/AjouterQuestionLiveModal";
import { RegieEditQuestionModal } from "@/components/question-editor/RegieEditQuestionModal";
import { QuestionTypeIcon } from "@/components/question-editor/QuestionTypeIcon";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  CONTEST_DEFAULT_OPTIONS,
  LEAD_DEFAULT_OPTIONS,
  normalizeContestWinnerCount,
} from "@/lib/createEventForm";
import {
  draftOptionsForTypeChange,
  lotATypeChangeWarning,
  lotATypeTransitionInvolved,
  stashPropositionsForTypeChange,
} from "@/lib/questionTypeTransition";
import { ratingScaleLabels } from "@/lib/ratingRanking";
import { defaultFormStateForPollKind } from "@/lib/forms/formBuilder";
import {
  collectUsedFormIdsFromLeadRows,
  regieFormPollKind,
} from "@/lib/forms/formUsage";
import {
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_BORDER,
  LANDING_ADMIN_PURPLE_SOFT,
  landingAdminCardStyle,
} from "@/lib/landingAdminTheme";
import {
  buildDuplicateQuestionDraft,
  isQuestionHiddenBySearch,
  pollToQuestionEditorDraft,
} from "@/lib/landingQuestionDraft";
import {
  countLandingQuestions,
  countLandingQuestionsByType,
  describeLandingQuestionState,
  filterLandingQuestions,
  getLandingQuestionTypeLabel,
  LANDING_QUESTION_FILTER_ALL,
  landingQuestionFiltersAreDefault,
  landingQuestionsViewIsFiltered,
  orderedLandingQuestions,
  readLandingQuestionOptionCount,
  readLandingQuestionVoteCount,
  resolveLandingQuestionTypeKey,
} from "@/lib/landingQuestions";
import {
  isPollOpenForVotesClient,
  pollDescriptionConfirmForType,
} from "@/lib/pollDescription";
import { pollTypeAllowsOptionEdit } from "@/lib/pollOptionsForm";
import {
  assertPollEditOptionsPersisted,
  buildRegiePollEditPayload,
} from "@/lib/regiePollEditPayload";
import { getRegiePollEditGuardState } from "@/lib/regiePollEditGuards";
import { getRegiePlaylistActionState } from "@/lib/regiePlaylistGuards";
import {
  landingQuestionDirectionState,
  landingQuestionOrderIds,
  landingQuestionReorderAvailability,
  moveLandingQuestionIds,
  validateLandingQuestionPermutation,
} from "@/lib/landingQuestionReorder";
import { landingQuestionEditorialChanged } from "@/lib/landingQuestionsSync";
import { useLandingQuestionsSync } from "@/components/admin/LandingQuestionsSync";
import { AdvancedQuizBlock } from "@/components/admin/AdvancedQuizBlock";
import { AdvancedQuizEditor } from "@/components/admin/AdvancedQuizEditor";
import { ContestBlock } from "@/components/admin/ContestBlock";
import { ContestEditor } from "@/components/admin/ContestEditor";
import {
  CONTEST_MODULE_TYPE,
  contestMatchesSearch,
} from "@/lib/contestModule";
import {
  ADVANCED_QUIZ_TYPE,
  applyLandingPlaylistPreview,
  landingActivityDisplayPosition,
  landingPlaylistDisplayPositionMap,
  landingPlaylistKeys,
  mergeLandingPlaylist,
  moveLandingPlaylistKeys,
  quizMatchesSearch,
  validateLandingPlaylistPermutation,
} from "@/lib/advancedQuiz";
import "./landing-questions.css";

const KNOWN_ICON_TYPES = new Set([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "QUIZ",
  "LEAD",
  "CONTEST_ENTRY",
]);

const LOCKED_CREATE_REASON =
  "Cet événement est terminé et ne peut plus être rejoué.";

const filterControlStyle = {
  width: "100%",
  boxSizing: "border-box",
  minHeight: 44,
  padding: "0.7rem 0.85rem",
  borderRadius: 10,
  border: "1px solid #d8d0eb",
  background: "#fff",
  fontSize: "0.95rem",
  fontFamily: "inherit",
  color: "#0f172a",
};

/**
 * @param {unknown} body
 * @param {number} status
 */
function readApiError(body, status) {
  if (body && typeof body === "object") {
    if (typeof body.error === "string" && body.error.trim()) return body.error;
    if (typeof body.message === "string" && body.message.trim()) return body.message;
  }
  return `Erreur ${status}`;
}

/**
 * Gestion des questions — GQ.3.2.2.
 *
 * @param {{
 *   polls?: unknown;
 *   event?: Record<string, unknown> | null;
 *   eventId?: string | null;
 *   loadError?: string | null;
 *   refreshing?: boolean;
 *   onRefresh?: () => Promise<unknown> | unknown;
 *   onNotice?: (message: string) => void;
 *   syncActive?: boolean;
 * }} props
 */
export function LandingQuestionsWorkspace({
  polls = [],
  quizzes = [],
  contests = [],
  event = null,
  eventId = null,
  loadError = null,
  refreshing = false,
  onRefresh,
  onNotice,
  syncActive = false,
}) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState(LANDING_QUESTION_FILTER_ALL);
  const [statusFilter, setStatusFilter] = useState(LANDING_QUESTION_FILTER_ALL);
  const [votesFilter, setVotesFilter] = useState(LANDING_QUESTION_FILTER_ALL);
  const [actionError, setActionError] = useState(/** @type {string | null} */ (null));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [addOpen, setAddOpen] = useState(false);
  const [duplicateDraft, setDuplicateDraft] = useState(null);
  const [editPoll, setEditPoll] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [editError, setEditError] = useState(null);
  const [usedFieldIds, setUsedFieldIds] = useState([]);
  const [usedOptionIdsByField, setUsedOptionIdsByField] = useState({});
  const [reorderSaving, setReorderSaving] = useState(false);
  const [previewIds, setPreviewIds] = useState(/** @type {string[] | null} */ (null));
  const [previewPlaylistKeys, setPreviewPlaylistKeys] = useState(
    /** @type {string[] | null} */ (null),
  );
  const [dragFrom, setDragFrom] = useState(/** @type {number | null} */ (null));
  const [dragOver, setDragOver] = useState(/** @type {number | null} */ (null));
  const dragReferenceRef = useRef(/** @type {string[] | null} */ (null));
  const reorderSavingRef = useRef(false);
  const [editBaseline, setEditBaseline] = useState(null);
  const [editRemoteNotice, setEditRemoteNotice] = useState(
    /** @type {string | null} */ (null),
  );
  const [editMissing, setEditMissing] = useState(false);
  const [editConflictAck, setEditConflictAck] = useState(false);
  const [quizEditor, setQuizEditor] = useState(null);
  const [contestEditor, setContestEditor] = useState(null);
  const quizList = Array.isArray(quizzes) ? quizzes : [];
  const contestList = Array.isArray(contests) ? contests : [];
  const visibleContests = contestList.filter((contest) => {
    if (!contestMatchesSearch(contest, query)) return false;
    if (
      typeFilter !== LANDING_QUESTION_FILTER_ALL &&
      typeFilter !== CONTEST_MODULE_TYPE
    ) {
      return false;
    }
    return true;
  });

  const ordered = useMemo(() => orderedLandingQuestions(polls), [polls]);
  const counters = useMemo(() => countLandingQuestions(ordered), [ordered]);
  const typeCounts = useMemo(
    () => countLandingQuestionsByType(ordered),
    [ordered],
  );
  const filters = useMemo(
    () => ({ type: typeFilter, status: statusFilter, votes: votesFilter }),
    [typeFilter, statusFilter, votesFilter],
  );
  const visible = useMemo(
    () => filterLandingQuestions(ordered, query, filters, event || {}),
    [ordered, query, filters, event],
  );
  const eventLocked = Boolean(event?.isLocked);
  const hasQuery = query.trim().length > 0;
  const filtersDefault = landingQuestionFiltersAreDefault(filters);
  const viewFiltered = landingQuestionsViewIsFiltered(query, filters);
  const mixedView = quizList.length > 0 && !viewFiltered;
  const mergedPlaylist = useMemo(
    () => (mixedView ? mergeLandingPlaylist(ordered, quizList) : []),
    [mixedView, ordered, quizList],
  );
  const playlistKeys = useMemo(
    () => landingPlaylistKeys(mergedPlaylist),
    [mergedPlaylist],
  );
  const renderedMixedPlaylist = useMemo(
    () => applyLandingPlaylistPreview(mergedPlaylist, previewPlaylistKeys),
    [mergedPlaylist, previewPlaylistKeys],
  );
  const generalPlaylist = useMemo(
    () => mergeLandingPlaylist(ordered, quizList),
    [ordered, quizList],
  );
  const generalActivityPositions = useMemo(() => {
    const source =
      mixedView && previewPlaylistKeys
        ? applyLandingPlaylistPreview(generalPlaylist, previewPlaylistKeys)
        : generalPlaylist;
    return landingPlaylistDisplayPositionMap(source);
  }, [generalPlaylist, mixedView, previewPlaylistKeys]);
  const canCreate = Boolean(eventId) && !eventLocked && !busy && !reorderSaving;
  const orderIds = useMemo(() => landingQuestionOrderIds(ordered), [ordered]);
  const reorder = landingQuestionReorderAvailability({
    locked: eventLocked,
    searchActive: hasQuery,
    filterActive: !filtersDefault,
    count: ordered.length + quizList.length,
    busy: busy || reorderSaving,
  });

  const resetFilters = useCallback(() => {
    setQuery("");
    setTypeFilter(LANDING_QUESTION_FILTER_ALL);
    setStatusFilter(LANDING_QUESTION_FILTER_ALL);
    setVotesFilter(LANDING_QUESTION_FILTER_ALL);
  }, []);
  const displayed = useMemo(() => {
    if (!previewIds) return visible;
    const byId = new Map(ordered.map((poll) => [String(poll.id), poll]));
    return previewIds
      .map((id, index) => {
        const poll = byId.get(id);
        return poll ? { ...poll, landingPosition: index + 1 } : null;
      })
      .filter(Boolean);
  }, [previewIds, visible, ordered]);

  const refresh = useCallback(async () => {
    if (typeof onRefresh !== "function") return null;
    return onRefresh();
  }, [onRefresh]);

  const contestAction = useCallback(
    async (contestId, suffix, method) => {
      if (!eventId || !contestId) return;
      setBusy(true);
      setActionError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/contests/${encodeURIComponent(contestId)}${suffix}`,
          {
            method,
            headers: { "Content-Type": "application/json" },
            body: method === "DELETE" ? undefined : "{}",
          },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(readApiError(body, res.status));
        await refresh();
        if (typeof onNotice === "function") {
          onNotice(method === "DELETE" ? "Concours supprimé" : "Concours dupliqué");
        }
      } catch (e) {
        setActionError(e?.message || "Action concours impossible.");
      } finally {
        setBusy(false);
      }
    },
    [eventId, refresh, onNotice],
  );

  const quizAction = useCallback(
    async (quizId, suffix, method) => {
      if (!eventId || !quizId) return;
      setBusy(true);
      setActionError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/advanced-quizzes/${encodeURIComponent(quizId)}${suffix}`,
          {
            method,
            headers: { "Content-Type": "application/json" },
            body: method === "DELETE" ? undefined : "{}",
          },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(readApiError(body, res.status));
        await refresh();
        if (typeof onNotice === "function") {
          onNotice(method === "DELETE" ? "Quiz supprimé" : "Quiz dupliqué");
        }
      } catch (e) {
        setActionError(e?.message || "Action quiz impossible.");
      } finally {
        setBusy(false);
      }
    },
    [eventId, refresh, onNotice],
  );

  const movePlaylistItem = useCallback(
    async (playlist, index, delta) => {
      if (!eventId || !Array.isArray(playlist)) return;
      const next = index + delta;
      if (next < 0 || next >= playlist.length) return;
      const items = playlist.map((row) => ({ kind: row.kind, id: row.id }));
      const swap = items[index];
      items[index] = items[next];
      items[next] = swap;
      setBusy(true);
      setActionError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/questions-playlist/reorder`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items }),
          },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(readApiError(body, res.status));
        await refresh();
      } catch (e) {
        setActionError(e?.message || "Réordonnancement impossible.");
      } finally {
        setBusy(false);
      }
    },
    [eventId, refresh],
  );

  const syncStatus = useLandingQuestionsSync({
    eventId,
    active: Boolean(syncActive && eventId && !loadError),
    onRemoteChange: () => {
      void refresh();
    },
  });

  useEffect(() => {
    if (!editPoll?.id) return;
    const pollId = String(editPoll.id);
    const fresh = ordered.find((poll) => String(poll.id) === pollId);
    if (!fresh) {
      setEditMissing(true);
      setEditRemoteNotice(
        "Cette question n’existe plus. Le brouillon est conservé pour consultation, mais il ne peut plus être enregistré.",
      );
      return;
    }
    setEditMissing(false);
    setEditPoll((prev) => (prev && String(prev.id) === pollId ? fresh : prev));
    if (
      editBaseline &&
      landingQuestionEditorialChanged(editBaseline, fresh) &&
      !editConflictAck
    ) {
      setEditRemoteNotice(
        "Cette question a été modifiée ailleurs. Le brouillon est conservé. Consultez la situation avant d’enregistrer.",
      );
    }
    if (eventLocked) {
      setEditRemoteNotice(
        "L’événement est maintenant verrouillé. Les modifications saisies sont conservées, mais elles ne peuvent plus être enregistrées.",
      );
    }
  }, [ordered, editPoll?.id, editBaseline, editConflictAck, eventLocked]);

  useEffect(() => {
    const reference = dragReferenceRef.current;
    if (!reference || reorderSaving) return;
    const current = mixedView ? playlistKeys : orderIds;
    if (reference.join("\n") === current.join("\n")) return;
    dragReferenceRef.current = null;
    setPreviewIds(null);
    setPreviewPlaylistKeys(null);
    setDragFrom(null);
    setDragOver(null);
    setActionError(
      "L’ordre de la playlist a changé. Rechargez puis réessayez.",
    );
  }, [mixedView, orderIds, playlistKeys, reorderSaving]);

  const refreshOrWarn = useCallback(async () => {
    const nextPolls = await refresh();
    if (!Array.isArray(nextPolls)) {
      setActionError(
        "La liste des questions n’a pas pu être actualisée. Rechargez la section si besoin.",
      );
    }
    return nextPolls;
  }, [refresh]);

  const notify = useCallback(
    (message) => {
      if (typeof onNotice === "function") onNotice(message);
    },
    [onNotice],
  );

  const openDuplicate = useCallback(
    (poll) => {
      if (!canCreate) return;
      setActionError(null);
      setDuplicateDraft(buildDuplicateQuestionDraft(poll));
    },
    [canCreate],
  );

  const openEdit = useCallback(
    async (poll) => {
      const draft = pollToQuestionEditorDraft(poll);
      setEditPoll(poll);
      setEditDraft(draft);
      setEditBaseline(poll);
      setEditRemoteNotice(null);
      setEditMissing(false);
      setEditConflictAck(false);
      setEditError(null);
      setUsedFieldIds([]);
      setUsedOptionIdsByField({});
      const formKind = regieFormPollKind(poll);
      const pollId = String(poll?.id || "");
      if (!formKind || !pollId || !eventId) return;
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/leads?all=1`,
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) return;
        const rows = Array.isArray(body)
          ? body
          : Array.isArray(body?.leads)
            ? body.leads
            : [];
        const usage = collectUsedFormIdsFromLeadRows(rows, pollId);
        setUsedFieldIds(usage.usedFieldIds);
        setUsedOptionIdsByField(usage.usedOptionIdsByField);
      } catch {
        /* soft lock best-effort, comme la régie */
      }
    },
    [eventId],
  );

  const editGuard = useMemo(() => {
    if (!editPoll || !editDraft) return null;
    const draftType = String(editDraft.type || "");
    return getRegiePollEditGuardState({
      isLocked: event?.isLocked,
      isLiveConsumed: event?.isLiveConsumed,
      voteCount: editPoll.voteCount,
      pollType: draftType || editPoll.type,
      leadsCount: editPoll.leadsCount,
      quizRevealed: editPoll.quizRevealed,
      isQuiz: draftType.toUpperCase() === "QUIZ",
      allowsOptionEdit: pollTypeAllowsOptionEdit(draftType, {
        leadEnabled: draftType.toUpperCase() === "LEAD",
      }),
      pollOpenForVotes: isPollOpenForVotesClient({
        isLocked: event?.isLocked,
        consultationMode: event?.consultationMode,
        voteState: event?.voteState,
        activePollId: event?.activePollId,
        pollId: editPoll.id,
        pollStatus: editPoll.status,
        selfServiceOpen: event?.selfServiceOpen,
        selfServiceVotable: editPoll.selfServiceVotable,
      }),
    });
  }, [editPoll, editDraft, event]);

  const saveEdit = useCallback(async () => {
    if (!editPoll?.id || !editDraft || busyRef.current) return;
    if (editMissing) {
      setEditError(
        "Cette question n’existe plus. Le brouillon est conservé, mais il ne peut plus être enregistré.",
      );
      return;
    }
    if (editRemoteNotice && !editConflictAck && !eventLocked) {
      setEditError(
        "Une modification distante est intervenue. Consultez la situation avant d’enregistrer.",
      );
      return;
    }
    const pollId = String(editPoll.id);
    const livePoll = ordered.find((poll) => String(poll.id) === pollId) || editPoll;
    const built = buildRegiePollEditPayload({
      poll: livePoll,
      isLocked: event?.isLocked,
      isLiveConsumed: event?.isLiveConsumed,
      question: editDraft.question,
      description: editDraft.description,
      draftType: editDraft.type,
      optionLabels: editDraft.options,
      quizCorrectOrder: editDraft.quizCorrectOrder,
      leadTriggerOrder: editDraft.leadTriggerOrder,
      contestPrize: editDraft.contestPrize,
      contestWinnerCount: editDraft.contestWinnerCount,
      formDefinition: editDraft.formDefinition,
      formTemplateKey: editDraft.formTemplateKey,
      ratingScale: editDraft.ratingScale,
      ratingMinLabel: editDraft.ratingMinLabel,
      ratingMaxLabel: editDraft.ratingMaxLabel,
      rankingShuffle: editDraft.rankingShuffle,
      openTextPublic: editDraft.openTextPublic === true,
      consultationMode: event?.consultationMode,
      voteState: event?.voteState,
      activePollId: event?.activePollId,
      selfServiceOpen: event?.selfServiceOpen,
      normalizeContestWinnerCount,
    });
    if (!built.ok || !built.payload) {
      setEditError(built.error || "Modification impossible.");
      return;
    }
    if (built.requiresDescriptionVotesConfirm) {
      const okConfirm = window.confirm(
        pollDescriptionConfirmForType(editDraft?.type || editPoll?.type),
      );
      if (!okConfirm) return;
    }
    busyRef.current = true;
    setBusy(true);
    setEditError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/polls/${encodeURIComponent(pollId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(built.payload),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(readApiError(body, res.status));
      if (Array.isArray(built.payload.options)) {
        const persisted = assertPollEditOptionsPersisted(body, built.payload.options);
        if (!persisted.ok) {
          throw new Error(
            persisted.error || "Les réponses n’ont pas été enregistrées.",
          );
        }
      }
      await refreshOrWarn();
      setEditPoll(null);
      setEditDraft(null);
      setEditBaseline(null);
      setEditRemoteNotice(null);
      setEditMissing(false);
      setEditConflictAck(false);
      notify("Question enregistrée");
    } catch (e) {
      setEditError(e?.message || "Échec de l’enregistrement.");
      const nextPolls = await refresh();
      if (Array.isArray(nextPolls)) {
        const fresh = nextPolls.find(
          (poll) => String(poll?.id || "") === pollId,
        );
        if (fresh) setEditPoll(fresh);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [
    editPoll,
    editDraft,
    editMissing,
    editRemoteNotice,
    editConflictAck,
    eventLocked,
    ordered,
    event,
    refresh,
    refreshOrWarn,
    notify,
  ]);

  const deletePoll = useCallback(
    async (poll) => {
      if (!poll?.id || busyRef.current || reorderSaving || eventLocked) return;
      const refreshed = await refresh();
      const freshPoll = Array.isArray(refreshed)
        ? refreshed.find((row) => String(row?.id || "") === String(poll.id))
        : poll;
      if (!freshPoll) {
        setActionError("Cette question n’existe plus.");
        return;
      }
      const freshActions = getRegiePlaylistActionState({
        isLocked: event?.isLocked,
        isLiveConsumed: event?.isLiveConsumed,
        isActivePoll: String(event?.activePollId || "") === String(freshPoll.id),
        consultationMode: event?.consultationMode,
        voteState: event?.voteState,
        activePollId: event?.activePollId,
        pollId: freshPoll.id,
        pollStatus: freshPoll.status,
        pollType: freshPoll.type,
        selfServiceOpen: event?.selfServiceOpen,
        selectedPollIds: event?.selfServiceSelectedPollIds,
        articleReferenced: freshPoll.articleReferenced === true,
        voteCount: freshPoll.voteCount,
        status: freshPoll.status,
        leadsCount: freshPoll.leadsCount,
        contestDrawsCount: freshPoll.contestDrawsCount,
        contestWinnersCount: freshPoll.contestWinnersCount,
        quizRevealed: freshPoll.quizRevealed,
      });
      if (freshActions && freshActions.canDelete === false) {
        setActionError(
          freshActions.deleteBlockedReason || "Suppression impossible.",
        );
        return;
      }
      const actions = freshActions;
      const confirmMsg =
        (actions && actions.deleteConfirmMessage) ||
        "Supprimer cette question de la playlist ?";
      if (!window.confirm(confirmMsg)) return;
      busyRef.current = true;
      setBusy(true);
      setActionError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/polls/${encodeURIComponent(String(freshPoll.id))}`,
          {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              confirmWipeTestData: Boolean(actions?.requiresWipeConfirm),
            }),
          },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          await refresh();
          throw new Error(readApiError(body, res.status));
        }
        await refreshOrWarn();
        notify("Question supprimée");
      } catch (e) {
        setActionError(e?.message || "Suppression échouée.");
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [eventLocked, event, reorderSaving, refresh, refreshOrWarn, notify],
  );

  const persistOrder = useCallback(
    async (body) => {
      if (!eventId || busyRef.current || reorderSaving || !reorder.canMove) {
        return;
      }
      const scrollY = typeof window !== "undefined" ? window.scrollY : 0;
      busyRef.current = true;
      reorderSavingRef.current = true;
      setReorderSaving(true);
      setActionError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/polls/reorder`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
        );
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(readApiError(payload, res.status));
        setPreviewIds(null);
        setPreviewPlaylistKeys(null);
        await refreshOrWarn();
        if (typeof window !== "undefined") window.scrollTo(0, scrollY);
      } catch (e) {
        setPreviewIds(null);
        setPreviewPlaylistKeys(null);
        setActionError(e?.message || "Réordonnancement échoué.");
        await refresh();
        if (typeof window !== "undefined") window.scrollTo(0, scrollY);
      } finally {
        busyRef.current = false;
        reorderSavingRef.current = false;
        setReorderSaving(false);
        dragReferenceRef.current = null;
        setDragFrom(null);
        setDragOver(null);
      }
    },
    [eventId, reorder.canMove, reorderSaving, refresh, refreshOrWarn],
  );

  const persistMixedOrder = useCallback(
    async (items) => {
      if (!eventId || busyRef.current || reorderSaving || !reorder.canMove) {
        return;
      }
      const scrollY = typeof window !== "undefined" ? window.scrollY : 0;
      busyRef.current = true;
      reorderSavingRef.current = true;
      setReorderSaving(true);
      setActionError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/questions-playlist/reorder`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items }),
          },
        );
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(readApiError(payload, res.status));
        setPreviewIds(null);
        setPreviewPlaylistKeys(null);
        await refreshOrWarn();
        if (typeof window !== "undefined") window.scrollTo(0, scrollY);
      } catch (e) {
        setPreviewIds(null);
        setPreviewPlaylistKeys(null);
        setActionError(e?.message || "Réordonnancement échoué.");
        await refresh();
        if (typeof window !== "undefined") window.scrollTo(0, scrollY);
      } finally {
        busyRef.current = false;
        reorderSavingRef.current = false;
        setReorderSaving(false);
        dragReferenceRef.current = null;
        setDragFrom(null);
        setDragOver(null);
      }
    },
    [eventId, reorder.canMove, reorderSaving, refresh, refreshOrWarn],
  );

  const moveByDirection = useCallback(
    (pollId, direction) => {
      if (!reorder.canMove) return;
      const state = landingQuestionDirectionState(orderIds, pollId, direction);
      if (!state.allowed) return;
      void persistOrder({ pollId, direction });
    },
    [reorder.canMove, orderIds, persistOrder],
  );

  const afterCreate = useCallback(
    async (pollId, successLabel) => {
      const nextPolls = await refreshOrWarn();
      const created = Array.isArray(nextPolls)
        ? nextPolls.find((poll) => String(poll?.id || "") === String(pollId || ""))
        : null;
      const hiddenBySearch = isQuestionHiddenBySearch(
        query,
        created,
        filterLandingQuestions,
      );
      const hiddenByFilters =
        Boolean(created) &&
        !filtersDefault &&
        filterLandingQuestions([created], "", filters, event || {}).length === 0;
      notify(
        hiddenBySearch || hiddenByFilters
          ? `${successLabel} Elle est masquée par la recherche ou les filtres en cours.`
          : successLabel,
      );
    },
    [refreshOrWarn, query, notify, filters, filtersDefault, event],
  );

  if (loadError) {
    return (
      <section
        data-testid="landing-questions-workspace"
        data-state="error"
        style={landingAdminCardStyle}
      >
        <p role="alert" style={{ margin: 0, color: "#b91c1c", fontWeight: 650 }}>
          {loadError}
        </p>
      </section>
    );
  }

  return (
    <section
      data-testid="landing-questions-workspace"
      data-state={ordered.length === 0 ? "empty" : "ready"}
      style={{ display: "grid", gap: "1rem", minWidth: 0 }}
    >
      {eventLocked ? (
        <p
          data-testid="landing-questions-locked"
          role="status"
          style={{
            margin: 0,
            padding: "0.75rem 0.9rem",
            borderRadius: 12,
            border: "1px solid #fde68a",
            background: "#fffbeb",
            color: "#92400e",
            fontSize: "0.88rem",
            fontWeight: 650,
          }}
        >
          Événement verrouillé : la liste reste consultable.
        </p>
      ) : null}

      {refreshing ? (
        <p
          data-testid="landing-questions-refreshing"
          style={{ margin: 0, color: "#64748b", fontSize: "0.86rem" }}
        >
          Actualisation des questions…
        </p>
      ) : null}

      {syncStatus === "offline" || syncStatus === "reconnecting" ? (
        <p
          data-testid="landing-questions-sync-status"
          role="status"
          style={{ margin: 0, color: "#92400e", fontSize: "0.84rem", fontWeight: 650 }}
        >
          {syncStatus === "reconnecting"
            ? "Reconnexion… Les questions affichées peuvent ne pas être à jour."
            : "Connexion interrompue. Les questions affichées peuvent ne pas être à jour."}
        </p>
      ) : null}

      {reorderSaving ? (
        <p
          data-testid="landing-questions-reorder-saving"
          style={{ margin: 0, color: "#64748b", fontSize: "0.86rem" }}
        >
          Enregistrement de l’ordre…
        </p>
      ) : null}

      {reorder.reason ? (
        <p
          data-testid="landing-questions-reorder-hint"
          role="status"
          style={{ margin: 0, color: "#64748b", fontSize: "0.84rem" }}
        >
          {reorder.reason}
        </p>
      ) : null}

      {actionError ? (
        <p
          data-testid="landing-questions-action-error"
          role="alert"
          style={{ margin: 0, color: "#b91c1c", fontWeight: 650 }}
        >
          {actionError}
        </p>
      ) : null}

      <div
        className="landing-questions-counters"
        data-testid="landing-questions-counters"
      >
        {[
          {
            id: "total",
            label: "Questions",
            value: counters.total,
            selected: !viewFiltered,
            onClick: resetFilters,
          },
          {
            id: "without-votes",
            label: "Sans vote",
            value: counters.withoutVotes,
            selected: votesFilter === "WITHOUT",
            onClick: () => setVotesFilter("WITHOUT"),
          },
          {
            id: "with-votes",
            label: "Avec votes",
            value: counters.withVotes,
            selected: votesFilter === "WITH",
            onClick: () => setVotesFilter("WITH"),
          },
        ].map((counter) => (
          <button
            key={counter.id}
            type="button"
            className={
              counter.selected
                ? "landing-questions-counter is-selected"
                : "landing-questions-counter"
            }
            data-testid={`landing-questions-counter-${counter.id}`}
            aria-pressed={counter.selected}
            onClick={counter.onClick}
            style={{
              ...landingAdminCardStyle,
              padding: "0.75rem 0.7rem",
              minWidth: 0,
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: "0.72rem",
                fontWeight: 800,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                color: counter.selected ? LANDING_ADMIN_PURPLE : "#64748b",
              }}
            >
              {counter.label}
            </p>
            <p
              style={{
                margin: "0.25rem 0 0",
                fontSize: "1.35rem",
                fontWeight: 800,
                color: counter.selected ? LANDING_ADMIN_PURPLE : "#0f172a",
              }}
            >
              {counter.value}
            </p>
          </button>
        ))}
      </div>

      <div
        className="landing-questions-types"
        data-testid="landing-questions-type-distribution"
      >
        <p className="landing-questions-types-title">Répartition par type</p>
        <div className="landing-questions-types-list">
          {typeCounts.map((row) => {
            const selected = typeFilter === row.type;
            const empty = row.count === 0;
            return (
              <button
                key={row.type}
                type="button"
                className={[
                  "landing-questions-type",
                  selected ? "is-selected" : "",
                  empty ? "is-empty" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                data-testid={`landing-questions-type-${row.type}`}
                aria-pressed={selected}
                onClick={() =>
                  setTypeFilter(selected ? LANDING_QUESTION_FILTER_ALL : row.type)
                }
              >
                <span aria-hidden className="landing-questions-type-icon">
                  <QuestionTypeIcon type={row.type} />
                </span>
                <span className="landing-questions-type-label">{row.label}</span>
                <span className="landing-questions-type-count">{row.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "end",
          gap: "0.75rem",
        }}
      >
        <label style={{ display: "grid", gap: "0.35rem", minWidth: 0, flex: "1 1 14rem" }}>
          <span style={{ fontSize: "0.78rem", fontWeight: 750, color: "#475569" }}>
            Recherche
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une question…"
            data-testid="landing-questions-search"
            style={filterControlStyle}
          />
        </label>
        <button
          type="button"
          className="landing-questions-add"
          data-testid="landing-questions-add"
          disabled={!canCreate}
          title={eventLocked ? LOCKED_CREATE_REASON : "Ajouter une question"}
          onClick={() => {
            if (!canCreate) return;
            setActionError(null);
            setAddOpen(true);
          }}
        >
          + Ajouter une question
        </button>
        <button
          type="button"
          className="landing-questions-create-quiz"
          data-testid="landing-questions-create-quiz"
          disabled={!canCreate}
          title={eventLocked ? LOCKED_CREATE_REASON : "Créer un quiz"}
          onClick={() => {
            if (!canCreate || !eventId) return;
            setActionError(null);
            setQuizEditor({ mode: "create" });
          }}
        >
          Créer un quiz
        </button>
        <button
          type="button"
          className="landing-questions-create-quiz"
          data-testid="landing-questions-create-contest"
          disabled={!canCreate}
          title={eventLocked ? LOCKED_CREATE_REASON : "Créer un concours"}
          onClick={() => {
            if (!canCreate || !eventId) return;
            setActionError(null);
            setContestEditor({ mode: "create" });
          }}
        >
          Créer un concours
        </button>
      </div>

      <div
        className="landing-questions-filters"
        data-testid="landing-questions-filters"
      >
        <label className="landing-questions-filter">
          <span>Type de question</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            data-testid="landing-questions-filter-type"
            style={filterControlStyle}
          >
            <option value={LANDING_QUESTION_FILTER_ALL}>Tous les types</option>
            <option value={ADVANCED_QUIZ_TYPE}>Quiz avancé</option>
            <option value={CONTEST_MODULE_TYPE}>Concours</option>
            {typeCounts.map((row) => (
              <option key={row.type} value={row.type}>
                {row.label}
              </option>
            ))}
          </select>
        </label>
        <label className="landing-questions-filter">
          <span>Statut</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            data-testid="landing-questions-filter-status"
            style={filterControlStyle}
          >
            <option value={LANDING_QUESTION_FILTER_ALL}>Tous les statuts</option>
            <option value="OPEN">Ouverte au vote</option>
            <option value="CLOSED">Non ouverte au vote</option>
          </select>
        </label>
        <label className="landing-questions-filter">
          <span>Votes</span>
          <select
            value={votesFilter}
            onChange={(e) => setVotesFilter(e.target.value)}
            data-testid="landing-questions-filter-votes"
            style={filterControlStyle}
          >
            <option value={LANDING_QUESTION_FILTER_ALL}>Tous</option>
            <option value="WITH">Avec votes</option>
            <option value="WITHOUT">Sans vote</option>
          </select>
        </label>
      </div>

      {ordered.length > 0 ? (
        <div className="landing-questions-filter-summary">
          <p data-testid="landing-questions-filtered-count">
            {viewFiltered
              ? `${visible.length} question${visible.length > 1 ? "s" : ""} sur ${ordered.length}`
              : `${ordered.length} question${ordered.length > 1 ? "s" : ""}${
                  quizList.length
                    ? ` · ${quizList.length} quiz`
                    : ""
                }${
                  contestList.length
                    ? ` · ${contestList.length} concours`
                    : ""
                }`}
          </p>
          {viewFiltered ? (
            <button
              type="button"
              className="landing-questions-reset"
              data-testid="landing-questions-reset-filters"
              onClick={resetFilters}
            >
              Réinitialiser les filtres
            </button>
          ) : null}
        </div>
      ) : null}
      {eventLocked ? (
        <p
          data-testid="landing-questions-add-blocked"
          style={{ margin: 0, color: "#92400e", fontSize: "0.84rem", fontWeight: 650 }}
        >
          {LOCKED_CREATE_REASON}
        </p>
      ) : null}

      {ordered.length === 0 && quizList.length === 0 && contestList.length === 0 ? (
        <div data-testid="landing-questions-empty" style={landingAdminCardStyle}>
          <p style={{ margin: 0, fontWeight: 750, color: "#0f172a" }}>
            Aucune question pour cet événement.
          </p>
          <p style={{ margin: "0.35rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
            Les questions ajoutées apparaîtront ici, dans l’ordre de la file.
          </p>
        </div>
      ) : visible.length === 0 &&
        viewFiltered &&
        !(
          quizList.some((quiz) => quizMatchesSearch(quiz, query)) &&
          (typeFilter === LANDING_QUESTION_FILTER_ALL ||
            typeFilter === ADVANCED_QUIZ_TYPE)
        ) &&
        !(
          visibleContests.length > 0 &&
          (typeFilter === LANDING_QUESTION_FILTER_ALL ||
            typeFilter === CONTEST_MODULE_TYPE)
        ) ? (
        <div
          data-testid="landing-questions-search-empty"
          style={landingAdminCardStyle}
        >
          <p style={{ margin: 0, fontWeight: 750, color: "#0f172a" }}>
            Aucune question ne correspond aux critères.
          </p>
        </div>
      ) : (
        <ol
          data-testid="landing-questions-list"
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gap: "0.7rem",
          }}
        >
          {(mixedView
            ? renderedMixedPlaylist
              : typeFilter === ADVANCED_QUIZ_TYPE
              ? quizList
                  .filter((quiz) => quizMatchesSearch(quiz, query))
                  .map((quiz) => ({ kind: "quiz", id: quiz.id, quiz }))
              : typeFilter === CONTEST_MODULE_TYPE
              ? []
              : displayed.map((poll) => ({ kind: "poll", id: String(poll.id), poll }))
          ).map((item, index, playlist) => {
            const dropIndex = mixedView
              ? index
              : orderIds.findIndex((id) => id === String(item.id));
            const mixedDropHandlers = {
              className:
                dragOver === dropIndex && dragFrom !== dropIndex
                  ? "landing-question-drop"
                  : undefined,
              onDragOver: (event) => {
                if (!reorder.canMove || dragFrom == null) return;
                event.preventDefault();
                setDragOver(dropIndex);
              },
              onDrop: (event) => {
                if (!reorder.canMove || dragFrom == null) return;
                event.preventDefault();
                if (mixedView) {
                  const reference = dragReferenceRef.current || playlistKeys;
                  const proposed = moveLandingPlaylistKeys(
                    reference,
                    dragFrom,
                    dropIndex,
                  );
                  const valid = validateLandingPlaylistPermutation(
                    reference,
                    playlistKeys,
                    proposed,
                  );
                  setDragFrom(null);
                  setDragOver(null);
                  if (!valid.ok || !proposed) {
                    dragReferenceRef.current = null;
                    setPreviewPlaylistKeys(null);
                    setActionError(
                      valid.error ||
                        "L’ordre de la playlist a changé. Rechargez puis réessayez.",
                    );
                    void refresh();
                    return;
                  }
                  if (proposed.join("\n") === playlistKeys.join("\n")) {
                    dragReferenceRef.current = null;
                    setPreviewPlaylistKeys(null);
                    return;
                  }
                  setPreviewPlaylistKeys(proposed);
                  void persistMixedOrder(valid.items);
                  return;
                }
                const reference = dragReferenceRef.current || orderIds;
                const proposed = moveLandingQuestionIds(
                  reference,
                  dragFrom,
                  dropIndex,
                );
                const valid = validateLandingQuestionPermutation(
                  reference,
                  orderIds,
                  proposed,
                );
                setDragFrom(null);
                setDragOver(null);
                if (!valid.ok || !proposed) {
                  dragReferenceRef.current = null;
                  setPreviewIds(null);
                  setActionError(
                    valid.error ||
                      "L’ordre de la playlist a changé. Rechargez puis réessayez.",
                  );
                  void refresh();
                  return;
                }
                if (proposed.join("\n") === orderIds.join("\n")) {
                  dragReferenceRef.current = null;
                  setPreviewIds(null);
                  return;
                }
                setPreviewIds(proposed);
                void persistOrder({ pollIds: valid.pollIds });
              },
            };
            const startDrag = (fromIndex, reference) => (event) => {
              if (!reorder.canMove) return;
              dragReferenceRef.current = reference.slice();
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", String(fromIndex));
              setDragFrom(fromIndex);
            };
            const endDrag = () => {
              if (reorderSavingRef.current) return;
              dragReferenceRef.current = null;
              setPreviewIds(null);
              setPreviewPlaylistKeys(null);
              setDragFrom(null);
              setDragOver(null);
            };
            const activityPosition =
              quizList.length > 0
                ? landingActivityDisplayPosition(
                    generalActivityPositions,
                    item.kind,
                    item.id,
                  )
                : null;
            if (item.kind === "quiz") {
              const quizPosition = activityPosition ?? (mixedView ? index + 1 : null);
              return (
                <li key={`quiz-${item.id}`} {...mixedDropHandlers}>
                  <AdvancedQuizBlock
                    quiz={item.quiz}
                    locked={eventLocked}
                    busy={busy || reorderSaving}
                    position={quizPosition}
                    canMove={!eventLocked && !viewFiltered}
                    canMoveUp={!eventLocked && !viewFiltered && index > 0}
                    canMoveDown={
                      !eventLocked && !viewFiltered && index < playlist.length - 1
                    }
                    reorderHandle={
                      mixedView && reorder.enabled ? (
                        <LandingQuestionDragHandle
                          canDrag={reorder.canMove}
                          position={quizPosition ?? index + 1}
                          label={`Déplacer le quiz ${quizPosition ?? index + 1}`}
                          onDragStart={startDrag(index, playlistKeys)}
                          onDragEnd={endDrag}
                        />
                      ) : null
                    }
                    onOpen={() => setQuizEditor({ mode: "edit", quiz: item.quiz })}
                    onDuplicate={() => void quizAction(item.id, "/duplicate", "POST")}
                    onDelete={() => void quizAction(item.id, "", "DELETE")}
                    onMoveUp={() => void movePlaylistItem(playlist, index, -1)}
                    onMoveDown={() => void movePlaylistItem(playlist, index, 1)}
                  />
                </li>
              );
            }
            const poll =
              activityPosition != null
                ? { ...item.poll, landingPosition: activityPosition }
                : item.poll;
            const mixedPlaylist = mixedView;
            const pollOrderIndex = orderIds.findIndex(
              (id) => id === String(poll.id),
            );
            const playlistIndex = mixedPlaylist ? index : pollOrderIndex;
            const handlePosition =
              activityPosition != null ? activityPosition : playlistIndex + 1;
            const actions = getRegiePlaylistActionState({
              isLocked: event?.isLocked,
              isLiveConsumed: event?.isLiveConsumed,
              isActivePoll:
                String(event?.activePollId || "") === String(poll.id),
              consultationMode: event?.consultationMode,
              voteState: event?.voteState,
              activePollId: event?.activePollId,
              pollId: poll.id,
              pollStatus: poll.status,
              pollType: poll.type,
              selfServiceOpen: event?.selfServiceOpen,
              selectedPollIds: event?.selfServiceSelectedPollIds,
              articleReferenced: poll.articleReferenced === true,
              indexZeroBased: pollOrderIndex >= 0 ? pollOrderIndex : index,
              totalPolls: ordered.length,
              voteCount: poll.voteCount,
              status: poll.status,
              leadsCount: poll.leadsCount,
              contestDrawsCount: poll.contestDrawsCount,
              contestWinnersCount: poll.contestWinnersCount,
              quizRevealed: poll.quizRevealed,
            });
            const up = mixedPlaylist
              ? { allowed: index > 0 }
              : landingQuestionDirectionState(orderIds, String(poll.id), "up");
            const down = mixedPlaylist
              ? { allowed: index < playlist.length - 1 }
              : landingQuestionDirectionState(
                  orderIds,
                  String(poll.id),
                  "down",
                );
            return (
              <li
                key={String(poll.id || poll.landingPosition)}
                {...mixedDropHandlers}
              >
                <LandingQuestionCard
                  poll={poll}
                  event={event}
                  reorderHandle={
                    reorder.enabled ? (
                      <LandingQuestionDragHandle
                        canDrag={reorder.canMove}
                        position={handlePosition}
                        onDragStart={startDrag(
                          mixedView ? index : pollOrderIndex,
                          mixedView ? playlistKeys : orderIds,
                        )}
                        onDragEnd={endDrag}
                      />
                    ) : null
                  }
                  reorderMoves={
                    reorder.enabled ? (
                      <LandingQuestionMoveButtons
                        canMove={reorder.canMove}
                        canUp={reorder.canMove && up.allowed}
                        canDown={reorder.canMove && down.allowed}
                        onUp={() =>
                          mixedPlaylist
                            ? void movePlaylistItem(playlist, index, -1)
                            : moveByDirection(String(poll.id), "up")
                        }
                        onDown={() =>
                          mixedPlaylist
                            ? void movePlaylistItem(playlist, index, 1)
                            : moveByDirection(String(poll.id), "down")
                        }
                      />
                    ) : null
                  }
                  actions={
                    <LandingQuestionActions
                      locked={eventLocked}
                      busy={busy || reorderSaving}
                      canDuplicate={canCreate}
                      deleteState={actions}
                      onEdit={() => void openEdit(poll)}
                      onDuplicate={() => openDuplicate(poll)}
                      onDelete={() => void deletePoll(poll)}
                    />
                  }
                />
              </li>
            );
          })}
        </ol>
      )}

      {visibleContests.length > 0 &&
      typeFilter !== ADVANCED_QUIZ_TYPE ? (
        <div
          data-testid="landing-contests-list"
          style={{ display: "grid", gap: "0.7rem" }}
        >
          {visibleContests.map((contest) => (
            <ContestBlock
              key={contest.id}
              contest={contest}
              locked={eventLocked}
              busy={busy}
              onOpen={(row) => setContestEditor({ mode: "edit", contest: row })}
              onDuplicate={() => void contestAction(contest.id, "/duplicate", "POST")}
              onDelete={() => void contestAction(contest.id, "", "DELETE")}
            />
          ))}
        </div>
      ) : null}

      {eventId ? (
        <AjouterQuestionLiveModal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          apiBase={apiBaseBrowser()}
          eventId={eventId}
          consultationMode={event?.consultationMode}
          title="Ajouter une question"
          submitLabel="Ajouter la question"
          allowLaunchNow={false}
          idPrefix="landing-add"
          onSuccess={async ({ pollId }) => {
            await afterCreate(pollId, "Question ajoutée.");
          }}
        />
      ) : null}

      {eventId && duplicateDraft ? (
        <AjouterQuestionLiveModal
          open={Boolean(duplicateDraft)}
          onClose={() => setDuplicateDraft(null)}
          apiBase={apiBaseBrowser()}
          eventId={eventId}
          consultationMode={event?.consultationMode}
          title="Dupliquer la question"
          submitLabel="Créer la copie"
          allowLaunchNow={false}
          initialDraft={duplicateDraft}
          idPrefix="landing-duplicate"
          onSuccess={async ({ pollId }) => {
            await afterCreate(pollId, "Copie créée.");
            setDuplicateDraft(null);
          }}
        />
      ) : null}

      {eventId ? (
        <AdvancedQuizEditor
          open={Boolean(quizEditor)}
          creating={quizEditor?.mode === "create"}
          eventId={eventId}
          quiz={
            quizEditor?.mode === "edit"
              ? quizList.find((quiz) => quiz.id === quizEditor.quiz?.id) || quizEditor.quiz
              : null
          }
          independentQuizzes={ordered.filter(
            (poll) => String(poll.type || "").toUpperCase() === "QUIZ",
          )}
          onClose={() => setQuizEditor(null)}
          onCreated={(created) => {
            setQuizEditor({ mode: "edit", quiz: created });
            notify("Quiz créé");
          }}
          onChanged={async () => {
            await refresh();
          }}
          onNotice={notify}
        />
      ) : null}

      {eventId ? (
        <ContestEditor
          open={Boolean(contestEditor)}
          creating={contestEditor?.mode === "create"}
          eventId={eventId}
          consultationMode={event?.consultationMode}
          contest={
            contestEditor?.mode === "edit"
              ? contestList.find((row) => row.id === contestEditor.contest?.id) ||
                contestEditor.contest
              : null
          }
          onClose={() => setContestEditor(null)}
          onCreated={(created) => {
            setContestEditor({ mode: "edit", contest: created });
            notify("Concours créé");
          }}
          onChanged={async () => {
            await refresh();
          }}
          onNotice={notify}
        />
      ) : null}

      {editPoll && editDraft && editGuard ? (
        <RegieEditQuestionModal
          open
          busy={busy}
          eventLocked={editGuard.eventLocked}
          draft={editDraft}
          guard={editGuard}
          error={editError}
          notice={editRemoteNotice}
          saveBlocked={
            editMissing ||
            Boolean(editRemoteNotice && !editConflictAck && !editMissing)
          }
          noticeActionLabel={
            editRemoteNotice && !editMissing && !editConflictAck && !eventLocked
              ? "J’ai consulté la situation"
              : null
          }
          onNoticeAction={() => setEditConflictAck(true)}
          historicalOptionCount={editDraft.historicalOptionCount}
          canEditTrigger={
            !editGuard.eventLocked &&
            Number(editPoll.voteCount || 0) === 0 &&
            (String(editDraft.type || "").toUpperCase() === "LEAD" ||
              String(editDraft.type || "").toUpperCase() === "CONTEST_ENTRY") &&
            (String(editDraft.type || "").toUpperCase() === "CONTEST_ENTRY" ||
              editGuard.canEditOptions)
          }
          usedFieldIds={usedFieldIds}
          usedOptionIdsByField={usedOptionIdsByField}
          onClose={() => {
            if (busy) return;
            setEditPoll(null);
            setEditDraft(null);
            setEditBaseline(null);
            setEditRemoteNotice(null);
            setEditMissing(false);
            setEditConflictAck(false);
            setEditError(null);
          }}
          saveLabel="Enregistrer les modifications"
          onSave={() => void saveEdit()}
          onQuestionChange={(question) =>
            setEditDraft((prev) => (prev ? { ...prev, question } : prev))
          }
          onDescriptionChange={(description) =>
            setEditDraft((prev) => (prev ? { ...prev, description } : prev))
          }
          onRatingChange={(patch) =>
            setEditDraft((prev) => (prev ? { ...prev, ...patch } : prev))
          }
          onTypeChange={(next) =>
            setEditDraft((prev) => {
              if (!prev) return prev;
              const type = String(next || "").toUpperCase();
              const involved = lotATypeTransitionInvolved(prev.type, type);
              if (involved) {
                const warning = lotATypeChangeWarning(prev, type);
                if (warning && !window.confirm(warning)) return prev;
              }
              const stash = involved
                ? stashPropositionsForTypeChange(prev, type)
                : prev.stashedPropositionOptions;
              const preparedOptions = involved
                ? draftOptionsForTypeChange(
                    { ...prev, stashedPropositionOptions: stash },
                    type,
                  )
                : prev.options;
              if (type === "RATING") {
                const scale = prev.ratingScale || "1_5";
                return {
                  ...prev,
                  type,
                  ratingScale: scale,
                  options: ratingScaleLabels(scale),
                  stashedPropositionOptions: stash,
                  formDefinition: null,
                  formTemplateKey: null,
                };
              }
              if (type === "OPEN_TEXT" || type === "WORD_CLOUD") {
                return {
                  ...prev,
                  type,
                  options: [],
                  openTextPublic: type === "OPEN_TEXT" ? prev.openTextPublic === true : false,
                  formDefinition: null,
                  formTemplateKey: null,
                };
              }
              if (type === "RANKING") {
                return {
                  ...prev,
                  type,
                  options:
                    Array.isArray(preparedOptions) && preparedOptions.length >= 2
                      ? preparedOptions
                      : ["", ""],
                  rankingShuffle: prev.rankingShuffle !== false,
                  stashedPropositionOptions: stash,
                  formDefinition: null,
                  formTemplateKey: null,
                };
              }
              const working = involved
                ? { ...prev, options: preparedOptions, stashedPropositionOptions: stash }
                : prev;
              if (type === "LEAD") {
                const defaults = defaultFormStateForPollKind("LEAD");
                return {
                  ...working,
                  type,
                  options: [...LEAD_DEFAULT_OPTIONS],
                  leadTriggerOrder: 0,
                  formDefinition: defaults.formDefinition,
                  formTemplateKey: defaults.formTemplateKey,
                };
              }
              if (type === "CONTEST_ENTRY") {
                const defaults = defaultFormStateForPollKind("CONTEST_ENTRY");
                return {
                  ...working,
                  type,
                  options: [...CONTEST_DEFAULT_OPTIONS],
                  leadTriggerOrder: 0,
                  contestPrize: working.contestPrize || "",
                  contestWinnerCount: normalizeContestWinnerCount(
                    working.contestWinnerCount,
                  ),
                  formDefinition: defaults.formDefinition,
                  formTemplateKey: defaults.formTemplateKey,
                };
              }
              return {
                ...working,
                type,
                formDefinition: null,
                formTemplateKey: null,
                options:
                  Array.isArray(working.options) && working.options.length >= 2
                    ? working.options
                    : ["", ""],
                quizCorrectOrder:
                  type === "QUIZ" ? 0 : working.quizCorrectOrder,
              };
            })
          }
          onOptionsChange={(options) =>
            setEditDraft((prev) => (prev ? { ...prev, options } : prev))
          }
          onOptionBindingsChange={(next) =>
            setEditDraft((prev) =>
              prev
                ? {
                    ...prev,
                    options: next.options,
                    quizCorrectOrder: next.quizCorrectOrder,
                    leadTriggerOrder: next.leadTriggerOrder,
                  }
                : prev,
            )
          }
          onOptionRemove={(index) =>
            setEditDraft((prev) => {
              if (!prev || prev.type === "CONTEST_ENTRY" || prev.options.length <= 2) {
                return prev;
              }
              const options = prev.options.filter((_, i) => i !== index);
              const shift = (order) => {
                const n = Number(order) || 0;
                if (n === index) return 0;
                if (n > index) return n - 1;
                return Math.min(n, Math.max(0, options.length - 1));
              };
              return {
                ...prev,
                options,
                quizCorrectOrder: shift(prev.quizCorrectOrder),
                leadTriggerOrder: shift(prev.leadTriggerOrder),
              };
            })
          }
          onLeadTriggerOrderChange={(leadTriggerOrder) =>
            setEditDraft((prev) => (prev ? { ...prev, leadTriggerOrder } : prev))
          }
          onQuizCorrectOrderChange={(quizCorrectOrder) =>
            setEditDraft((prev) => (prev ? { ...prev, quizCorrectOrder } : prev))
          }
          onContestPrizeChange={(contestPrize) =>
            setEditDraft((prev) => (prev ? { ...prev, contestPrize } : prev))
          }
          onContestWinnerCountChange={(value) =>
            setEditDraft((prev) =>
              prev
                ? {
                    ...prev,
                    contestWinnerCount: normalizeContestWinnerCount(value),
                  }
                : prev,
            )
          }
          onFormChange={(next) =>
            setEditDraft((prev) =>
              prev
                ? {
                    ...prev,
                    formTemplateKey: next.formTemplateKey,
                    formDefinition: next.formDefinition,
                  }
                : prev,
            )
          }
        />
      ) : null}
    </section>
  );
}

function LandingQuestionIcon({ children }) {
  return (
    <svg
      className="landing-question-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

function ArrowUpIcon() {
  return (
    <LandingQuestionIcon>
      <path d="M12 19V5" />
      <path d="M6 11l6-6 6 6" />
    </LandingQuestionIcon>
  );
}

function ArrowDownIcon() {
  return (
    <LandingQuestionIcon>
      <path d="M12 5v14" />
      <path d="M6 13l6 6 6-6" />
    </LandingQuestionIcon>
  );
}

function PencilIcon() {
  return (
    <LandingQuestionIcon>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </LandingQuestionIcon>
  );
}

function DuplicateIcon() {
  return (
    <LandingQuestionIcon>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M4 16V6a2 2 0 0 1 2-2h10" />
    </LandingQuestionIcon>
  );
}

function TrashIcon() {
  return (
    <LandingQuestionIcon>
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </LandingQuestionIcon>
  );
}

function LockIcon() {
  return (
    <LandingQuestionIcon>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </LandingQuestionIcon>
  );
}

function LandingQuestionActions({
  locked,
  busy,
  canDuplicate,
  deleteState,
  onEdit,
  onDuplicate,
  onDelete,
}) {
  const deleteBlocked = deleteState?.canDelete === false;
  const deleteUnavailable = busy || deleteBlocked;
  return (
    <div className="landing-question-actions-block">
      <div className="landing-question-actions" data-testid="landing-question-actions">
        <button
          type="button"
          className="landing-question-action"
          disabled={busy}
          aria-label={locked ? "Consulter la question" : "Modifier la question"}
          title={locked ? "Consulter la question" : "Modifier la question"}
          onClick={onEdit}
        >
          <PencilIcon />
          <span>{locked ? "Consulter" : "Modifier"}</span>
        </button>
        <button
          type="button"
          className="landing-question-action"
          disabled={busy || !canDuplicate}
          aria-label="Dupliquer la question"
          title="Dupliquer la question"
          onClick={onDuplicate}
        >
          <DuplicateIcon />
          <span>Dupliquer</span>
        </button>
        <button
          type="button"
          className={
            deleteUnavailable
              ? "landing-question-delete"
              : "landing-question-delete landing-question-delete--active"
          }
          disabled={deleteUnavailable}
          aria-label="Supprimer la question"
          title="Supprimer la question"
          onClick={onDelete}
        >
          <TrashIcon />
        </button>
      </div>
      {deleteBlocked && deleteState?.deleteBlockedReason ? (
        <p
          className="landing-question-delete-reason"
          data-testid="landing-question-delete-reason"
        >
          <span className="landing-question-delete-lock" aria-hidden>
            <LockIcon />
          </span>
          <span>{deleteState.deleteBlockedReason}</span>
        </p>
      ) : null}
    </div>
  );
}

/**
 * @param {{
 *   poll: Record<string, unknown> & { landingPosition?: number };
 *   event?: Record<string, unknown> | null;
 *   actions?: import("react").ReactNode;
 *   reorderHandle?: import("react").ReactNode;
 *   reorderMoves?: import("react").ReactNode;
 * }} props
 */
export function LandingQuestionCard({
  poll,
  event = null,
  actions = null,
  reorderHandle = null,
  reorderMoves = null,
}) {
  const typeKey = resolveLandingQuestionTypeKey(poll);
  const typeLabel = getLandingQuestionTypeLabel(poll);
  const state = describeLandingQuestionState(poll, event || {});
  const title =
    (typeof poll.question === "string" && poll.question.trim()) ||
    (typeof poll.title === "string" && poll.title.trim()) ||
    "";
  const description =
    typeof poll.description === "string" ? poll.description.trim() : "";
  const optionCount = readLandingQuestionOptionCount(poll);
  const voteCount = readLandingQuestionVoteCount(poll.voteCount);
  const position =
    typeof poll.landingPosition === "number" ? poll.landingPosition : null;

  return (
    <article
      className="landing-question-card"
      data-testid="landing-question-card"
      data-poll-id={String(poll.id || "")}
      data-position={position == null ? "" : String(position)}
      style={{
        ...landingAdminCardStyle,
        padding: "0.9rem 1rem",
        minWidth: 0,
      }}
    >
      <div className="landing-question-card-head">
        {reorderHandle}
        {position != null ? (
          <span
            data-testid="landing-question-position"
            style={{
              flex: "0 0 auto",
              minWidth: "1.8rem",
              height: "1.8rem",
              borderRadius: 999,
              display: "inline-grid",
              placeItems: "center",
              background: LANDING_ADMIN_PURPLE_SOFT,
              color: LANDING_ADMIN_PURPLE,
              fontSize: "0.78rem",
              fontWeight: 800,
            }}
          >
            {position}
          </span>
        ) : null}
        <span
          data-testid="landing-question-type"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.35rem",
            minWidth: 0,
            flex: "1 1 auto",
            color: LANDING_ADMIN_PURPLE,
            fontSize: "0.78rem",
            fontWeight: 750,
          }}
        >
          <span aria-hidden style={{ display: "inline-flex" }}>
            {KNOWN_ICON_TYPES.has(typeKey) ? (
              <QuestionTypeIcon type={typeKey} />
            ) : (
              <span
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 4,
                  border: `1.6px solid ${LANDING_ADMIN_PURPLE_BORDER}`,
                  display: "inline-block",
                }}
              />
            )}
          </span>
          {typeLabel}
        </span>
        {reorderMoves ? (
          <div className="landing-question-card-moves">{reorderMoves}</div>
        ) : null}
      </div>

      <div className="landing-question-card-states" data-testid="landing-question-state">
        <StateChip label={state.primaryLabel} emphasis />
        {state.badges.map((badge) => (
          <StateChip key={badge} label={badge} />
        ))}
      </div>

      {title ? (
        <h3
          data-testid="landing-question-title"
          style={{
            margin: 0,
            fontSize: "1rem",
            fontWeight: 750,
            color: "#0f172a",
            lineHeight: 1.4,
            overflowWrap: "anywhere",
          }}
        >
          {title}
        </h3>
      ) : (
        <p
          data-testid="landing-question-title-missing"
          style={{ margin: 0, color: "#64748b", fontSize: "0.9rem" }}
        >
          Intitulé non renseigné
        </p>
      )}

      {description ? (
        <p
          data-testid="landing-question-description"
          style={{
            margin: 0,
            color: "#475569",
            fontSize: "0.88rem",
            lineHeight: 1.45,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            overflowWrap: "anywhere",
          }}
        >
          {description}
        </p>
      ) : null}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.45rem 0.9rem",
          color: "#475569",
          fontSize: "0.82rem",
          fontWeight: 650,
        }}
      >
        {optionCount != null ? (
          <span data-testid="landing-question-options">
            {optionCount} réponse{optionCount > 1 ? "s" : ""}
          </span>
        ) : null}
        {voteCount != null ? (
          <span data-testid="landing-question-votes">
            {voteCount} vote{voteCount > 1 ? "s" : ""}
          </span>
        ) : null}
      </div>

      {actions}
    </article>
  );
}

function LandingQuestionDragHandle({
  canDrag,
  position,
  label,
  onDragStart,
  onDragEnd,
}) {
  const handleLabel = label || `Déplacer la question ${position}`;
  return (
    <button
      type="button"
      className="landing-question-drag-handle"
      draggable={canDrag}
      disabled={!canDrag}
      aria-label={handleLabel}
      title={handleLabel}
      data-testid="landing-question-drag-handle"
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <span aria-hidden>⋮⋮</span>
    </button>
  );
}

function LandingQuestionMoveButtons({ canMove, canUp, canDown, onUp, onDown }) {
  return (
    <div
      className="landing-question-reorder"
      data-testid="landing-question-reorder"
    >
      <button
        type="button"
        className="landing-question-move"
        disabled={!canMove || !canUp}
        aria-label="Monter la question"
        title="Monter la question"
        data-testid="landing-question-move-up"
        onClick={onUp}
      >
        <ArrowUpIcon />
      </button>
      <button
        type="button"
        className="landing-question-move"
        disabled={!canMove || !canDown}
        aria-label="Descendre la question"
        title="Descendre la question"
        data-testid="landing-question-move-down"
        onClick={onDown}
      >
        <ArrowDownIcon />
      </button>
    </div>
  );
}

/** @param {{ label: string; emphasis?: boolean }} props */
function StateChip({ label, emphasis = false }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        minHeight: 24,
        padding: "0.15rem 0.5rem",
        borderRadius: 999,
        border: `1px solid ${emphasis ? LANDING_ADMIN_PURPLE_BORDER : "#e2e8f0"}`,
        background: emphasis ? LANDING_ADMIN_PURPLE_SOFT : "#f8fafc",
        color: emphasis ? LANDING_ADMIN_PURPLE : "#475569",
        fontSize: "0.72rem",
        fontWeight: 750,
      }}
    >
      {label}
    </span>
  );
}
