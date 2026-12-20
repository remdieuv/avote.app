"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { AjouterQuestionLiveModal } from "@/components/AjouterQuestionLiveModal";
import { RegieEditQuestionModal } from "@/components/question-editor/RegieEditQuestionModal";
import { QuestionTypeIcon } from "@/components/question-editor/QuestionTypeIcon";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  CONTEST_DEFAULT_OPTIONS,
  LEAD_DEFAULT_OPTIONS,
  normalizeContestWinnerCount,
} from "@/lib/createEventForm";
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
  describeLandingQuestionState,
  filterLandingQuestions,
  getLandingQuestionTypeLabel,
  orderedLandingQuestions,
  readLandingQuestionOptionCount,
  readLandingQuestionVoteCount,
  resolveLandingQuestionTypeKey,
} from "@/lib/landingQuestions";
import {
  isPollOpenForVotesClient,
  POLL_DESCRIPTION_VOTES_CONFIRM,
} from "@/lib/pollDescription";
import { pollTypeAllowsOptionEdit } from "@/lib/pollOptionsForm";
import {
  assertPollEditOptionsPersisted,
  buildRegiePollEditPayload,
} from "@/lib/regiePollEditPayload";
import { getRegiePollEditGuardState } from "@/lib/regiePollEditGuards";
import { getRegiePlaylistActionState } from "@/lib/regiePlaylistGuards";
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
 *   onRefresh?: () => Promise<void> | void;
 *   onNotice?: (message: string) => void;
 * }} props
 */
export function LandingQuestionsWorkspace({
  polls = [],
  event = null,
  eventId = null,
  loadError = null,
  refreshing = false,
  onRefresh,
  onNotice,
}) {
  const [query, setQuery] = useState("");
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

  const ordered = useMemo(() => orderedLandingQuestions(polls), [polls]);
  const counters = useMemo(() => countLandingQuestions(ordered), [ordered]);
  const visible = useMemo(
    () => filterLandingQuestions(ordered, query),
    [ordered, query],
  );
  const eventLocked = Boolean(event?.isLocked);
  const hasQuery = query.trim().length > 0;
  const canCreate = Boolean(eventId) && !eventLocked && !busy;

  const refresh = useCallback(async () => {
    if (typeof onRefresh !== "function") return null;
    return onRefresh();
  }, [onRefresh]);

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
      const okConfirm = window.confirm(POLL_DESCRIPTION_VOTES_CONFIRM);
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
  }, [editPoll, editDraft, ordered, event, refresh, refreshOrWarn, notify]);

  const deletePoll = useCallback(
    async (poll, actions) => {
      if (!poll?.id || busyRef.current || eventLocked) return;
      if (actions && actions.canDelete === false) return;
      const confirmMsg =
        (actions && actions.deleteConfirmMessage) ||
        "Supprimer cette question de la playlist ?";
      if (!window.confirm(confirmMsg)) return;
      busyRef.current = true;
      setBusy(true);
      setActionError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/polls/${encodeURIComponent(String(poll.id))}`,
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
    [eventLocked, refresh, refreshOrWarn, notify],
  );

  const afterCreate = useCallback(
    async (pollId, successLabel) => {
      const nextPolls = await refreshOrWarn();
      const created = Array.isArray(nextPolls)
        ? nextPolls.find((poll) => String(poll?.id || "") === String(pollId || ""))
        : null;
      const hidden = isQuestionHiddenBySearch(
        query,
        created,
        filterLandingQuestions,
      );
      notify(
        hidden
          ? `${successLabel} Elle est masquée par la recherche en cours.`
          : successLabel,
      );
    },
    [refreshOrWarn, query, notify],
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
          { id: "total", label: "Questions", value: counters.total },
          { id: "without-votes", label: "Sans vote", value: counters.withoutVotes },
          { id: "with-votes", label: "Avec votes", value: counters.withVotes },
        ].map((counter) => (
          <div
            key={counter.id}
            data-testid={`landing-questions-counter-${counter.id}`}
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
                color: "#64748b",
              }}
            >
              {counter.label}
            </p>
            <p
              style={{
                margin: "0.25rem 0 0",
                fontSize: "1.35rem",
                fontWeight: 800,
                color: "#0f172a",
              }}
            >
              {counter.value}
            </p>
          </div>
        ))}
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
            style={{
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
            }}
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
      </div>
      {eventLocked ? (
        <p
          data-testid="landing-questions-add-blocked"
          style={{ margin: 0, color: "#92400e", fontSize: "0.84rem", fontWeight: 650 }}
        >
          {LOCKED_CREATE_REASON}
        </p>
      ) : null}

      {ordered.length === 0 ? (
        <div data-testid="landing-questions-empty" style={landingAdminCardStyle}>
          <p style={{ margin: 0, fontWeight: 750, color: "#0f172a" }}>
            Aucune question pour cet événement.
          </p>
          <p style={{ margin: "0.35rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
            Les questions ajoutées apparaîtront ici, dans l’ordre de la file.
          </p>
        </div>
      ) : visible.length === 0 && hasQuery ? (
        <div
          data-testid="landing-questions-search-empty"
          style={landingAdminCardStyle}
        >
          <p style={{ margin: 0, fontWeight: 750, color: "#0f172a" }}>
            Aucune question ne correspond à cette recherche.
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
          {visible.map((poll, index) => {
            const playlistIndex = ordered.findIndex(
              (row) => String(row.id) === String(poll.id),
            );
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
              indexZeroBased: playlistIndex >= 0 ? playlistIndex : index,
              totalPolls: ordered.length,
              voteCount: poll.voteCount,
              status: poll.status,
              leadsCount: poll.leadsCount,
              contestDrawsCount: poll.contestDrawsCount,
              contestWinnersCount: poll.contestWinnersCount,
              quizRevealed: poll.quizRevealed,
            });
            return (
              <li key={String(poll.id || poll.landingPosition)}>
                <LandingQuestionCard
                  poll={poll}
                  event={event}
                  actions={
                    <LandingQuestionActions
                      locked={eventLocked}
                      busy={busy}
                      canDuplicate={canCreate}
                      deleteState={actions}
                      onEdit={() => void openEdit(poll)}
                      onDuplicate={() => openDuplicate(poll)}
                      onDelete={() => void deletePoll(poll, actions)}
                    />
                  }
                />
              </li>
            );
          })}
        </ol>
      )}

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

      {editPoll && editDraft && editGuard ? (
        <RegieEditQuestionModal
          open
          busy={busy}
          eventLocked={editGuard.eventLocked}
          draft={editDraft}
          guard={editGuard}
          error={editError}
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
          onTypeChange={(next) =>
            setEditDraft((prev) => {
              if (!prev) return prev;
              const type = String(next || "").toUpperCase();
              if (type === "LEAD") {
                const defaults = defaultFormStateForPollKind("LEAD");
                return {
                  ...prev,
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
                  ...prev,
                  type,
                  options: [...CONTEST_DEFAULT_OPTIONS],
                  leadTriggerOrder: 0,
                  contestPrize: prev.contestPrize || "",
                  contestWinnerCount: normalizeContestWinnerCount(
                    prev.contestWinnerCount,
                  ),
                  formDefinition: defaults.formDefinition,
                  formTemplateKey: defaults.formTemplateKey,
                };
              }
              return {
                ...prev,
                type,
                formDefinition: null,
                formTemplateKey: null,
                options:
                  Array.isArray(prev.options) && prev.options.length >= 2
                    ? prev.options
                    : ["", ""],
                quizCorrectOrder:
                  type === "QUIZ" ? 0 : prev.quizCorrectOrder,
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
  return (
    <div>
      <div className="landing-question-actions" data-testid="landing-question-actions">
        <button type="button" disabled={busy} onClick={onEdit}>
          {locked ? "Consulter" : "Modifier"}
        </button>
        <button
          type="button"
          disabled={busy || !canDuplicate}
          onClick={onDuplicate}
        >
          Dupliquer
        </button>
        <button
          type="button"
          disabled={busy || deleteBlocked}
          onClick={onDelete}
        >
          Supprimer
        </button>
      </div>
      {deleteBlocked && deleteState?.deleteBlockedReason ? (
        <p
          data-testid="landing-question-delete-reason"
          style={{
            margin: "0.45rem 0 0",
            color: "#92400e",
            fontSize: "0.8rem",
            fontWeight: 650,
          }}
        >
          {deleteState.deleteBlockedReason}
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
 * }} props
 */
export function LandingQuestionCard({ poll, event = null, actions = null }) {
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
      data-testid="landing-question-card"
      data-poll-id={String(poll.id || "")}
      data-position={position == null ? "" : String(position)}
      style={{
        ...landingAdminCardStyle,
        padding: "0.9rem 1rem",
        display: "grid",
        gap: "0.55rem",
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.45rem 0.65rem",
          minWidth: 0,
        }}
      >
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
        <span
          data-testid="landing-question-state"
          style={{
            marginLeft: "auto",
            display: "inline-flex",
            flexWrap: "wrap",
            gap: "0.3rem",
            justifyContent: "flex-end",
          }}
        >
          <StateChip label={state.primaryLabel} emphasis />
          {state.badges.map((badge) => (
            <StateChip key={badge} label={badge} />
          ))}
        </span>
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

      {actions ? <div>{actions}</div> : null}
    </article>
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
