"use client";

import { useMemo, useState } from "react";
import { QuestionTypeIcon } from "@/components/question-editor/QuestionTypeIcon";
import {
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_BORDER,
  LANDING_ADMIN_PURPLE_SOFT,
  landingAdminCardStyle,
} from "@/lib/landingAdminTheme";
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

const KNOWN_ICON_TYPES = new Set([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "QUIZ",
  "LEAD",
  "CONTEST_ENTRY",
]);

/**
 * Consultation des questions — GQ.3.1.
 * Les actions de gestion (GQ.3.2 / GQ.3.3) s’inséreront dans `actions`.
 *
 * @param {{
 *   polls?: unknown;
 *   event?: {
 *     consultationMode?: unknown;
 *     activePollId?: unknown;
 *     voteState?: unknown;
 *     liveState?: unknown;
 *     isLocked?: unknown;
 *     isLiveConsumed?: unknown;
 *     selfServiceOpen?: unknown;
 *     selfServiceSelectedPollIds?: unknown;
 *   } | null;
 *   loadError?: string | null;
 *   refreshing?: boolean;
 * }} props
 */
export function LandingQuestionsWorkspace({
  polls = [],
  event = null,
  loadError = null,
  refreshing = false,
}) {
  const [query, setQuery] = useState("");
  const ordered = useMemo(() => orderedLandingQuestions(polls), [polls]);
  const counters = useMemo(() => countLandingQuestions(ordered), [ordered]);
  const visible = useMemo(
    () => filterLandingQuestions(ordered, query),
    [ordered, query],
  );
  const locked =
    Boolean(event?.isLocked) ||
    String(event?.liveState || "").toUpperCase() === "FINISHED";
  const hasQuery = query.trim().length > 0;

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
      {locked ? (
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
          Événement verrouillé ou terminé : la liste reste consultable.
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

      <div
        data-testid="landing-questions-counters"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(8.5rem, 1fr))",
          gap: "0.65rem",
        }}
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
              padding: "0.85rem 0.95rem",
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

      <label
        style={{
          display: "grid",
          gap: "0.35rem",
          minWidth: 0,
        }}
      >
        <span
          style={{
            fontSize: "0.78rem",
            fontWeight: 750,
            color: "#475569",
          }}
        >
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

      {ordered.length === 0 ? (
        <div
          data-testid="landing-questions-empty"
          style={landingAdminCardStyle}
        >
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
          {visible.map((poll) => (
            <li key={String(poll.id || poll.landingPosition)}>
              <LandingQuestionCard poll={poll} event={event} />
            </li>
          ))}
        </ol>
      )}
    </section>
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

      {actions ? (
        <div data-testid="landing-question-actions">{actions}</div>
      ) : null}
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
