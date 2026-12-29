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
import { ScreenFit, SCREEN_FIT_WRAP } from "@/components/screen/ScreenFit";
import {
  SCREEN_UNIT,
  getScreenResultsLayout,
  getScreenTitleEm,
  limitScreenContributions,
  longestLabelLength,
} from "@/lib/screenLayout";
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
const WORD_CLOUD_MAX_TERMS = 60;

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

function formatPercentLabel(percentRaw) {
  const rounded = Math.round(percentRaw * 10) / 10;
  if (rounded === 0) return "0";
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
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

const PILL_CONTEST = {
  bg: "rgba(124, 58, 237, 0.22)",
  color: "#c4b5fd",
  border: "1px solid rgba(167, 139, 250, 0.55)",
};

const screenResultsMainStyle = {
  display: "flex",
  flexDirection: "column",
  fontSize: SCREEN_UNIT,
  padding: "1.4em 2.6em",
  boxSizing: "border-box",
};

const screenResultsEmptyStyle = {
  margin: 0,
  fontSize: "2.4em",
  fontWeight: 600,
  color: "#cbd5e1",
};

const rowSurface = {
  borderRadius: "0.6em",
  background: "rgba(30, 41, 59, 0.5)",
  border: "0.05em solid rgba(148, 163, 184, 0.14)",
};

/**
 * En-tête commun grand écran : progression, état, question, description, synthèse.
 */
function ScreenResultsHeader({
  poll,
  progressLabel,
  pill,
  status,
  title,
  subtitle = null,
  note = null,
  summary = null,
  align = "left",
}) {
  const questionAffichee =
    title ||
    (typeof poll?.question === "string" && poll.question.trim()) ||
    (typeof poll?.title === "string" && poll.title.trim()) ||
    "Question";
  return (
    <header
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: align === "center" ? "center" : "stretch",
        textAlign: align,
        gap: "0.5em",
        paddingBottom: "0.9em",
        borderBottom: "0.06em solid rgba(148, 163, 184, 0.18)",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: align === "center" ? "center" : "flex-start",
          alignItems: "center",
          gap: "0.6em 1.2em",
        }}
      >
        <span
          style={{
            display: "inline-block",
            fontSize: "1.5em",
            fontWeight: 900,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            padding: "0.25em 0.7em",
            borderRadius: "9999px",
            background: pill.bg,
            color: pill.color,
            border: pill.border,
          }}
        >
          {progressLabel}
        </span>
        {status ? (
          <span style={{ fontSize: "1.5em", fontWeight: 600, color: "#cbd5e1" }}>
            {status}
          </span>
        ) : null}
      </div>
      <h1
        data-fit-text
        style={{
          margin: 0,
          fontSize: `${getScreenTitleEm(questionAffichee) * 0.85}em`,
          fontWeight: 800,
          lineHeight: 1.12,
          letterSpacing: "-0.02em",
          color: "#f8fafc",
          textWrap: "balance",
          overflowWrap: SCREEN_FIT_WRAP,
        }}
      >
        {questionAffichee}
      </h1>
      {subtitle ? (
        <p
          data-fit-text
          style={{
            margin: 0,
            fontSize: "2em",
            fontWeight: 600,
            color: "#cbd5e1",
            overflowWrap: SCREEN_FIT_WRAP,
          }}
        >
          {subtitle}
        </p>
      ) : null}
      <PollQuestionDescription
        description={poll?.description}
        variant="screen"
        style={{ margin: 0, fontSize: "1.6em", maxWidth: "48em" }}
      />
      {note ? (
        <p style={{ margin: 0, fontSize: "1.3em", fontWeight: 600, color: "#94a3b8" }}>
          {note}
        </p>
      ) : null}
      {summary ? (
        <p style={{ margin: 0, fontSize: "2.2em", fontWeight: 800, color: "#e2e8f0" }}>
          {summary}
        </p>
      ) : null}
    </header>
  );
}

function ScreenResultsBar({
  percent,
  color = "linear-gradient(90deg, #7c3aed, #a78bfa)",
  scale = 1,
  transition = "none",
  height = "0.6em",
}) {
  return (
    <div
      style={{
        width: "100%",
        height,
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
          transform: `scaleX(${scale})`,
          transformOrigin: "left center",
          transition,
        }}
      />
    </div>
  );
}

/** Grande valeur mise en avant (moyenne, médiane). */
function ScreenStatTile({ label, value, valueEm }) {
  return (
    <div
      style={{
        flex: "1 1 0",
        minWidth: "14em",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        textAlign: "center",
        padding: "1.2em 1em",
        borderRadius: "1.2em",
        background:
          "linear-gradient(165deg, rgba(13, 148, 136, 0.28) 0%, rgba(15, 23, 42, 0.75) 100%)",
        border: "0.1em solid rgba(45, 212, 191, 0.45)",
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: "1.6em",
          fontWeight: 800,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: "#99f6e4",
        }}
      >
        {label}
      </p>
      <p
        style={{
          margin: "0.05em 0 0 0",
          fontSize: `${valueEm}em`,
          fontWeight: 900,
          fontVariantNumeric: "tabular-nums",
          lineHeight: 1.05,
          letterSpacing: "-0.04em",
          color: "#f0fdfa",
        }}
      >
        {value}
      </p>
    </div>
  );
}

/** Statistiques à gauche, répartition à droite (empilées si l’écran est étroit). */
function ScreenStatsLayout({ stats, children }) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "stretch",
        gap: "2em",
      }}
    >
      <div
        data-testid="screen-results-stats"
        style={{
          flex: "1 1 22em",
          maxWidth: "30em",
          display: "flex",
          flexDirection: "column",
          gap: "1em",
          justifyContent: "center",
        }}
      >
        {stats}
      </div>
      <div
        style={{
          flex: "3 1 36em",
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: "0.8em",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function ScreenDistributionRow({ value, percent, meta, dense = false, scale = 1, transition = "none" }) {
  return (
    <li
      style={{
        ...rowSurface,
        fontSize: "2em",
        display: "grid",
        gridTemplateColumns: "minmax(2em, auto) minmax(0, 1fr) auto",
        alignItems: "center",
        gap: "0.8em",
        padding: dense ? "0.08em 0.7em" : "0.3em 0.7em",
        lineHeight: 1.2,
      }}
    >
      <span style={{ fontWeight: 900, fontSize: "1.25em", textAlign: "center", color: "#f8fafc" }}>
        {value}
      </span>
      <ScreenResultsBar
        percent={percent}
        color="linear-gradient(90deg, #0d9488, #5eead4)"
        scale={scale}
        transition={transition}
        height="0.7em"
      />
      <span
        style={{
          fontSize: "0.85em",
          fontWeight: 700,
          color: "#cbd5e1",
          textAlign: "right",
          whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {meta}
      </span>
    </li>
  );
}

/** Échelles longues : lignes resserrées pour garder des barres et des textes larges. */
function distributionListStyle(count) {
  return {
    listStyle: "none",
    margin: 0,
    padding: 0,
    display: "grid",
    gap: count > 6 ? "0.35em" : "0.7em",
  };
}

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

  const pill = voteOuvertResultats ? PILL_NOTATION_LIVE : PILL_FINAL;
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
      <span style={{ color: "#94a3b8", fontWeight: 600 }}>
        Chrono résultats ·{" "}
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
      <span style={{ color: "#94a3b8", fontWeight: 600 }}>
        Vote ouvert · résultats visibles
      </span>
    )
  ) : null;

  const formatNote = (x) =>
    x == null ? "—" : x.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

  return (
    <main
      data-testid="screen-results-notation"
      style={{ ...shell, textAlign: "left", overflow: "hidden", ...screenResultsMainStyle }}
    >
      <ScreenFit>
        <ScreenResultsHeader
          poll={poll}
          progressLabel={
            formatScreenQuestionProgressLabel(questionProgress, "results") ||
            getScreenResultsPillLabel(voteOuvertResultats)
          }
          pill={pill}
          status={voteOuvertResultats ? ligneChrono : getScreenResultsPillLabel(false)}
          title={titrePrincipal}
          subtitle={questionAffichee}
          note={
            [
              voteOuvertResultats ? "Les votes continuent" : null,
              isTestMode ? "Mode TEST actif : résultats et exports limités." : null,
            ]
              .filter(Boolean)
              .join(" · ") || null
          }
        />
        <ScreenStatsLayout
          stats={
            <>
              <ScreenStatTile
                label={voteOuvertResultats ? "Moyenne actuelle" : "Moyenne"}
                value={formatNote(moyenne)}
                valueEm={10}
              />
              <p style={{ margin: 0, fontSize: "2em", fontWeight: 700, textAlign: "center", color: "#cbd5e1" }}>
                {totalVotes} vote{totalVotes !== 1 ? "s" : ""} au total
              </p>
            </>
          }
        >
          <p
            style={{
              margin: 0,
              fontSize: "1.4em",
              fontWeight: 700,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "#94a3b8",
            }}
          >
            Répartition des notes
          </p>

          {distribution.rows.length === 0 ? (
            <p style={screenResultsEmptyStyle}>
              Pas encore de votes sur cette échelle.
            </p>
          ) : (
            <ul style={distributionListStyle(distribution.rows.length)}>
              {distribution.rows.map(({ opt, valeur, v }) => (
                <ScreenDistributionRow
                  key={opt.id ?? valeur}
                  dense={distribution.rows.length > 6}
                  value={opt.label}
                  percent={
                    distribution.maxC > 0
                      ? Math.round((v / distribution.maxC) * 100)
                      : 0
                  }
                  scale={barScaleDone}
                  transition={barMotionTransition}
                  meta={v === 1 ? "1 vote" : `${v} votes`}
                />
              ))}
            </ul>
          )}

          {nbPaliersSansVote > 0 && totalVotes > 0 ? (
            <p style={{ margin: 0, fontSize: "1.2em", color: "#94a3b8", fontWeight: 500 }}>
              {nbPaliersSansVote} palier{nbPaliersSansVote !== 1 ? "s" : ""} sans
              vote non affiché{nbPaliersSansVote !== 1 ? "s" : ""}.
            </p>
          ) : null}
        </ScreenStatsLayout>
      </ScreenFit>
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
  const layout = getScreenResultsLayout({
    count: lignesResultats.length,
    longest: longestLabelLength(pollOptions),
  });

  const pill = voteOuvertResultats ? PILL_LIVE : PILL_FINAL;
  const progressLabel =
    formatScreenQuestionProgressLabel(questionProgress, "results") ||
    getScreenDiffusionLabel("RESULTS");

  const ligneVoteChrono = (() => {
    if (!voteOuvertResultats) return null;
    const resultLabel = getScreenDiffusionLabel("RESULTS");
    if (!chronometreApi) return resultLabel;
    if (chronometreApi.isPaused) return `${resultLabel} • Pause`;
    const t =
      secondesChronoVote !== null
        ? formatCountdownVerbose(secondesChronoVote)
        : "—";
    const urgent =
      secondesChronoVote !== null && secondesChronoVote <= 10;
    return (
      <>
        {resultLabel} •{" "}
        <span
          style={{
            fontVariantNumeric: "tabular-nums",
            fontWeight: 800,
            color: urgent ? "#fb7185" : "#f1f5f9",
          }}
        >
          {t}
        </span>
      </>
    );
  })();

  /** Live : scaleX 0→1 + ease-out long ; final : barre pleine sans transition */
  const barScaleDone =
    !voteOuvertResultats || barsAnimated
      ? 1
      : 0;
  const barMotionTransition = voteOuvertResultats
    ? "transform 720ms cubic-bezier(0.33, 1, 0.68, 1)"
    : "none";

  return (
    <main
      data-testid="screen-results-choices"
      style={{ ...shell, textAlign: "left", overflow: "hidden", ...screenResultsMainStyle }}
    >
      <ScreenFit>
        <ScreenResultsHeader
          poll={poll}
          progressLabel={progressLabel}
          pill={pill}
          status={voteOuvertResultats ? ligneVoteChrono : getScreenResultsPillLabel(false)}
          note={voteOuvertResultats ? LIVE_UX_BODY_RESULTS_VOTES_OPEN : null}
        />

        <ul
          data-columns={layout.columns}
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gridAutoFlow: "column",
            gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${layout.rows}, auto)`,
            gap: "0.9em 1.4em",
          }}
        >
          {lignesResultats.map((row) => {
            const isOther = row.kind !== "option";
            const opt = isOther ? null : row.opt;
            const optVotes = isOther ? row.votes : votesOption(opt);
            const percentRaw =
              totalVotes > 0 ? (optVotes / totalVotes) * 100 : 0;
            const percentLabel = formatPercentLabel(percentRaw);
            const isWinner = maxVotes > 0 && optVotes === maxVotes;
            const isQuizCorrect =
              !isOther && isQuiz && quizRevealed && Boolean(opt?.isCorrect);
            const optionBadgeLabel = isOther
              ? null
              : getParticipantResultsOptionBadgeLabel({
                  voteOuvert: voteOuvertResultats,
                  isQuiz,
                  quizRevealed,
                  isCorrect: Boolean(opt?.isCorrect),
                  isWinner,
                  isTie: isWinner && resultsLeadIsTie,
                });

            return (
              <li
                key={isOther ? "__autres__" : opt.id}
                style={{
                  ...rowSurface,
                  fontSize: `${layout.fontEm}em`,
                  minWidth: 0,
                  padding: "0.4em 0.7em 0.5em",
                  ...(isQuizCorrect
                    ? {
                        background: "rgba(34, 197, 94, 0.14)",
                        border: "0.05em solid rgba(34, 197, 94, 0.35)",
                        borderLeft: "0.22em solid #22c55e",
                      }
                    : isWinner
                      ? {
                          background: "rgba(234, 179, 8, 0.09)",
                          border: "0.05em solid rgba(234, 179, 8, 0.3)",
                          borderLeft: "0.22em solid #eab308",
                        }
                      : null),
                  opacity:
                    !isOther && isQuiz && quizRevealed && !isQuizCorrect
                      ? 0.52
                      : 1,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.8em",
                    marginBottom: "0.25em",
                  }}
                >
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5em",
                      flexWrap: "wrap",
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <span
                      data-fit-text
                      style={{
                        display: "block",
                        minWidth: 0,
                        maxWidth: "100%",
                        fontWeight: 800,
                        lineHeight: 1.15,
                        overflowWrap: SCREEN_FIT_WRAP,
                        color: isQuizCorrect
                          ? "#86efac"
                          : isWinner
                            ? "#fef08a"
                            : "#f1f5f9",
                      }}
                    >
                      {isOther ? "Autres réponses" : opt.label}
                    </span>
                    {isOther ? (
                      <span style={{ fontSize: "0.7em", color: "#94a3b8", fontWeight: 600 }}>
                        + {row.nbAutres} réponse{row.nbAutres !== 1 ? "s" : ""}
                      </span>
                    ) : null}
                    {optionBadgeLabel ? (
                      <span
                        style={{
                          fontSize: "0.55em",
                          fontWeight: 800,
                          textTransform: "uppercase",
                          letterSpacing: "0.07em",
                          color: isQuizCorrect ? "#14532d" : "#422006",
                          background: isQuizCorrect
                            ? "linear-gradient(180deg, #86efac, #4ade80)"
                            : "linear-gradient(180deg, #facc15, #eab308)",
                          padding: "0.3em 0.8em",
                          borderRadius: "9999px",
                        }}
                      >
                        {optionBadgeLabel}
                      </span>
                    ) : null}
                  </span>
                  <span
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      flexShrink: 0,
                      gap: "0.35em",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      fontVariantNumeric: "tabular-nums",
                      color: isQuizCorrect
                        ? "#4ade80"
                        : isWinner
                          ? "#fde047"
                          : "#cbd5e1",
                    }}
                  >
                    {isTestMode ? (
                      <span style={{ fontSize: "1.2em", fontWeight: 900 }}>
                        {formatTestModeVoteCountLabel(optVotes)}
                      </span>
                    ) : (
                      <>
                        <span style={{ fontSize: "1.45em", fontWeight: 900, lineHeight: 1 }}>
                          {percentLabel}%
                        </span>
                        <span style={{ fontSize: "0.75em" }}>
                          · {optVotes} vote{optVotes !== 1 ? "s" : ""}
                        </span>
                      </>
                    )}
                  </span>
                </div>
                <ScreenResultsBar
                  percent={percentRaw}
                  color={
                    isQuizCorrect
                      ? "linear-gradient(90deg, #16a34a, #4ade80)"
                      : isWinner
                        ? "linear-gradient(90deg, #ca8a04, #eab308)"
                        : "linear-gradient(90deg, #2563eb, #60a5fa)"
                  }
                  scale={barScaleDone}
                  transition={barMotionTransition}
                />
              </li>
            );
          })}
        </ul>
      </ScreenFit>
    </main>
  );
}

/** LOT-2 — Lead CRM : question + compteur, jamais barres / PII. */
function ScreenResultsLeadCrm({ shell, poll, questionProgress = null }) {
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
      data-testid="screen-results-lead"
      style={{ ...shell, textAlign: "center", overflow: "hidden", ...screenResultsMainStyle }}
    >
      <ScreenFit contentStyle={{ alignItems: "center", gap: "1.2em" }}>
        <p
          style={{
            margin: 0,
            fontSize: "1.9em",
            fontWeight: 900,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "#94a3b8",
          }}
        >
          {progressLabel}
        </p>
        <h1
          data-fit-text
          style={{
            margin: 0,
            width: "100%",
            maxWidth: "20em",
            fontSize: `${getScreenTitleEm(questionAffichee)}em`,
            fontWeight: 900,
            lineHeight: 1.1,
            color: "#f8fafc",
            textWrap: "balance",
            overflowWrap: SCREEN_FIT_WRAP,
          }}
        >
          {questionAffichee}
        </h1>
        <PollQuestionDescription
          description={poll?.description}
          variant="screen"
          style={{ margin: 0, fontSize: "1.8em", maxWidth: "40em" }}
        />
        <p style={{ margin: 0, fontSize: "3em", fontWeight: 800, color: "#e2e8f0" }}>
          <span style={{ fontSize: "2.6em", fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>
            {participations}
          </span>{" "}
          participation{participations !== 1 ? "s" : ""}
        </p>
        <p style={{ margin: 0, fontSize: "1.9em", fontWeight: 600, color: "#94a3b8" }}>
          Collecte en cours — pas de résultats publics
        </p>
      </ScreenFit>
    </main>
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
      ? `${count} réponse${count > 1 ? "s" : ""}`
      : null
    : count > 0
      ? `${count} participant${count > 1 ? "s" : ""}`
      : null;
  const maxPoints = ranking
    ? ranking.ranking.reduce((max, row) => Math.max(max, Number(row?.points) || 0), 0)
    : 0;
  const layout = ranking
    ? getScreenResultsLayout({
        count: ranking.ranking.length,
        longest: longestLabelLength(ranking.ranking),
      })
    : null;

  return (
    <main
      data-testid={`screen-results-${kind.toLowerCase()}`}
      style={{ ...shell, textAlign: "left", overflow: "hidden", ...screenResultsMainStyle }}
    >
      <ScreenFit>
        <ScreenResultsHeader
          poll={poll}
          progressLabel={
            formatScreenQuestionProgressLabel(questionProgress, "results") ||
            getScreenDiffusionLabel("RESULTS")
          }
          pill={voteOuvertResultats ? PILL_LIVE : PILL_FINAL}
          status={getScreenResultsPillLabel(voteOuvertResultats)}
          summary={summary}
        />
        {isRating ? (
          count === 0 ? (
            <p style={screenResultsEmptyStyle}>Aucune réponse pour le moment.</p>
          ) : (
            <ScreenStatsLayout
              stats={
                <>
                  <ScreenStatTile label="Moyenne" value={formatStat(rating.mean)} valueEm={10} />
                  {rating.median != null ? (
                    <ScreenStatTile label="Médiane" value={formatStat(rating.median)} valueEm={7} />
                  ) : null}
                </>
              }
            >
              {rating.minLabel || rating.maxLabel ? (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "1em",
                    fontSize: "1.8em",
                    fontWeight: 700,
                    color: "#e2e8f0",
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
              <ul style={distributionListStyle(rating.rows.length)}>
                {rating.rows.map((row) => (
                  <ScreenDistributionRow
                    key={row.value}
                    dense={rating.rows.length > 6}
                    value={row.value}
                    percent={rating.maxCount > 0 ? (row.count / rating.maxCount) * 100 : 0}
                    meta={`${row.count} vote${row.count > 1 ? "s" : ""} · ${formatStat(row.percent)} %`}
                  />
                ))}
              </ul>
            </ScreenStatsLayout>
          )
        ) : ranking.ranking.length === 0 ? (
          <p style={screenResultsEmptyStyle}>Aucun classement pour le moment.</p>
        ) : (
          <ol
            data-columns={layout.columns}
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "grid",
              gridAutoFlow: "column",
              gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${layout.rows}, auto)`,
              gap: "0.9em 1.4em",
            }}
          >
            {ranking.ranking.map((row) => {
              const points = Math.max(0, Number(row?.points) || 0);
              return (
                <li
                  key={String(row?.optionId)}
                  style={{
                    ...rowSurface,
                    fontSize: `${layout.fontEm}em`,
                    minWidth: 0,
                    padding: "0.4em 0.7em 0.5em",
                    display: "grid",
                    gap: "0.3em",
                    ...(row?.rank === 1
                      ? {
                          background: "rgba(124, 58, 237, 0.18)",
                          border: "0.05em solid rgba(167, 139, 250, 0.45)",
                        }
                      : null),
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.8em",
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "0.5em", minWidth: 0, flex: 1 }}>
                      <strong
                        style={{
                          flexShrink: 0,
                          minWidth: "1.6em",
                          fontSize: "1.3em",
                          fontWeight: 900,
                          color: "#c4b5fd",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {row?.rank}.
                      </strong>
                      <span
                        data-fit-text
                        style={{
                          display: "block",
                          flex: 1,
                          minWidth: 0,
                          fontWeight: 800,
                          lineHeight: 1.15,
                          color: "#f1f5f9",
                          overflowWrap: SCREEN_FIT_WRAP,
                        }}
                      >
                        {row?.tied ? "Ex æquo · " : ""}
                        {String(row?.label || "")}
                      </span>
                    </span>
                    <span
                      style={{
                        flexShrink: 0,
                        textAlign: "right",
                        whiteSpace: "nowrap",
                        fontVariantNumeric: "tabular-nums",
                        color: "#e2e8f0",
                        lineHeight: 1.1,
                      }}
                    >
                      <span style={{ display: "block", fontSize: "1.25em", fontWeight: 900 }}>
                        {points} point{points > 1 ? "s" : ""}
                      </span>
                      <span style={{ display: "block", fontSize: "0.7em", fontWeight: 700, color: "#cbd5e1" }}>
                        rang moyen {formatStat(row?.averageRank)}
                      </span>
                    </span>
                  </div>
                  <ScreenResultsBar percent={maxPoints > 0 ? (points / maxPoints) * 100 : 0} />
                </li>
              );
            })}
          </ol>
        )}
      </ScreenFit>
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
    const shownTerms = [...terms]
      .sort((a, b) => b.count - a.count)
      .slice(0, WORD_CLOUD_MAX_TERMS);
    const visible = new Set(shownTerms);
    body =
      terms.length === 0 ? (
        <p style={screenResultsEmptyStyle}>Aucun mot publié pour le moment.</p>
      ) : (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.6em 2em",
            padding: "0.6em 0",
          }}
        >
          {terms.filter((t) => visible.has(t)).map((term) => {
            const ratio = maxCount === minCount ? 0.5 : (term.count - minCount) / (maxCount - minCount);
            return (
              <span
                key={term.term || term.displayText}
                title={`${term.displayText} · ${term.count}`}
                data-fit-text
                style={{
                  maxWidth: "100%",
                  fontSize: `${(2.4 + ratio * 4.6).toFixed(2)}em`,
                  fontWeight: 800,
                  lineHeight: 1.1,
                  overflowWrap: SCREEN_FIT_WRAP,
                  color: ratio > 0.5 ? "#ede9fe" : "#c4b5fd",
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
      <div style={{ display: "grid", gap: "1em", textAlign: "center", padding: "1em 0" }}>
        <p
          style={{
            margin: 0,
            fontSize: "3.4em",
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
    const { shown, hidden } = limitScreenContributions(others);
    body = (
      <>
        {featured ? (
          <p
            data-fit-text
            style={{
              margin: 0,
              padding: "0.5em 0.8em",
              borderRadius: "0.6em",
              background: "rgba(124, 58, 237, 0.22)",
              border: "0.05em solid rgba(167, 139, 250, 0.45)",
              fontSize: "3em",
              lineHeight: 1.25,
              fontWeight: 800,
              color: "#f8fafc",
              overflowWrap: SCREEN_FIT_WRAP,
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
              shown.length > 3 ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)",
            gap: "1em",
          }}
        >
          {shown.map((item) => (
            <li
              key={item.id}
              data-fit-text
              style={{
                minWidth: 0,
                padding: "0.5em 0.8em",
                borderRadius: "0.6em",
                background: "rgba(30, 41, 59, 0.55)",
                border: "0.05em solid rgba(148, 163, 184, 0.16)",
                fontSize: "2.2em",
                fontWeight: 600,
                lineHeight: 1.3,
                color: "#f1f5f9",
                overflowWrap: SCREEN_FIT_WRAP,
              }}
            >
              {item.text}
            </li>
          ))}
        </ul>
        {hidden > 0 ? (
          <p style={{ margin: 0, fontSize: "1.8em", fontWeight: 700, color: "#94a3b8" }}>
            + {hidden} autre{hidden > 1 ? "s" : ""} contribution{hidden > 1 ? "s" : ""}
          </p>
        ) : null}
      </>
    );
  }

  return (
    <main
      data-testid={`screen-results-${isCloud ? "word-cloud" : "open-text"}`}
      style={{ ...shell, textAlign: "left", overflow: "hidden", ...screenResultsMainStyle }}
    >
      <ScreenFit>
        <ScreenResultsHeader
          poll={poll}
          progressLabel={
            formatScreenQuestionProgressLabel(questionProgress, "results") ||
            getScreenDiffusionLabel("RESULTS")
          }
          pill={voteOuvertResultats ? PILL_LIVE : PILL_FINAL}
          status={getScreenResultsPillLabel(voteOuvertResultats)}
          summary={summary}
        />
        {body}
      </ScreenFit>
    </main>
  );
}

export function ScreenResults(props) {
  const poll = props?.poll;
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
      const primaryName = String(primary.displayName || "Gagnant");
      return (
        <main
          data-testid="screen-results-contest-winner"
          style={{
            ...props.shell,
            textAlign: "center",
            overflow: "hidden",
            ...screenResultsMainStyle,
          }}
        >
          <ScreenFit contentStyle={{ alignItems: "center", gap: "1em" }}>
            <p
              style={{
                margin: 0,
                fontSize: "1.9em",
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
                fontSize: "3em",
                fontWeight: 800,
                color: "#e2e8f0",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
              }}
            >
              Gagnant
            </p>
            <h1
              data-fit-text
              style={{
                margin: 0,
                width: "100%",
                fontSize: primaryName.length > 18 ? "6em" : "9em",
                fontWeight: 900,
                lineHeight: 1.05,
                letterSpacing: "-0.03em",
                color: "#f8fafc",
                textWrap: "balance",
                overflowWrap: SCREEN_FIT_WRAP,
              }}
            >
              {primaryName}
            </h1>
            <p
              data-fit-text
              style={{
                margin: 0,
                width: "100%",
                fontSize: "3em",
                fontWeight: 700,
                color: "#c4b5fd",
                overflowWrap: SCREEN_FIT_WRAP,
              }}
            >
              {contestPrize}
            </p>
            {others.length > 0 ? (
              <ul
                style={{
                  listStyle: "none",
                  margin: 0,
                  padding: 0,
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  gap: "0.6em",
                }}
              >
                {others.map((w) => (
                  <li
                    key={String(w.id)}
                    style={{
                      color: "#e2e8f0",
                      fontSize: "2em",
                      fontWeight: 700,
                      padding: "0.25em 0.8em",
                      borderRadius: "9999px",
                      background: "rgba(124, 58, 237, 0.22)",
                    }}
                  >
                    {String(w.displayName || "Gagnant")}
                  </li>
                ))}
              </ul>
            ) : null}
          </ScreenFit>
        </main>
      );
    }

    return (
      <main
        data-testid="screen-results-contest"
        style={{ ...props.shell, textAlign: "left", overflow: "hidden", ...screenResultsMainStyle }}
      >
        <ScreenFit>
          <ScreenResultsHeader
            poll={poll}
            progressLabel={progressLabel}
            pill={PILL_CONTEST}
            title={questionAffichee}
            align="center"
          />
          <section
            style={{
              borderRadius: "1.4em",
              border: "0.1em solid rgba(167, 139, 250, 0.35)",
              background:
                "linear-gradient(165deg, rgba(124,58,237,0.14) 0%, rgba(15,23,42,0.75) 100%)",
              padding: "1.8em 2em",
              display: "grid",
              gap: "1em",
              textAlign: "center",
            }}
          >
            <p
              style={{
                margin: 0,
                color: "#c4b5fd",
                fontSize: "1.8em",
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              Lot à gagner
            </p>
            <p
              data-fit-text
              style={{
                margin: 0,
                color: "#ede9fe",
                fontSize: "4.4em",
                lineHeight: 1.15,
                fontWeight: 900,
                overflowWrap: SCREEN_FIT_WRAP,
              }}
            >
              {contestPrize}
            </p>
            <p
              style={{
                margin: 0,
                color: "#e2e8f0",
                fontSize: "3em",
                fontWeight: 800,
              }}
            >
              {participants} participant{participants !== 1 ? "s" : ""}
            </p>
            <p style={{ margin: 0, color: "#94a3b8", fontSize: "1.8em" }}>
              Tirage : {quota} gagnant{quota !== 1 ? "s" : ""}
            </p>
          </section>
        </ScreenFit>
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
