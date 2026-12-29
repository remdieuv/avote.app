"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  chronoRestantSecondes,
  formatCountdownVerbose,
  syncQuestionTimerClockOffset,
} from "@/lib/chronoFormat";
import {
  SCREEN_CLOSED_LABEL,
  SCREEN_QR_CTA_VOTE,
  formatScreenOptionLine,
  formatScreenQuestionProgressLabel,
  getScreenClosedAwaitingResultsLabelForPoll,
  getScreenParticipationCountLabel,
  isScreenQuizAnswerRevealed,
  screenOptionLetter,
  sortScreenOptions,
} from "@/lib/diffusionUx";
import { formatAutoRevealCountdownLabel } from "@/lib/participantLiveFlow";
import { RehearsalSupportBadge } from "@/components/RehearsalSupportBadge";
import { buildParticipantAbsoluteUrl } from "@/lib/rehearsalJoinUrl";
import { PollQuestionDescription } from "@/components/PollQuestionDescription";
import { optionsNotationOrdonnees } from "@/lib/notationPoll";
import { ScreenFit, SCREEN_FIT_WRAP } from "@/components/screen/ScreenFit";
import {
  SCREEN_UNIT,
  getScreenOptionsLayout,
  getScreenRatingColumns,
  getScreenTitleEm,
  longestLabelLength,
} from "@/lib/screenLayout";

/**
 * QR de vote (colonne latérale) — bien lisible sans rivaliser avec la question.
 * @param {{ slug: string }} props
 */
function BlocQrSecondaire({ slug }) {
  const [joinUrl, setJoinUrl] = useState("");

  useEffect(() => {
    if (!slug || typeof window === "undefined") return;
    setJoinUrl(
      buildParticipantAbsoluteUrl({
        origin: window.location.origin,
        slug,
        search: window.location.search,
      }),
    );
  }, [slug]);

  if (!joinUrl) return null;

  return (
    <div
      aria-label="Rejoindre pour voter"
      className="avote-screen-qr"
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "0.5em",
        padding: "0.8em",
        borderRadius: "1em",
        background: "rgba(255,255,255,0.97)",
        boxShadow: "0 0.6em 1.8em rgba(0,0,0,0.28)",
        boxSizing: "border-box",
      }}
    >
      <RehearsalSupportBadge url={joinUrl} compact />
      <QRCodeSVG
        value={joinUrl}
        size={512}
        level="M"
        marginSize={1}
        bgColor="#ffffff"
        fgColor="#0f172a"
        style={{ width: "100%", height: "auto" }}
      />
      <p
        style={{
          margin: 0,
          fontSize: "1.5em",
          lineHeight: 1.15,
          fontWeight: 800,
          color: "#334155",
          textAlign: "center",
        }}
      >
        {SCREEN_QR_CTA_VOTE}
      </p>
    </div>
  );
}

/**
 * Écran projection : VOTING (question + options + chrono + votes + QR secondaire)
 * ou CLOSED (même composition sans résultats, bandeau VOTE TERMINÉ).
 *
 * @param {{
 *   shell: Record<string, unknown>;
 *   poll: Record<string, unknown>;
 *   chronometreApi: Record<string, unknown> | null | undefined;
 *   chronoTick: number;
 *   voteOuvert: boolean;
 *   joinSlug: string | null | undefined;
 *   questionProgress?: { current: number; total: number } | null;
 *   closedBannerLabel?: string | null;
 *   autoRevealUntilIso?: string | null;
 *   qrScale?: number;
 *   compactQuestionText?: boolean;
 *   fullScreenQr?: boolean;
 *   compactChrono?: boolean;
 * }} props
 */
export function ScreenQuestion({
  shell,
  poll,
  chronometreApi,
  chronoTick,
  voteOuvert,
  joinSlug,
  questionProgress = null,
  closedBannerLabel = null,
  autoRevealUntilIso = null,
  qrScale = 1,
  compactQuestionText = false,
  fullScreenQr = false,
  compactChrono = false,
}) {
  void qrScale;
  void fullScreenQr;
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

  const affichageChrono = useMemo(() => {
    if (secondesChronoVote === null) {
      return { text: "—", chronoLong: false };
    }
    const text = formatCountdownVerbose(secondesChronoVote);
    return { text, chronoLong: text.includes(" j ") };
  }, [secondesChronoVote]);

  const questionAffichee =
    (typeof poll?.question === "string" && poll.question) ||
    (typeof poll?.title === "string" && poll.title) ||
    (String(poll?.type || "").toUpperCase() === "QUIZ" ? "Quiz" : "Question");

  const slugQr =
    typeof joinSlug === "string" && joinSlug.length > 0 ? joinSlug : null;

  const options = useMemo(
    () => sortScreenOptions(poll?.options),
    [poll?.options],
  );

  const participationLabel = useMemo(
    () => getScreenParticipationCountLabel(poll),
    [poll],
  );
  const isRating = String(poll?.type || "").toUpperCase() === "RATING";
  const ratingScale = useMemo(
    () => (isRating ? optionsNotationOrdonnees(poll?.options ?? []) : []),
    [isRating, poll?.options],
  );
  const quizRevealedClosed =
    !voteOuvert && isScreenQuizAnswerRevealed(poll);

  /** C1 — décompte auto-reveal en footer, sans remplacer question + réponses. */
  const autoRevealCountdownSec = useMemo(() => {
    void chronoTick;
    if (voteOuvert) return null;
    if (typeof autoRevealUntilIso !== "string" || !autoRevealUntilIso.trim()) {
      return null;
    }
    const t = new Date(autoRevealUntilIso).getTime();
    if (Number.isNaN(t)) return null;
    return Math.max(0, Math.ceil((t - Date.now()) / 1000));
  }, [autoRevealUntilIso, chronoTick, voteOuvert]);

  const closedAwaitLabel = !voteOuvert
    ? typeof autoRevealCountdownSec === "number"
      ? formatAutoRevealCountdownLabel(autoRevealCountdownSec)
      : getScreenClosedAwaitingResultsLabelForPoll({
          quizAnswerRevealed: quizRevealedClosed,
          pollType: poll?.type,
          leadEnabled: poll?.leadEnabled,
          openTextPublic: poll?.openTextPublic,
        })
    : null;

  const progressLabel = formatScreenQuestionProgressLabel(
    questionProgress,
    voteOuvert ? "voting" : "closed",
  );

  const pollType = String(poll?.type || "").toUpperCase();
  const optionsLayout = getScreenOptionsLayout({
    count: options.length,
    longest: longestLabelLength(options),
  });
  const ratingColumns = getScreenRatingColumns(ratingScale.length);
  const contributionHint =
    voteOuvert && pollType === "WORD_CLOUD"
      ? "Proposez un mot depuis votre téléphone"
      : voteOuvert && pollType === "OPEN_TEXT"
        ? "Répondez depuis votre téléphone"
        : null;
  const titleEm = getScreenTitleEm(questionAffichee) * (compactQuestionText ? 0.8 : 1);

  const chronoUrgent =
    secondesChronoVote !== null && secondesChronoVote <= 10;
  const showChrono = Boolean(voteOuvert && chronometreApi);
  const showAside = Boolean(voteOuvert && (slugQr || chronometreApi));

  const ratingMin = String(poll?.ratingMinLabel || "").trim();
  const ratingMax = String(poll?.ratingMaxLabel || "").trim();

  return (
    <main
      data-testid="screen-question"
      style={{
        ...shell,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
        textAlign: "center",
        boxSizing: "border-box",
        fontSize: SCREEN_UNIT,
        padding: "1.2em 2em",
        gap: "0.8em",
      }}
    >
      <style>{`
        .avote-screen-columns { flex-direction: row; }
        .avote-screen-aside { width: 19em; flex-direction: column; }
        .avote-screen-qr { width: 17em; max-width: 100%; }
        @media (max-aspect-ratio: 1/1) {
          .avote-screen-columns { flex-direction: column; }
          .avote-screen-aside { width: 100%; flex-direction: row; flex-wrap: wrap; }
          .avote-screen-qr { width: 11em; }
        }
      `}</style>

      {progressLabel ? (
        <p
          style={{
            flexShrink: 0,
            margin: 0,
            fontSize: "1.9em",
            fontWeight: 900,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: voteOuvert ? "#86efac" : "#cbd5e1",
          }}
        >
          {progressLabel}
        </p>
      ) : null}

      <div
        className="avote-screen-columns"
        style={{
          flex: "1 1 0",
          minHeight: 0,
          display: "flex",
          gap: "2em",
        }}
      >
        <ScreenFit>
          {!voteOuvert ? (
            <p
              data-fit-text
              style={{
                margin: 0,
                fontSize: "3em",
                lineHeight: 1.1,
                fontWeight: 900,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                color: "#f8fafc",
                textWrap: "balance",
                overflowWrap: SCREEN_FIT_WRAP,
              }}
            >
              {typeof closedBannerLabel === "string" && closedBannerLabel.trim()
                ? closedBannerLabel.trim()
                : SCREEN_CLOSED_LABEL}
            </p>
          ) : null}

          <header
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "0.5em",
            }}
          >
            <h1
              data-fit-text
              style={{
                margin: 0,
                width: "100%",
                maxWidth: titleEm >= 3.8 ? "22em" : "none",
                fontSize: `${titleEm}em`,
                fontWeight: 900,
                lineHeight: 1.1,
                letterSpacing: "-0.02em",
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
              style={{
                margin: 0,
                fontSize: compactQuestionText ? "1.5em" : "1.8em",
                maxWidth: "40em",
              }}
            />
          </header>

          {contributionHint ? (
            <p
              data-fit-text
              style={{
                margin: "0.4em 0 0 0",
                fontSize: "2.6em",
                fontWeight: 700,
                color: "#cbd5e1",
                overflowWrap: SCREEN_FIT_WRAP,
              }}
            >
              {contributionHint}
            </p>
          ) : null}

          {isRating ? (
            <div
              data-testid="screen-question-rating"
              style={{
                display: "flex",
                flexDirection: "column",
                alignSelf: "center",
                gap: "0.9em",
                width: "100%",
                maxWidth: `${ratingColumns * 8}em`,
                marginTop: "0.6em",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${ratingColumns}, minmax(0, 1fr))`,
                  gap: "0.6em",
                }}
              >
                {ratingScale.map(({ opt, valeur, index }) => (
                  <span
                    key={String(opt?.id ?? index)}
                    style={{
                      display: "grid",
                      placeItems: "center",
                      minHeight: "7em",
                      minWidth: 0,
                      borderRadius: "1em",
                      background: quizRevealedClosed
                        ? "rgba(22, 163, 74, 0.28)"
                        : "rgba(30, 41, 59, 0.72)",
                      border: quizRevealedClosed
                        ? "0.18em solid #4ade80"
                        : "0.14em solid rgba(148, 163, 184, 0.35)",
                      color: "#f8fafc",
                    }}
                  >
                    <span
                      style={{
                        fontSize: ratingColumns > 7 ? "3em" : "4em",
                        fontWeight: 900,
                        lineHeight: 1,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {String(opt?.label ?? valeur)}
                    </span>
                  </span>
                ))}
              </div>
              {ratingMin || ratingMax ? (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "1em",
                    fontSize: "2em",
                    lineHeight: 1.2,
                    fontWeight: 700,
                    color: "#e2e8f0",
                  }}
                >
                  <span
                    data-fit-text
                    style={{ textAlign: "left", maxWidth: "48%", minWidth: 0, overflowWrap: SCREEN_FIT_WRAP }}
                  >
                    {ratingMin ? `${ratingScale[0]?.valeur ?? ""}\u00a0— ${ratingMin}` : ""}
                  </span>
                  <span
                    data-fit-text
                    style={{ textAlign: "right", maxWidth: "48%", minWidth: 0, overflowWrap: SCREEN_FIT_WRAP }}
                  >
                    {ratingMax
                      ? `${ratingMax}\u00a0—\u00a0${ratingScale[ratingScale.length - 1]?.valeur ?? ""}`
                      : ""}
                  </span>
                </div>
              ) : null}
            </div>
          ) : options.length > 0 ? (
            <ul
              data-testid="screen-question-options"
              data-columns={optionsLayout.columns}
              style={{
                listStyle: "none",
                margin: "0.6em 0 0 0",
                padding: 0,
                width: "100%",
                display: "grid",
                gridTemplateColumns: `repeat(${optionsLayout.columns}, minmax(0, 1fr))`,
                gridAutoRows: "1fr",
                gap: "1em",
              }}
            >
              {options.map((opt, idx) => {
                const letter = screenOptionLetter(idx);
                const label =
                  (typeof opt?.label === "string" && opt.label) || `Option ${letter}`;
                const isCorrectHighlight =
                  quizRevealedClosed && Boolean(opt?.isCorrect);
                const displayLabel = quizRevealedClosed
                  ? formatScreenOptionLine(letter, label)
                  : label;
                return (
                  <li
                    key={String(opt.id ?? idx)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.6em",
                      textAlign: "left",
                      minWidth: 0,
                      fontSize: `${optionsLayout.fontEm}em`,
                      padding: "0.55em 0.7em",
                      borderRadius: "0.55em",
                      background: isCorrectHighlight
                        ? "rgba(22, 163, 74, 0.28)"
                        : "rgba(30, 41, 59, 0.72)",
                      border: isCorrectHighlight
                        ? "0.1em solid #4ade80"
                        : "0.06em solid rgba(148, 163, 184, 0.35)",
                      opacity:
                        quizRevealedClosed && !isCorrectHighlight ? 0.55 : 1,
                      boxShadow: isCorrectHighlight
                        ? "0 0.3em 1em rgba(22, 163, 74, 0.3)"
                        : undefined,
                    }}
                  >
                    <span
                      style={{
                        flexShrink: 0,
                        width: "1.7em",
                        height: "1.7em",
                        borderRadius: "0.35em",
                        display: "grid",
                        placeItems: "center",
                        fontWeight: 900,
                        color: "#0f172a",
                        background: isCorrectHighlight
                          ? "#4ade80"
                          : voteOuvert
                            ? "#86efac"
                            : "#cbd5e1",
                      }}
                    >
                      {letter}
                    </span>
                    <span
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        flex: 1,
                        minWidth: 0,
                      }}
                    >
                      <span
                        data-fit-text
                        style={{
                          fontWeight: 800,
                          lineHeight: 1.15,
                          color: "#f8fafc",
                          overflowWrap: SCREEN_FIT_WRAP,
                        }}
                      >
                        {displayLabel}
                      </span>
                      {isCorrectHighlight ? (
                        <span
                          style={{
                            fontSize: "0.6em",
                            fontWeight: 900,
                            letterSpacing: "0.08em",
                            textTransform: "uppercase",
                            color: "#bbf7d0",
                          }}
                        >
                          Bonne réponse
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </ScreenFit>

        {showAside ? (
          <aside
            className="avote-screen-aside"
            style={{
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "1em",
              minHeight: 0,
            }}
          >
            {showChrono ? (
              <div
                data-testid="screen-question-chrono"
                style={{
                  padding: compactChrono ? "0.4em 1em" : "0.7em 1.2em",
                  borderRadius: "1em",
                  minWidth: "13em",
                  background: chronoUrgent
                    ? "rgba(127, 29, 29, 0.55)"
                    : "rgba(15, 23, 42, 0.72)",
                  border: chronoUrgent
                    ? "0.14em solid rgba(251, 113, 133, 0.75)"
                    : "0.14em solid rgba(148, 163, 184, 0.35)",
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: "1.2em",
                    color: chronoUrgent ? "#fecdd3" : "#cbd5e1",
                    fontWeight: 800,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                  }}
                >
                  {chronometreApi.isPaused ? "Chrono en pause" : "Temps restant"}
                </p>
                <p
                  style={{
                    margin: "0.1em 0 0 0",
                    fontSize: affichageChrono.chronoLong
                      ? "3em"
                      : compactChrono
                        ? "4.5em"
                        : "6em",
                    fontWeight: 900,
                    fontVariantNumeric: "tabular-nums",
                    lineHeight: 1,
                    color: chronoUrgent ? "#fb7185" : "#f1f5f9",
                  }}
                >
                  {affichageChrono.text}
                </p>
              </div>
            ) : null}
            <p
              style={{
                margin: 0,
                fontSize: "2.2em",
                lineHeight: 1.2,
                fontWeight: 800,
                color: "#e2e8f0",
              }}
            >
              {participationLabel}
            </p>
            {slugQr ? <BlocQrSecondaire slug={slugQr} /> : null}
          </aside>
        ) : null}
      </div>

      {!showAside ? (
        <footer
          style={{
            flexShrink: 0,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "baseline",
            justifyContent: "center",
            gap: "0.4em 2em",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "2.2em",
              fontWeight: 800,
              color: "#e2e8f0",
            }}
          >
            {participationLabel}
          </p>
          {closedAwaitLabel ? (
            <p
              style={{
                margin: 0,
                fontSize: "1.9em",
                fontWeight: 700,
                color: "#94a3b8",
              }}
            >
              {closedAwaitLabel}
            </p>
          ) : null}
        </footer>
      ) : null}
    </main>
  );
}
