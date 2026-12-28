"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  chronoRestantSecondes,
  formatCountdownVerbose,
  syncQuestionTimerClockOffset,
} from "@/lib/chronoFormat";
import {
  estPollNotation,
  optionsNotationOrdonnees,
} from "@/lib/notationPoll";
import {
  LIVE_UX_BODY_RESULTS_VOTES_OPEN,
  getScreenResultsPillLabel,
} from "@/lib/liveStateUx";
import {
  formatScreenQuestionProgressLabel,
  getScreenDiffusionLabel,
} from "@/lib/diffusionUx";
import {
  getParticipantResultsOptionBadgeLabel,
  getResultsLeadTieInfo,
} from "@/lib/participantLiveFlow";
import { isLeadCrmPoll } from "@/lib/leadContestLiveFlow";
import { formatTestModeVoteCountLabel } from "@/lib/testModeResultsMask";
import { API_URL } from "@/lib/config";
import { PollQuestionDescription } from "@/components/PollQuestionDescription";
import {
  getPublicOpenTextView,
  getPublicRankingView,
  getPublicRatingView,
  getPublicWordCloudTerms,
} from "@/lib/diffusionUx";
import {
  participantFetchInit,
  resolveRehearsalTokenForSlug,
} from "@/lib/publicTestParticipation";
import { formatStat } from "@/lib/ratingRanking";

const RESULTATS_TOP_N = 8;

function votesOption(o) {
  return Number(o.voteCount ?? o.votes ?? 0) || 0;
}

function contestEligibleCountFromPoll(poll) {
  const opts = Array.isArray(poll?.options) ? poll.options : [];
  const triggerId = String(poll?.leadTriggerOptionId || "");
  if (!triggerId) return 0;
  const trigger = opts.find((o) => String(o?.id || "") === triggerId);
  return Number(trigger?.voteCount ?? trigger?.votes ?? 0) || 0;
}

function preparerLignesResultats(triDesc) {
  if (triDesc.length <= RESULTATS_TOP_N) {
    return triDesc.map((opt) => ({ kind: "option", opt }));
  }
  const tete = triDesc.slice(0, RESULTATS_TOP_N);
  const reste = triDesc.slice(RESULTATS_TOP_N);
  const votesAutres = reste.reduce((s, o) => s + votesOption(o), 0);
  return [
    ...tete.map((opt) => ({ kind: "option", opt })),
    {
      kind: "autres",
      votes: votesAutres,
      nbAutres: reste.length,
    },
  ];
}

const PILL_LIVE = {
  bg: "rgba(59, 130, 246, 0.22)",
  color: "#93c5fd",
  border: "1px solid rgba(59, 130, 246, 0.5)",
};

const PILL_FINAL = {
  bg: "rgba(100, 116, 139, 0.28)",
  color: "#cbd5e1",
  border: "1px solid rgba(148, 163, 184, 0.45)",
};

const PILL_NOTATION_LIVE = {
  bg: "rgba(6, 182, 212, 0.18)",
  color: "#5eead4",
  border: "1px solid rgba(34, 211, 238, 0.45)",
};

const PILL_NOTATION_FINAL = {
  bg: "rgba(100, 116, 139, 0.28)",
  color: "#cbd5e1",
  border: "1px solid rgba(148, 163, 184, 0.45)",
};

/**
 * Résultats pour échelle / notation : moyenne + histogramme compact, sans gagnant.
 */
function ScreenResultsNotation({
  shell,
  poll,
  chronometreApi,
  chronoTick,
  voteOuvertResultats,
  barsAnimated,
  questionProgress = null,
}) {
  const isTestMode = poll?.eventIsLiveConsumed === false;
  const chronoClockSlotRef = useRef({
    offsetMs: 0,
    serverNow: /** @type {string | null} */ (null),
    startedAt: /** @type {string | null} */ (null),
  });
  const secondesChronoVote = useMemo(() => {
    void chronoTick;
    const offset = syncQuestionTimerClockOffset(
      chronometreApi ?? null,
      chronoClockSlotRef.current,
    );
    return chronoRestantSecondes(chronometreApi ?? null, Date.now(), offset);
  }, [chronometreApi, chronoTick]);

  const ord = useMemo(
    () => optionsNotationOrdonnees(poll?.options ?? []),
    [poll?.options],
  );

  const totalVotes = useMemo(
    () =>
      ord.reduce((sum, { opt }) => sum + (votesOption(opt) || 0), 0),
    [ord],
  );

  const moyenne = useMemo(() => {
    if (totalVotes === 0) return null;
    let s = 0;
    for (const { opt, valeur } of ord) {
      s += valeur * votesOption(opt);
    }
    return s / totalVotes;
  }, [ord, totalVotes]);

  const distribution = useMemo(() => {
    const rows = ord
      .map(({ opt, valeur }) => ({
        opt,
        valeur,
        v: votesOption(opt),
      }))
      .filter((r) => r.v > 0)
      .sort((a, b) => a.valeur - b.valeur);
    const maxC = rows.length > 0 ? Math.max(...rows.map((r) => r.v)) : 0;
    return { rows, maxC };
  }, [ord]);

  const nbPaliersSansVote = ord.filter(({ opt }) => votesOption(opt) === 0).length;

  const questionAffichee =
    (typeof poll?.question === "string" && poll.question) ||
    (typeof poll?.title === "string" && poll.title) ||
    "Sondage";

  const pill = voteOuvertResultats ? PILL_NOTATION_LIVE : PILL_NOTATION_FINAL;
  const titrePrincipal = voteOuvertResultats
    ? "Note moyenne en direct"
    : "Note finale";

  const barScaleDone =
    !voteOuvertResultats || barsAnimated ? 1 : 0;
  const barMotionTransition = voteOuvertResultats
    ? "transform 520ms cubic-bezier(0.33, 1, 0.68, 1)"
    : "none";

  const ligneChrono = voteOuvertResultats ? (
    chronometreApi && !chronometreApi.isPaused ? (
      <span style={{ color: "#64748b", fontWeight: 600 }}>
        Chrono résultats{" "}
        <span style={{ color: "#94a3b8", fontWeight: 700 }}>·</span>{" "}
        <span
          style={{
            fontVariantNumeric: "tabular-nums",
            fontWeight: 800,
            color:
              secondesChronoVote !== null && secondesChronoVote <= 10
                ? "#fb7185"
                : "#cbd5e1",
          }}
        >
          {secondesChronoVote !== null
            ? formatCountdownVerbose(secondesChronoVote)
            : "—"}
        </span>
      </span>
    ) : (
      <span style={{ color: "#64748b", fontWeight: 600 }}>
        Vote ouvert · résultats visibles
      </span>
    )
  ) : null;

  const formatNote = (x) =>
    x == null ? "—" : x.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

  return (
    <main style={{ ...shell, textAlign: "left" }}>
      {isTestMode ? (
        <div
          style={{
            position: "fixed",
            top: 14,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 2147483647,
            pointerEvents: "none",
            background: "rgba(0,0,0,0.55)",
            color: "#f8fafc",
            border: "1px solid rgba(148,163,184,0.35)",
            borderRadius: 9999,
            padding: "0.35rem 0.8rem",
            fontWeight: 900,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            fontSize: "0.78rem",
          }}
          aria-hidden
        >
          MODE TEST
        </div>
      ) : null}
      {isTestMode ? (
        <p
          style={{
            margin: "0.35rem 0 0 0",
            fontSize: "0.86rem",
            color: "#94a3b8",
            fontWeight: 700,
          }}
        >
          Mode TEST actif : résultats et exports limités.
        </p>
      ) : null}
      {isTestMode ? (
        <p
          style={{
            margin: "0.35rem 0 0 0",
            fontSize: "0.86rem",
            color: "#94a3b8",
            fontWeight: 700,
          }}
        >
          Mode TEST actif : résultats et exports limités.
        </p>
      ) : null}
      <header
        style={{
          alignSelf: "stretch",
          marginBottom: "clamp(0.85rem, 2vw, 1.25rem)",
          paddingBottom: "clamp(0.55rem, 1.2vw, 0.85rem)",
          borderBottom: "1px solid rgba(148, 163, 184, 0.18)",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "baseline",
            gap: "0.5rem clamp(0.65rem, 1.4vw, 1rem)",
            marginBottom: "0.45rem",
          }}
        >
          <span
            style={{
              display: "inline-block",
              fontSize: "clamp(0.85rem, 2vw, 1.15rem)",
              fontWeight: 900,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              padding: "0.35rem 0.75rem",
              borderRadius: "9999px",
              background: pill.bg,
              color: pill.color,
              border: pill.border,
            }}
          >
            {formatScreenQuestionProgressLabel(questionProgress, "results") ||
              getScreenResultsPillLabel(voteOuvertResultats)}
          </span>
          {voteOuvertResultats ? (
            ligneChrono
          ) : (
            <span
              style={{
                fontSize: "clamp(0.8rem, 1.55vw, 0.95rem)",
                fontWeight: 600,
                color: "#64748b",
              }}
            >
              {getScreenResultsPillLabel(false)}
            </span>
          )}
        </div>

        <h1
          style={{
            margin: 0,
            fontSize: "clamp(1.45rem, 4vw, 2.6rem)",
            fontWeight: 800,
            lineHeight: 1.12,
            letterSpacing: "-0.03em",
            color: "#f0fdfa",
          }}
        >
          {titrePrincipal}
        </h1>

        <p
          style={{
            margin: "clamp(0.4rem, 1.1vw, 0.65rem) 0 0 0",
            fontSize: "clamp(0.92rem, 2.1vw, 1.12rem)",
            fontWeight: 600,
            color: "#94a3b8",
            lineHeight: 1.35,
          }}
        >
          {questionAffichee}
        </p>
        <PollQuestionDescription
          description={poll?.description}
          variant="screen"
          style={{
            marginTop: "0.25rem",
            fontSize: "clamp(0.82rem, 1.8vw, 1rem)",
            color: "rgba(148, 163, 184, 0.95)",
            maxWidth: "40ch",
          }}
        />

        {voteOuvertResultats ? (
          <p
            style={{
              margin: "0.35rem 0 0 0",
              fontSize: "clamp(0.8rem, 1.55vw, 0.95rem)",
              fontWeight: 600,
              color: "#64748b",
            }}
          >
            Les votes continuent
          </p>
        ) : null}

        <div
          style={{
            marginTop: "clamp(1rem, 2.5vw, 1.5rem)",
            padding: "clamp(1rem, 2.5vw, 1.35rem) clamp(1.1rem, 3vw, 1.75rem)",
            borderRadius: "16px",
            background:
              "linear-gradient(165deg, rgba(13, 148, 136, 0.2) 0%, rgba(15, 23, 42, 0.75) 100%)",
            border: "1px solid rgba(45, 212, 191, 0.35)",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "clamp(0.72rem, 1.4vw, 0.88rem)",
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#99f6e4",
            }}
          >
            {voteOuvertResultats ? "Moyenne actuelle" : "Moyenne"}
          </p>
          <p
            style={{
              margin: "0.35rem 0 0 0",
              fontSize: "clamp(3rem, 14vw, 6rem)",
              fontWeight: 900,
              fontVariantNumeric: "tabular-nums",
              lineHeight: 1,
              color: "#f0fdfa",
              letterSpacing: "-0.04em",
            }}
          >
            {formatNote(moyenne)}
          </p>
          <p
            style={{
              margin: "0.65rem 0 0 0",
              fontSize: "clamp(0.88rem, 2vw, 1.05rem)",
              fontWeight: 600,
              color: "#94a3b8",
            }}
          >
            {totalVotes} vote{totalVotes !== 1 ? "s" : ""} au total
          </p>
        </div>
      </header>

      <section
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          gap: "0.65rem",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "clamp(0.65rem, 1.2vw, 0.78rem)",
            fontWeight: 700,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "#64748b",
          }}
        >
          Répartition des notes
        </p>

        {distribution.rows.length === 0 ? (
          <p
            style={{
              margin: 0,
              fontSize: "clamp(0.92rem, 2vw, 1.1rem)",
              color: "#64748b",
              fontWeight: 600,
            }}
          >
            Pas encore de votes sur cette échelle.
          </p>
        ) : (
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "flex",
              flexDirection: "column",
              gap: "clamp(0.4rem, 1vw, 0.55rem)",
              overflow: "auto",
              flex: 1,
              minHeight: 0,
            }}
          >
            {distribution.rows.map(({ opt, valeur, v }) => {
              const h =
                distribution.maxC > 0
                  ? Math.round((v / distribution.maxC) * 100)
                  : 0;
              return (
                <li
                  key={opt.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(2.5rem, 4rem) 1fr minmax(4.5rem, auto)",
                    alignItems: "center",
                    gap: "0.5rem 0.75rem",
                    padding: "0.38rem 0.45rem",
                    background: "rgba(30, 41, 59, 0.45)",
                    borderRadius: "10px",
                    border: "1px solid rgba(148, 163, 184, 0.12)",
                  }}
                >
                  <span
                    style={{
                      fontWeight: 800,
                      fontSize: "0.95rem",
                      color: "#e2e8f0",
                      textAlign: "center",
                    }}
                  >
                    {opt.label}
                  </span>
                  <div
                    style={{
                      height: "clamp(10px, 1.6vw, 14px)",
                      background: "rgba(148, 163, 184, 0.18)",
                      borderRadius: "9999px",
                      overflow: "hidden",
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        width: `${h}%`,
                        height: "100%",
                        background:
                          "linear-gradient(90deg, #0d9488, #5eead4)",
                        borderRadius: "9999px",
                        transform: `scaleX(${barScaleDone})`,
                        transformOrigin: "left center",
                        transition: barMotionTransition,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      color: "#94a3b8",
                      textAlign: "right",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {v === 1 ? "1 vote" : `${v} votes`}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {nbPaliersSansVote > 0 && totalVotes > 0 ? (
          <p
            style={{
              margin: "0.35rem 0 0 0",
              fontSize: "0.72rem",
              color: "#64748b",
              fontWeight: 500,
            }}
          >
            {nbPaliersSansVote} palier{nbPaliersSansVote !== 1 ? "s" : ""} sans
            vote non affiché{nbPaliersSansVote !== 1 ? "s" : ""}.
          </p>
        ) : null}
      </section>
    </main>
  );
}

/**
 * Écran projection : résultats (observation passive, barres).
 * @param {{
 *   shell: Record<string, unknown>;
 *   poll: Record<string, unknown>;
 *   chronometreApi: Record<string, unknown> | null | undefined;
 *   chronoTick: number;
 *   voteOuvertResultats: boolean;
 *   barsAnimated: boolean;
 * }} props
 */
function ScreenResultsChoixClassiques({
  shell,
  poll,
  chronometreApi,
  chronoTick,
  voteOuvertResultats,
  barsAnimated,
  questionProgress = null,
}) {
  const isTestMode = poll?.eventIsLiveConsumed === false;
  const chronoClockSlotRef = useRef({
    offsetMs: 0,
    serverNow: /** @type {string | null} */ (null),
    startedAt: /** @type {string | null} */ (null),
  });
  const secondesChronoVote = useMemo(() => {
    void chronoTick;
    const offset = syncQuestionTimerClockOffset(
      chronometreApi ?? null,
      chronoClockSlotRef.current,
    );
    return chronoRestantSecondes(chronometreApi ?? null, Date.now(), offset);
  }, [chronometreApi, chronoTick]);

  const pollOptions = poll?.options ?? [];
  const isQuiz = String(poll?.type || "").toUpperCase() === "QUIZ";
  const quizRevealed = Boolean(poll?.quizRevealed);
  const totalVotes = pollOptions.reduce(
    (sum, o) => sum + (Number(o.voteCount ?? o.votes ?? 0) || 0),
    0,
  );
  const leadTieInfo = getResultsLeadTieInfo(pollOptions);
  const maxVotes = pollOptions.length > 0 ? leadTieInfo.maxVotes : -1;
  const resultsLeadIsTie = leadTieInfo.tiedCount >= 2;

  const optionsSorted = [...pollOptions].sort(
    (a, b) =>
      (Number(b.voteCount ?? b.votes ?? 0) || 0) -
      (Number(a.voteCount ?? a.votes ?? 0) || 0),
  );

  const lignesResultats = preparerLignesResultats(optionsSorted);
  const compact = pollOptions.length > 6;
  const gapList = compact
    ? "clamp(0.45rem, 1.1vw, 0.72rem)"
    : "clamp(0.72rem, 1.6vw, 1.15rem)";
  const padBloc = compact
    ? "clamp(0.5rem, 1vw, 0.72rem)"
    : "clamp(0.65rem, 1.4vw, 0.95rem)";
  const fsLabel = compact
    ? "clamp(0.95rem, 2.2vw, 1.55rem)"
    : "clamp(1.1rem, 2.6vw, 1.88rem)";
  const fsPct = compact
    ? "clamp(0.82rem, 1.6vw, 1.25rem)"
    : "clamp(0.92rem, 1.85vw, 1.4rem)";
  const barH = compact
    ? "clamp(11px, 1.8vw, 18px)"
    : "clamp(14px, 2.2vw, 24px)";

  const pill = voteOuvertResultats ? PILL_LIVE : PILL_FINAL;
  const progressLabel =
    formatScreenQuestionProgressLabel(questionProgress, "results") ||
    getScreenDiffusionLabel("RESULTS");

  const ligneVoteChrono = (() => {
    if (!voteOuvertResultats) return null;
    const resultLabel = getScreenDiffusionLabel("RESULTS");
    if (!chronometreApi) {
      return (
        <span style={{ color: "#64748b", fontWeight: 600 }}>
          {resultLabel}
        </span>
      );
    }
    if (chronometreApi.isPaused) {
      return (
        <span style={{ color: "#64748b", fontWeight: 600 }}>
          {resultLabel}{" "}
          <span style={{ color: "#94a3b8", fontWeight: 700 }}>•</span> Pause
        </span>
      );
    }
    const t =
      secondesChronoVote !== null
        ? formatCountdownVerbose(secondesChronoVote)
        : "—";
    const urgent =
      secondesChronoVote !== null && secondesChronoVote <= 10;
    return (
      <span style={{ color: "#64748b", fontWeight: 600 }}>
        {resultLabel}{" "}
        <span style={{ color: "#94a3b8", fontWeight: 700 }}>•</span>{" "}
        <span
          style={{
            fontVariantNumeric: "tabular-nums",
            fontWeight: 800,
            color: urgent ? "#fb7185" : "#cbd5e1",
          }}
        >
          {t}
        </span>
      </span>
    );
  })();

  const questionAffichee =
    (typeof poll?.question === "string" && poll.question) ||
    (typeof poll?.title === "string" && poll.title) ||
    "Sondage";

  const barFillPct = (percentRaw) => Math.min(100, percentRaw);
  /** Live : scaleX 0→1 + ease-out long ; final : barre pleine sans transition */
  const barScaleDone =
    !voteOuvertResultats || barsAnimated
      ? 1
      : 0;
  const barMotionTransition = voteOuvertResultats
    ? "transform 720ms cubic-bezier(0.33, 1, 0.68, 1)"
    : "none";

  return (
    <main style={{ ...shell, textAlign: "left" }}>
      {isTestMode ? (
        <div
          style={{
            position: "fixed",
            top: 14,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 2147483647,
            pointerEvents: "none",
            background: "rgba(0,0,0,0.55)",
            color: "#f8fafc",
            border: "1px solid rgba(148,163,184,0.35)",
            borderRadius: 9999,
            padding: "0.35rem 0.8rem",
            fontWeight: 900,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            fontSize: "0.78rem",
          }}
          aria-hidden
        >
          MODE TEST
        </div>
      ) : null}
      <header
        style={{
          alignSelf: "stretch",
          marginBottom: compact
            ? "clamp(0.72rem, 1.6vw, 1.05rem)"
            : "clamp(0.95rem, 2vw, 1.35rem)",
          paddingBottom: "clamp(0.55rem, 1.2vw, 0.85rem)",
          borderBottom: "1px solid rgba(148, 163, 184, 0.18)",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "baseline",
            gap: "0.5rem clamp(0.65rem, 1.4vw, 1rem)",
            marginBottom: "0.4rem",
          }}
        >
          <span
            style={{
              display: "inline-block",
              fontSize: "clamp(0.85rem, 2vw, 1.15rem)",
              fontWeight: 900,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              padding: "0.35rem 0.75rem",
              borderRadius: "9999px",
              background: pill.bg,
              color: pill.color,
              border: pill.border,
              opacity: 0.95,
            }}
          >
            {progressLabel}
          </span>

          {voteOuvertResultats ? (
            <span
              style={{
                fontSize: "clamp(0.8rem, 1.55vw, 0.95rem)",
                letterSpacing: "-0.01em",
              }}
            >
              {ligneVoteChrono}
            </span>
          ) : (
            <span
              style={{
                fontSize: "clamp(0.8rem, 1.55vw, 0.95rem)",
                fontWeight: 600,
                color: "#64748b",
              }}
            >
              {getScreenResultsPillLabel(false)}
            </span>
          )}
        </div>

        <h1
          style={{
            margin: 0,
            fontSize: compact
              ? "clamp(1.45rem, 4vw, 2.55rem)"
              : "clamp(1.75rem, 4.5vw, 3rem)",
            fontWeight: 800,
            lineHeight: 1.12,
            letterSpacing: "-0.025em",
            color: "#f8fafc",
          }}
        >
          {questionAffichee}
        </h1>
        <PollQuestionDescription
          description={poll?.description}
          variant="screen"
          style={{
            marginTop: "0.3rem",
            fontSize: compact
              ? "clamp(0.85rem, 2vw, 1.15rem)"
              : "clamp(0.95rem, 2.3vw, 1.35rem)",
            maxWidth: "40ch",
          }}
        />
        {voteOuvertResultats ? (
          <p
            style={{
              margin: "clamp(0.35rem, 1vw, 0.55rem) 0 0 0",
              fontSize: "clamp(0.78rem, 1.5vw, 0.92rem)",
              fontWeight: 600,
              color: "#64748b",
            }}
          >
            {LIVE_UX_BODY_RESULTS_VOTES_OPEN}
          </p>
        ) : null}
      </header>

      <ul
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          gap: gapList,
          overflow: "auto",
        }}
      >
        {lignesResultats.map((row) => {
          if (row.kind === "option") {
            const opt = row.opt;
            const optVotes = votesOption(opt);
            const percentRaw =
              totalVotes > 0 ? (optVotes / totalVotes) * 100 : 0;
            const percentRounded = Math.round(percentRaw * 10) / 10;
            const percentLabel =
              percentRounded === 0
                ? "0"
                : Number.isInteger(percentRounded)
                  ? String(percentRounded)
                  : percentRounded.toFixed(1);
            const isWinner = maxVotes > 0 && optVotes === maxVotes;
            const isQuizCorrect = isQuiz && quizRevealed && Boolean(opt?.isCorrect);
            const optionBadgeLabel = getParticipantResultsOptionBadgeLabel({
              voteOuvert: voteOuvertResultats,
              isQuiz,
              quizRevealed,
              isCorrect: Boolean(opt?.isCorrect),
              isWinner,
              isTie: isWinner && resultsLeadIsTie,
            });
            const fillW = barFillPct(percentRaw);

            return (
              <li
                key={opt.id}
                style={{
                  flexShrink: 0,
                  ...(isQuizCorrect
                    ? {
                        padding: padBloc,
                        background: "rgba(34, 197, 94, 0.14)",
                        borderRadius: "12px",
                        borderLeft: "5px solid #22c55e",
                      }
                    : isWinner
                    ? {
                        padding: padBloc,
                        background: "rgba(234, 179, 8, 0.09)",
                        borderRadius: "12px",
                        borderLeft: "5px solid #eab308",
                      }
                    : {
                        padding: padBloc,
                        background: "rgba(30, 41, 59, 0.4)",
                        borderRadius: "12px",
                        border: "1px solid rgba(148, 163, 184, 0.1)",
                      }),
                  opacity:
                    isQuiz && quizRevealed && !isQuizCorrect
                      ? 0.52
                      : 1,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.9rem",
                    marginBottom: "0.42rem",
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.65rem",
                      flexWrap: "wrap",
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        fontSize: fsLabel,
                        fontWeight: 700,
                        color: isQuizCorrect
                          ? "#86efac"
                          : isWinner
                            ? "#fef08a"
                            : "#e2e8f0",
                      }}
                    >
                      {opt.label}
                    </span>
                    {optionBadgeLabel ? (
                      <span
                        style={{
                          fontSize: "clamp(0.65rem, 1.15vw, 0.82rem)",
                          fontWeight: 800,
                          textTransform: "uppercase",
                          letterSpacing: "0.07em",
                          color: isQuizCorrect ? "#14532d" : "#422006",
                          background: isQuizCorrect
                            ? "linear-gradient(180deg, #86efac, #4ade80)"
                            : "linear-gradient(180deg, #facc15, #eab308)",
                          padding: "0.22rem 0.65rem",
                          borderRadius: "9999px",
                        }}
                      >
                        {optionBadgeLabel}
                      </span>
                    ) : null}
                  </span>
                  <span
                    style={{
                      fontSize: fsPct,
                      fontWeight: 600,
                      color: isQuizCorrect
                        ? "#4ade80"
                        : isWinner
                          ? "#fde047"
                          : "#94a3b8",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {isTestMode ? (
                      formatTestModeVoteCountLabel(optVotes)
                    ) : (
                      <>
                        {percentLabel}% · {optVotes} vote
                        {optVotes !== 1 ? "s" : ""}
                      </>
                    )}
                  </span>
                </div>
                <div
                  style={{
                    width: "100%",
                    height: barH,
                    background: "rgba(148, 163, 184, 0.2)",
                    borderRadius: "9999px",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${fillW}%`,
                      height: "100%",
                      background: isQuizCorrect
                        ? "linear-gradient(90deg, #16a34a, #4ade80)"
                        : isWinner
                          ? "linear-gradient(90deg, #ca8a04, #eab308)"
                          : "linear-gradient(90deg, #2563eb, #60a5fa)",
                      borderRadius: "9999px",
                      transform: `scaleX(${barScaleDone})`,
                      transformOrigin: "left center",
                      transition: barMotionTransition,
                    }}
                  />
                </div>
              </li>
            );
          }

          const optVotes = row.votes;
          const percentRaw =
            totalVotes > 0 ? (optVotes / totalVotes) * 100 : 0;
          const percentRounded = Math.round(percentRaw * 10) / 10;
          const percentLabel =
            percentRounded === 0
              ? "0"
              : Number.isInteger(percentRounded)
                ? String(percentRounded)
                : percentRounded.toFixed(1);
          const isWinner = maxVotes > 0 && optVotes === maxVotes;
          const fillW = barFillPct(percentRaw);

          return (
            <li
              key="__autres__"
              style={{
                flexShrink: 0,
                ...(isWinner
                  ? {
                      padding: padBloc,
                      background: "rgba(234, 179, 8, 0.09)",
                      borderRadius: "12px",
                      borderLeft: "5px solid #eab308",
                    }
                  : {
                      padding: padBloc,
                      background: "rgba(30, 41, 59, 0.4)",
                      borderRadius: "12px",
                      border: "1px solid rgba(148, 163, 184, 0.1)",
                    }),
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.9rem",
                  marginBottom: "0.42rem",
                  flexWrap: "wrap",
                }}
              >
                <span
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.15rem",
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      fontSize: fsLabel,
                      fontWeight: 700,
                      color: isWinner ? "#fef08a" : "#e2e8f0",
                    }}
                  >
                    Autres réponses
                  </span>
                  <span
                    style={{
                      fontSize: "clamp(0.72rem, 1.2vw, 0.9rem)",
                      color: "#64748b",
                      fontWeight: 600,
                    }}
                  >
                    + {row.nbAutres} réponse{row.nbAutres !== 1 ? "s" : ""}
                  </span>
                </span>
                <span
                  style={{
                    fontSize: fsPct,
                    fontWeight: 600,
                    color: isWinner ? "#fde047" : "#94a3b8",
                    whiteSpace: "nowrap",
                  }}
                >
                  {isTestMode
                    ? formatTestModeVoteCountLabel(optVotes)
                    : (
                    <>
                      {percentLabel}% · {optVotes} vote
                      {optVotes !== 1 ? "s" : ""}
                    </>
                  )}
                </span>
              </div>
              <div
                style={{
                  width: "100%",
                  height: barH,
                  background: "rgba(148, 163, 184, 0.2)",
                  borderRadius: "9999px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${fillW}%`,
                    height: "100%",
                    background: isWinner
                      ? "linear-gradient(90deg, #ca8a04, #eab308)"
                      : "linear-gradient(90deg, #2563eb, #60a5fa)",
                    borderRadius: "9999px",
                    transform: `scaleX(${barScaleDone})`,
                    transformOrigin: "left center",
                    transition: barMotionTransition,
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

/** LOT-2 — Lead CRM : question + compteur, jamais barres / PII. */
function ScreenResultsLeadCrm({ shell, poll, questionProgress = null }) {
  const isTestMode = poll?.eventIsLiveConsumed === false;
  const questionAffichee =
    (typeof poll?.question === "string" && poll.question) ||
    (typeof poll?.title === "string" && poll.title) ||
    "Collecte";
  const progressLabel =
    formatScreenQuestionProgressLabel(questionProgress, "results") || "COLLECTE";
  const participations = Math.max(
    0,
    Number(poll?.leadsCount ?? 0) || Number(poll?.votersCount ?? 0) || 0,
  );
  return (
    <main
      style={{
        ...shell,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        gap: "clamp(0.85rem, 2.5vw, 1.5rem)",
      }}
    >
      {isTestMode ? (
        <div
          style={{
            position: "fixed",
            top: 14,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 2147483647,
            pointerEvents: "none",
            background: "rgba(0,0,0,0.55)",
            color: "#f8fafc",
            border: "1px solid rgba(148,163,184,0.35)",
            borderRadius: 9999,
            padding: "0.35rem 0.8rem",
            fontWeight: 900,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            fontSize: "0.78rem",
          }}
          aria-hidden
        >
          MODE TEST
        </div>
      ) : null}
      <p
        style={{
          margin: 0,
          fontSize: "clamp(1rem, 2.5vw, 1.45rem)",
          fontWeight: 900,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: "#94a3b8",
        }}
      >
        {progressLabel}
      </p>
      <h1
        style={{
          margin: 0,
          fontSize: "clamp(2rem, 6vw, 4rem)",
          fontWeight: 900,
          lineHeight: 1.1,
          color: "#f8fafc",
          maxWidth: "18ch",
          textWrap: "balance",
        }}
      >
        {questionAffichee}
      </h1>
      <PollQuestionDescription
        description={poll?.description}
        variant="screen"
        style={{ maxWidth: "28ch", marginTop: "0.35rem" }}
      />
      <p
        style={{
          margin: 0,
          fontSize: "clamp(1.15rem, 3vw, 1.85rem)",
          fontWeight: 800,
          color: "#cbd5e1",
        }}
      >
        {participations} participation{participations !== 1 ? "s" : ""}
      </p>
      <p
        style={{
          margin: 0,
          fontSize: "clamp(0.95rem, 2vw, 1.25rem)",
          fontWeight: 600,
          color: "#94a3b8",
        }}
      >
        Collecte en cours — pas de résultats publics
      </p>
    </main>
  );
}

const SCREEN_TEST_BADGE_STYLE = {
  position: "fixed",
  top: 14,
  left: "50%",
  transform: "translateX(-50%)",
  zIndex: 2147483647,
  pointerEvents: "none",
  background: "rgba(0,0,0,0.55)",
  color: "#f8fafc",
  border: "1px solid rgba(148,163,184,0.35)",
  borderRadius: 9999,
  padding: "0.35rem 0.8rem",
  fontWeight: 900,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  fontSize: "0.78rem",
};

/**
 * En-tête commun grand écran : badge MODE TEST, progression, question, description, synthèse.
 */
function ScreenResultsHeader({ poll, questionProgress, voteOuvertResultats, summary }) {
  const isTestMode = poll?.eventIsLiveConsumed === false;
  const questionAffichee =
    (typeof poll?.question === "string" && poll.question.trim()) ||
    (typeof poll?.title === "string" && poll.title.trim()) ||
    "Question";
  const progressLabel =
    formatScreenQuestionProgressLabel(questionProgress, "results") ||
    getScreenDiffusionLabel("RESULTS");
  return (
    <header
      style={{
        alignSelf: "stretch",
        marginBottom: "clamp(0.9rem, 2vw, 1.3rem)",
        paddingBottom: "clamp(0.55rem, 1.2vw, 0.85rem)",
        borderBottom: "1px solid rgba(148, 163, 184, 0.18)",
        flexShrink: 0,
      }}
    >
      {isTestMode ? (
        <div style={SCREEN_TEST_BADGE_STYLE} aria-hidden>
          MODE TEST
        </div>
      ) : null}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          gap: "0.5rem clamp(0.65rem, 1.4vw, 1rem)",
          marginBottom: "0.4rem",
        }}
      >
        <span
          style={{
            display: "inline-block",
            fontSize: "clamp(0.85rem, 2vw, 1.15rem)",
            fontWeight: 900,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            padding: "0.35rem 0.75rem",
            borderRadius: "9999px",
            background: voteOuvertResultats ? PILL_LIVE.bg : PILL_FINAL.bg,
            color: voteOuvertResultats ? PILL_LIVE.color : PILL_FINAL.color,
            border: voteOuvertResultats ? PILL_LIVE.border : PILL_FINAL.border,
          }}
        >
          {progressLabel}
        </span>
        <span
          style={{
            fontSize: "clamp(0.85rem, 1.7vw, 1.05rem)",
            fontWeight: 600,
            color: "#cbd5e1",
          }}
        >
          {voteOuvertResultats
            ? getScreenResultsPillLabel(true)
            : getScreenResultsPillLabel(false)}
        </span>
      </div>
      <h1
        style={{
          margin: 0,
          fontSize: "clamp(1.75rem, 4.5vw, 3rem)",
          fontWeight: 800,
          lineHeight: 1.12,
          letterSpacing: "-0.025em",
          color: "#f8fafc",
          overflowWrap: "anywhere",
        }}
      >
        {questionAffichee}
      </h1>
      <PollQuestionDescription
        description={poll?.description}
        variant="screen"
        style={{
          marginTop: "0.3rem",
          fontSize: "clamp(0.95rem, 2.3vw, 1.35rem)",
          maxWidth: "60ch",
        }}
      />
      {summary ? (
        <p
          style={{
            margin: "clamp(0.45rem, 1vw, 0.7rem) 0 0 0",
            fontSize: "clamp(1.05rem, 2.4vw, 1.6rem)",
            fontWeight: 800,
            color: "#e2e8f0",
          }}
        >
          {summary}
        </p>
      ) : null}
    </header>
  );
}

const screenResultsBodyStyle = {
  flex: 1,
  minHeight: 0,
  overflow: "auto",
  display: "flex",
  flexDirection: "column",
  gap: "clamp(0.6rem, 1.4vw, 1rem)",
};

const screenResultsEmptyStyle = {
  margin: 0,
  fontSize: "clamp(1.2rem, 2.8vw, 1.9rem)",
  fontWeight: 600,
  color: "#cbd5e1",
};

function ScreenResultsBar({ percent, color = "linear-gradient(90deg, #7c3aed, #a78bfa)" }) {
  return (
    <div
      style={{
        width: "100%",
        height: "clamp(12px, 1.8vw, 22px)",
        background: "rgba(148, 163, 184, 0.22)",
        borderRadius: 9999,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: `${Math.max(0, Math.min(100, percent))}%`,
          height: "100%",
          background: color,
          borderRadius: 9999,
        }}
      />
    </div>
  );
}

/** SCREEN.1.2.A — Classement par préférence et Échelle de notation, fond de projection. */
function ScreenResultsLotA({ shell, poll, voteOuvertResultats, questionProgress = null, kind }) {
  const isRating = kind === "RATING";
  const rating = isRating ? getPublicRatingView(poll) : null;
  const ranking = isRating ? null : getPublicRankingView(poll);
  const count = isRating ? rating.responseCount : ranking.participantCount;
  const summary = isRating
    ? count > 0
      ? `Moyenne ${formatStat(rating.mean)}${
          rating.median != null ? ` · Médiane ${formatStat(rating.median)}` : ""
        } · ${count} réponse${count > 1 ? "s" : ""}`
      : "Aucune réponse pour le moment"
    : count > 0
      ? `${count} participant${count > 1 ? "s" : ""}`
      : "Aucun classement pour le moment";
  const maxPoints = ranking
    ? ranking.ranking.reduce((max, row) => Math.max(max, Number(row?.points) || 0), 0)
    : 0;
  const rowStyle = {
    padding: "clamp(0.55rem, 1.2vw, 0.85rem) clamp(0.7rem, 1.5vw, 1rem)",
    borderRadius: 12,
    background: "rgba(30, 41, 59, 0.5)",
    border: "1px solid rgba(148, 163, 184, 0.14)",
  };
  const labelStyle = {
    fontSize: "clamp(1.05rem, 2.4vw, 1.7rem)",
    fontWeight: 700,
    color: "#e2e8f0",
    minWidth: 0,
    overflowWrap: "anywhere",
  };
  const metaStyle = {
    fontSize: "clamp(0.95rem, 1.9vw, 1.35rem)",
    fontWeight: 700,
    color: "#cbd5e1",
    whiteSpace: "nowrap",
    fontVariantNumeric: "tabular-nums",
  };

  return (
    <main style={{ ...shell, textAlign: "left", overflow: "hidden" }} data-testid={`screen-results-${kind.toLowerCase()}`}>
      <ScreenResultsHeader
        poll={poll}
        questionProgress={questionProgress}
        voteOuvertResultats={voteOuvertResultats}
        summary={summary}
      />
      <div style={screenResultsBodyStyle}>
        {isRating ? (
          count === 0 ? (
            <p style={screenResultsEmptyStyle}>Aucune réponse pour le moment.</p>
          ) : (
            <>
              {rating.minLabel || rating.maxLabel ? (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "1rem",
                    fontSize: "clamp(0.95rem, 2vw, 1.35rem)",
                    fontWeight: 700,
                    color: "#cbd5e1",
                  }}
                >
                  <span>
                    {rating.rows[0]?.value}
                    {rating.minLabel ? ` — ${rating.minLabel}` : ""}
                  </span>
                  <span style={{ textAlign: "right" }}>
                    {rating.maxLabel ? `${rating.maxLabel} — ` : ""}
                    {rating.rows[rating.rows.length - 1]?.value}
                  </span>
                </div>
              ) : null}
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "clamp(0.4rem, 1vw, 0.7rem)" }}>
                {rating.rows.map((row) => (
                  <li
                    key={row.value}
                    style={{
                      ...rowStyle,
                      display: "grid",
                      gridTemplateColumns: "minmax(2.5rem, auto) minmax(0, 1fr) auto",
                      alignItems: "center",
                      gap: "clamp(0.6rem, 1.5vw, 1.1rem)",
                    }}
                  >
                    <span style={{ ...labelStyle, fontWeight: 900, textAlign: "center" }}>{row.value}</span>
                    <ScreenResultsBar
                      percent={rating.maxCount > 0 ? (row.count / rating.maxCount) * 100 : 0}
                      color="linear-gradient(90deg, #0d9488, #5eead4)"
                    />
                    <span style={metaStyle}>
                      {row.count} vote{row.count > 1 ? "s" : ""} · {formatStat(row.percent)} %
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )
        ) : ranking.ranking.length === 0 ? (
          <p style={screenResultsEmptyStyle}>Aucun classement pour le moment.</p>
        ) : (
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "clamp(0.45rem, 1vw, 0.75rem)" }}>
            {ranking.ranking.map((row) => {
              const points = Math.max(0, Number(row?.points) || 0);
              return (
                <li key={String(row?.optionId)} style={{ ...rowStyle, display: "grid", gap: "0.4rem" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      gap: "0.9rem",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={labelStyle}>
                      <strong>{row?.rank}.</strong> {row?.tied ? "Ex æquo · " : ""}
                      {String(row?.label || "")}
                    </span>
                    <span style={metaStyle}>
                      {points} point{points > 1 ? "s" : ""} · rang moyen {formatStat(row?.averageRank)}
                    </span>
                  </div>
                  <ScreenResultsBar percent={maxPoints > 0 ? (points / maxPoints) * 100 : 0} />
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </main>
  );
}

/** SCREEN.1.2.A — Texte libre et Nuage de mots, fond de projection, collecte privée sans contenu. */
function ScreenResultsContributions({ shell, poll, voteOuvertResultats, questionProgress = null, kind }) {
  const isCloud = kind === "WORD_CLOUD";
  const openText = isCloud ? null : getPublicOpenTextView(poll);
  const terms = isCloud ? getPublicWordCloudTerms(poll) : [];
  const maxCount = terms.reduce((max, t) => Math.max(max, t.count), 0);
  const minCount = terms.reduce((min, t) => Math.min(min, t.count), maxCount);
  const summary = isCloud
    ? terms.length > 0
      ? `${terms.length} mot${terms.length > 1 ? "s" : ""} publié${terms.length > 1 ? "s" : ""}`
      : null
    : openText.isPrivate
      ? "Contributions privées"
      : openText.count > 0
        ? `${openText.count} contribution${openText.count > 1 ? "s" : ""} publiée${openText.count > 1 ? "s" : ""}`
        : null;

  let body;
  if (isCloud) {
    body =
      terms.length === 0 ? (
        <p style={screenResultsEmptyStyle}>Aucun mot publié pour le moment.</p>
      ) : (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexWrap: "wrap",
            alignContent: "center",
            justifyContent: "center",
            gap: "clamp(0.5rem, 1.4vw, 1.1rem) clamp(0.9rem, 2.4vw, 2rem)",
          }}
        >
          {terms.map((term) => {
            const ratio = maxCount === minCount ? 1 : (term.count - minCount) / (maxCount - minCount);
            return (
              <span
                key={term.term || term.displayText}
                title={`${term.displayText} · ${term.count}`}
                style={{
                  fontSize: `clamp(${(1.3 + ratio * 1.6).toFixed(2)}rem, ${(2.4 + ratio * 3.2).toFixed(2)}vw, ${(2.4 + ratio * 3.2).toFixed(2)}rem)`,
                  fontWeight: 800,
                  lineHeight: 1.1,
                  color: ratio > 0.5 ? "#ddd6fe" : "#c4b5fd",
                }}
              >
                {term.displayText}
              </span>
            );
          })}
        </div>
      );
  } else if (openText.isPrivate) {
    body = (
      <div style={{ ...screenResultsBodyStyle, justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        <p
          style={{
            margin: 0,
            fontSize: "clamp(1.5rem, 4vw, 2.8rem)",
            fontWeight: 800,
            color: "#f8fafc",
          }}
        >
          Les contributions de cette question sont privées.
        </p>
        <p style={screenResultsEmptyStyle}>
          Seul l’organisateur peut les consulter.
        </p>
      </div>
    );
  } else if (openText.items.length === 0) {
    body = <p style={screenResultsEmptyStyle}>Aucune contribution publiée pour le moment.</p>;
  } else {
    const featured = openText.featuredText;
    const others = openText.items.filter((item) => !featured || item.text !== featured);
    body = (
      <>
        {featured ? (
          <p
            style={{
              margin: 0,
              padding: "clamp(0.8rem, 1.8vw, 1.3rem) clamp(1rem, 2.4vw, 1.6rem)",
              borderRadius: 16,
              background: "rgba(124, 58, 237, 0.22)",
              border: "1px solid rgba(167, 139, 250, 0.45)",
              fontSize: "clamp(1.25rem, 2.8vw, 2rem)",
              fontWeight: 800,
              color: "#f8fafc",
              overflowWrap: "anywhere",
            }}
          >
            {featured}
          </p>
        ) : null}
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gridTemplateColumns:
              others.length > 4 ? "repeat(auto-fit, minmax(min(100%, 26rem), 1fr))" : "minmax(0, 1fr)",
            gap: "clamp(0.5rem, 1.2vw, 0.9rem)",
          }}
        >
          {others.map((item) => (
            <li
              key={item.id}
              style={{
                padding: "clamp(0.6rem, 1.4vw, 1rem) clamp(0.8rem, 1.8vw, 1.2rem)",
                borderRadius: 14,
                background: "rgba(30, 41, 59, 0.55)",
                border: "1px solid rgba(148, 163, 184, 0.16)",
                fontSize: "clamp(1.05rem, 2.2vw, 1.55rem)",
                fontWeight: 600,
                lineHeight: 1.3,
                color: "#f1f5f9",
                overflowWrap: "anywhere",
              }}
            >
              {item.text}
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <main style={{ ...shell, textAlign: "left", overflow: "hidden" }} data-testid={`screen-results-${isCloud ? "word-cloud" : "open-text"}`}>
      <ScreenResultsHeader
        poll={poll}
        questionProgress={questionProgress}
        voteOuvertResultats={voteOuvertResultats}
        summary={summary}
      />
      <div style={screenResultsBodyStyle}>{body}</div>
    </main>
  );
}

export function ScreenResults(props) {
  const poll = props?.poll;
  const isTestMode = poll?.eventIsLiveConsumed === false;
  const isContestEntry = String(poll?.type || "").toUpperCase() === "CONTEST_ENTRY";
  const isLeadCrm = isLeadCrmPoll({
    pollType: poll?.type,
    leadEnabled: poll?.leadEnabled,
  });
  const [contestWinners, setContestWinners] = useState([]);
  useEffect(() => {
    if (!isContestEntry || !poll?.id || !poll?.eventSlug) {
      setContestWinners([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const qs = new URLSearchParams({ pollId: String(poll.id) });
        const reh =
          typeof window !== "undefined"
            ? resolveRehearsalTokenForSlug(poll.eventSlug, window.location.search)
            : null;
        const res = await fetch(
          `${API_URL}/p/${encodeURIComponent(poll.eventSlug)}/contest-status?${qs.toString()}`,
          participantFetchInit(reh, { cache: "no-store" }),
        );
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (!data || cancelled) return;
        setContestWinners(Array.isArray(data.winners) ? data.winners : []);
      } catch {
        // silent
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    isContestEntry,
    poll?.id,
    poll?.eventSlug,
    poll?.options,
    poll?.contestWinnersCount,
  ]);
  if (isLeadCrm) {
    return (
      <ScreenResultsLeadCrm
        shell={props.shell}
        poll={poll}
        questionProgress={props.questionProgress}
      />
    );
  }
  if (isContestEntry) {
    const questionAffichee =
      (typeof poll?.question === "string" && poll.question) ||
      (typeof poll?.title === "string" && poll.title) ||
      "Concours";
    const contestPrize =
      String(poll?.contestPrize || "").trim() || "Lot à gagner non précisé";
    const quota = Math.max(1, Number(poll?.contestWinnerCount || 1));
    const participants = contestEligibleCountFromPoll(poll);
    const progressLabel =
      formatScreenQuestionProgressLabel(props.questionProgress, "results") ||
      "CONCOURS";

    if (contestWinners.length > 0) {
      const primary = contestWinners[0];
      const others = contestWinners.slice(1);
      return (
        <main
          style={{
            ...props.shell,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            gap: "clamp(0.85rem, 2.5vw, 1.5rem)",
          }}
        >
          {isTestMode ? (
            <div
              style={{
                position: "fixed",
                top: 14,
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 2147483647,
                pointerEvents: "none",
                background: "rgba(0,0,0,0.55)",
                color: "#f8fafc",
                border: "1px solid rgba(148,163,184,0.35)",
                borderRadius: 9999,
                padding: "0.35rem 0.8rem",
                fontWeight: 900,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                fontSize: "0.78rem",
              }}
              aria-hidden
            >
              MODE TEST
            </div>
          ) : null}
          <p
            style={{
              margin: 0,
              fontSize: "clamp(1rem, 2.5vw, 1.45rem)",
              fontWeight: 900,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#c4b5fd",
            }}
          >
            {progressLabel}
          </p>
          <p
            style={{
              margin: 0,
              fontSize: "clamp(1.25rem, 3.5vw, 2rem)",
              fontWeight: 800,
              color: "#e2e8f0",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            Gagnant
          </p>
          <h1
            style={{
              margin: 0,
              fontSize: "clamp(2.4rem, 8vw, 5.5rem)",
              fontWeight: 900,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              color: "#f8fafc",
              maxWidth: "16ch",
              textWrap: "balance",
            }}
          >
            {String(primary.displayName || "Gagnant")}
          </h1>
          <p
            style={{
              margin: "0.35rem 0 0 0",
              fontSize: "clamp(1rem, 2.4vw, 1.45rem)",
              fontWeight: 700,
              color: "#a78bfa",
            }}
          >
            {contestPrize}
          </p>
          {others.length > 0 ? (
            <ul
              style={{
                listStyle: "none",
                margin: "0.75rem 0 0 0",
                padding: 0,
                display: "grid",
                gap: "0.35rem",
              }}
            >
              {others.map((w) => (
                <li
                  key={String(w.id)}
                  style={{
                    color: "#e2e8f0",
                    fontSize: "clamp(0.95rem, 2vw, 1.25rem)",
                    fontWeight: 700,
                  }}
                >
                  {String(w.displayName || "Gagnant")}
                </li>
              ))}
            </ul>
          ) : null}
        </main>
      );
    }

    return (
      <main style={{ ...props.shell, textAlign: "left" }}>
        {isTestMode ? (
          <div
            style={{
              position: "fixed",
              top: 14,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 2147483647,
              pointerEvents: "none",
              background: "rgba(0,0,0,0.55)",
              color: "#f8fafc",
              border: "1px solid rgba(148,163,184,0.35)",
              borderRadius: 9999,
              padding: "0.35rem 0.8rem",
              fontWeight: 900,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              fontSize: "0.78rem",
            }}
            aria-hidden
          >
            MODE TEST
          </div>
        ) : null}
        <header
          style={{
            alignSelf: "stretch",
            marginBottom: "clamp(0.9rem, 2vw, 1.25rem)",
            paddingBottom: "clamp(0.55rem, 1.2vw, 0.85rem)",
            borderBottom: "1px solid rgba(148, 163, 184, 0.18)",
            flexShrink: 0,
          }}
        >
          <span
            style={{
              display: "inline-block",
              fontSize: "clamp(0.85rem, 2vw, 1.15rem)",
              fontWeight: 900,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              padding: "0.35rem 0.75rem",
              borderRadius: "9999px",
              background: "rgba(124, 58, 237, 0.22)",
              color: "#c4b5fd",
              border: "1px solid rgba(167, 139, 250, 0.55)",
            }}
          >
            {progressLabel}
          </span>
          <h1
            style={{
              margin: "0.6rem 0 0 0",
              fontSize: "clamp(1.65rem, 4.5vw, 2.85rem)",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              color: "#f0fdfa",
            }}
          >
            {questionAffichee}
          </h1>
          <PollQuestionDescription
            description={poll?.description}
            variant="screen"
            style={{
              marginTop: "0.35rem",
              maxWidth: "36ch",
              color: "rgba(226, 232, 240, 0.9)",
            }}
          />
        </header>
        <section
          style={{
            borderRadius: "14px",
            border: "1px solid rgba(167, 139, 250, 0.35)",
            background:
              "linear-gradient(165deg, rgba(124,58,237,0.14) 0%, rgba(15,23,42,0.75) 100%)",
            padding: "clamp(1.15rem, 2.8vw, 1.65rem) clamp(1.2rem, 3vw, 1.75rem)",
            display: "grid",
            gap: "0.75rem",
          }}
        >
          <p
            style={{
              margin: 0,
              color: "#a78bfa",
              fontSize: "clamp(0.9rem, 2vw, 1.1rem)",
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Lot à gagner
          </p>
          <p
            style={{
              margin: 0,
              color: "#ede9fe",
              fontSize: "clamp(1.35rem, 3.5vw, 2.25rem)",
              fontWeight: 900,
            }}
          >
            {contestPrize}
          </p>
          <p
            style={{
              margin: "0.35rem 0 0 0",
              color: "#e2e8f0",
              fontSize: "clamp(1.1rem, 2.6vw, 1.65rem)",
              fontWeight: 800,
            }}
          >
            {participants} participant{participants !== 1 ? "s" : ""}
          </p>
          <p style={{ margin: 0, color: "#94a3b8", fontSize: "1rem" }}>
            Tirage : {quota} gagnant{quota !== 1 ? "s" : ""}
          </p>
        </section>
      </main>
    );
  }
  const lotType = String(props.poll?.type || "").toUpperCase();
  if (lotType === "OPEN_TEXT" || lotType === "WORD_CLOUD") {
    return <ScreenResultsContributions {...props} kind={lotType} />;
  }
  if (lotType === "RANKING" || lotType === "RATING") {
    return <ScreenResultsLotA {...props} kind={lotType} />;
  }
  if (props.poll && estPollNotation(props.poll)) {
    return <ScreenResultsNotation {...props} />;
  }
  return <ScreenResultsChoixClassiques {...props} />;
}
