"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { useEventMode } from "@/lib/useEventMode";

/**
 * QR secondaire (retardataires) — compact, ne rivalise pas avec question/réponses.
 * @param {{ slug: string }} props
 */
function BlocQrSecondaire({ slug }) {
  const [joinUrl, setJoinUrl] = useState("");
  const [cotePx, setCotePx] = useState(112);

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

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    const apply = () => {
      const forced = Math.round(
        Math.min(window.innerWidth * 0.14, window.innerHeight * 0.18),
      );
      setCotePx(Math.max(88, Math.min(forced, 160)));
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);

  if (!joinUrl) return null;

  return (
    <aside
      aria-label="Rejoindre pour voter"
      style={{
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "0.45rem",
        padding: "0.55rem 0.65rem",
        borderRadius: "14px",
        background: "rgba(255,255,255,0.97)",
        boxShadow: "0 10px 28px rgba(0,0,0,0.28)",
      }}
    >
      <RehearsalSupportBadge url={joinUrl} compact />
      <QRCodeSVG
        value={joinUrl}
        size={cotePx}
        level="M"
        marginSize={1}
        bgColor="#ffffff"
        fgColor="#0f172a"
      />
      <p
        style={{
          margin: 0,
          fontSize: "clamp(0.72rem, 1.35vw, 0.92rem)",
          fontWeight: 800,
          color: "#334155",
          textAlign: "center",
          letterSpacing: "0.02em",
        }}
      >
        {SCREEN_QR_CTA_VOTE}
      </p>
    </aside>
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
  const eventMode = useEventMode(poll);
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

  const optCount = options.length;
  const gridCols =
    optCount <= 2
      ? "repeat(2, minmax(0, 1fr))"
      : optCount === 3
        ? "repeat(3, minmax(0, 1fr))"
        : "repeat(2, minmax(0, 1fr))";

  const chronoUrgent =
    secondesChronoVote !== null && secondesChronoVote <= 10;

  return (
    <main
      style={{
        ...shell,
        height: "100dvh",
        minHeight: "100dvh",
        maxHeight: "100dvh",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
        textAlign: "center",
        boxSizing: "border-box",
        padding:
          "clamp(0.75rem, 2.2vw, 1.5rem) clamp(0.9rem, 3vw, 1.85rem)",
        gap: "clamp(0.55rem, 1.6vw, 1rem)",
      }}
    >
      {eventMode.isTestMode ? (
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
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "clamp(0.35rem, 1vw, 0.65rem)",
        }}
      >
        {progressLabel ? (
          <p
            style={{
              margin: 0,
              fontSize: "clamp(0.95rem, 2.4vw, 1.45rem)",
              fontWeight: 900,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: voteOuvert ? "#86efac" : "#cbd5e1",
            }}
          >
            {progressLabel}
          </p>
        ) : null}

        {!voteOuvert ? (
          <p
            style={{
              margin: 0,
              fontSize: "clamp(1.1rem, 3.6vw, 2.35rem)",
              fontWeight: 900,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "#f8fafc",
              maxWidth: "22ch",
              textWrap: "balance",
            }}
          >
            {typeof closedBannerLabel === "string" && closedBannerLabel.trim()
              ? closedBannerLabel.trim()
              : SCREEN_CLOSED_LABEL}
          </p>
        ) : null}

        <h1
          style={{
            margin: 0,
            fontSize: compactQuestionText
              ? "clamp(1.35rem, 4.2vw, 2.6rem)"
              : "clamp(1.75rem, 5.5vw, 3.85rem)",
            fontWeight: 900,
            lineHeight: 1.08,
            letterSpacing: "-0.03em",
            color: "#f8fafc",
            maxWidth: "28ch",
            textWrap: "balance",
          }}
        >
          {questionAffichee}
        </h1>
        <PollQuestionDescription
          description={poll?.description}
          variant="screen"
          style={
            compactQuestionText
              ? { fontSize: "clamp(0.85rem, 2vw, 1.15rem)", maxWidth: "36ch" }
              : undefined
          }
        />
      </header>

      {voteOuvert && chronometreApi ? (
        <div
          style={{
            flexShrink: 0,
            alignSelf: "center",
            padding: compactChrono
              ? "clamp(0.35rem, 1vw, 0.55rem) clamp(0.75rem, 2vw, 1.2rem)"
              : "clamp(0.55rem, 1.4vw, 0.85rem) clamp(1.1rem, 3vw, 2rem)",
            borderRadius: "16px",
            background: chronoUrgent
              ? "rgba(127, 29, 29, 0.55)"
              : "rgba(15, 23, 42, 0.72)",
            border: chronoUrgent
              ? "2px solid rgba(251, 113, 133, 0.75)"
              : "2px solid rgba(148, 163, 184, 0.35)",
            minWidth: "min(280px, 90%)",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "clamp(0.7rem, 1.3vw, 0.85rem)",
              color: chronoUrgent ? "#fecdd3" : "#94a3b8",
              fontWeight: 800,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
            }}
          >
            {chronometreApi.isPaused ? "Chrono en pause" : "Temps restant"}
          </p>
          <p
            style={{
              margin: "0.25rem 0 0 0",
              fontSize: compactChrono
                ? affichageChrono.chronoLong
                  ? "clamp(1.2rem, 4vw, 2.2rem)"
                  : "clamp(1.8rem, 6.5vw, 3.6rem)"
                : affichageChrono.chronoLong
                  ? "clamp(1.5rem, 5.5vw, 3.2rem)"
                  : "clamp(2.6rem, 10vw, 5.5rem)",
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

      {isRating ? (
        <div
          data-testid="screen-question-rating"
          style={{
            flex: "1 1 0",
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            gap: "clamp(0.75rem, 2vw, 1.4rem)",
            width: "100%",
            maxWidth: "min(1200px, 100%)",
            alignSelf: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "clamp(0.5rem, 1.4vw, 1rem)",
            }}
          >
            {ratingScale.map(({ opt, valeur, index }) => (
              <span
                key={String(opt?.id ?? index)}
                style={{
                  display: "grid",
                  placeItems: "center",
                  minWidth: "clamp(3.6rem, 8vw, 6rem)",
                  minHeight: "clamp(3.6rem, 8vw, 6rem)",
                  padding: "0.4rem 0.6rem",
                  borderRadius: "18px",
                  background: quizRevealedClosed
                    ? "rgba(22, 163, 74, 0.28)"
                    : "rgba(30, 41, 59, 0.72)",
                  border: quizRevealedClosed
                    ? "3px solid #4ade80"
                    : "2px solid rgba(148, 163, 184, 0.28)",
                  fontSize: "clamp(1.8rem, 4.6vw, 3.4rem)",
                  fontWeight: 900,
                  color: "#f8fafc",
                }}
              >
                {String(opt?.label ?? valeur)}
              </span>
            ))}
          </div>
          {String(poll?.ratingMinLabel || "").trim() ||
          String(poll?.ratingMaxLabel || "").trim() ? (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "1rem",
                width: "100%",
                fontSize: "clamp(1rem, 2.4vw, 1.7rem)",
                fontWeight: 700,
                color: "#cbd5e1",
              }}
            >
              <span style={{ textAlign: "left", maxWidth: "45%" }}>
                {String(poll?.ratingMinLabel || "").trim()
                  ? `${ratingScale[0]?.valeur ?? ""} — ${String(poll.ratingMinLabel).trim()}`
                  : ""}
              </span>
              <span style={{ textAlign: "right", maxWidth: "45%" }}>
                {String(poll?.ratingMaxLabel || "").trim()
                  ? `${String(poll.ratingMaxLabel).trim()} — ${ratingScale[ratingScale.length - 1]?.valeur ?? ""}`
                  : ""}
              </span>
            </div>
          ) : null}
        </div>
      ) : (
      <ul
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          flex: "1 1 0",
          minHeight: 0,
          width: "100%",
          maxWidth: "min(1200px, 100%)",
          alignSelf: "center",
          display: "grid",
          gridTemplateColumns: gridCols,
          gap: "clamp(0.55rem, 1.5vw, 1rem)",
          alignContent: optCount <= 4 ? "center" : "start",
          overflow: "auto",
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
                gap: "clamp(0.65rem, 1.8vw, 1.15rem)",
                textAlign: "left",
                padding:
                  "clamp(0.75rem, 2vw, 1.25rem) clamp(0.85rem, 2.2vw, 1.35rem)",
                borderRadius: "16px",
                background: isCorrectHighlight
                  ? "rgba(22, 163, 74, 0.28)"
                  : "rgba(30, 41, 59, 0.72)",
                border: isCorrectHighlight
                  ? "3px solid #4ade80"
                  : "2px solid rgba(148, 163, 184, 0.28)",
                minHeight: "clamp(4.2rem, 10vh, 6.5rem)",
                opacity:
                  quizRevealedClosed && !isCorrectHighlight ? 0.55 : 1,
                boxShadow: isCorrectHighlight
                  ? "0 0 0 1px rgba(74, 222, 128, 0.35), 0 12px 36px rgba(22, 163, 74, 0.25)"
                  : undefined,
              }}
            >
              <span
                style={{
                  flexShrink: 0,
                  width: "clamp(2.4rem, 5vw, 3.4rem)",
                  height: "clamp(2.4rem, 5vw, 3.4rem)",
                  borderRadius: "12px",
                  display: "grid",
                  placeItems: "center",
                  fontWeight: 900,
                  fontSize: "clamp(1.25rem, 3vw, 1.85rem)",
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
                  gap: "0.2rem",
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    fontSize: "clamp(1.15rem, 3.2vw, 2.15rem)",
                    fontWeight: 800,
                    lineHeight: 1.15,
                    color: "#f8fafc",
                    textWrap: "balance",
                  }}
                >
                  {displayLabel}
                </span>
                {isCorrectHighlight ? (
                  <span
                    style={{
                      fontSize: "clamp(0.85rem, 1.8vw, 1.15rem)",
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
      )}

      <footer
        style={{
          flexShrink: 0,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: slugQr && voteOuvert ? "space-between" : "center",
          gap: "clamp(0.65rem, 2vw, 1.25rem)",
          width: "100%",
          maxWidth: "min(1200px, 100%)",
          alignSelf: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: voteOuvert ? "flex-start" : "center",
            gap: "0.35rem",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "clamp(1.1rem, 2.8vw, 1.85rem)",
              fontWeight: 800,
              color: "#e2e8f0",
              letterSpacing: "-0.01em",
            }}
          >
            {participationLabel}
          </p>
          {closedAwaitLabel ? (
            <p
              style={{
                margin: 0,
                fontSize: "clamp(1rem, 2.4vw, 1.45rem)",
                fontWeight: 700,
                color: "#94a3b8",
              }}
            >
              {closedAwaitLabel}
            </p>
          ) : null}
        </div>

        {slugQr && voteOuvert ? <BlocQrSecondaire slug={slugQr} /> : null}
      </footer>
    </main>
  );
}
