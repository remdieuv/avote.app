"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  SCREEN_FINISHED_SUBTITLE,
  SCREEN_QR_CTA_JOIN,
  getScreenDiffusionLabel,
  getScreenWaitingDiffusionLabel,
} from "@/lib/diffusionUx";
import { RehearsalSupportBadge } from "@/components/RehearsalSupportBadge";
import { buildParticipantAbsoluteUrl } from "@/lib/rehearsalJoinUrl";
import { ScreenFit, SCREEN_FIT_WRAP } from "@/components/screen/ScreenFit";
import { SCREEN_UNIT } from "@/lib/screenLayout";

const sceneStyle = (shell) => ({
  ...shell,
  overflow: "hidden",
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  textAlign: "center",
  fontSize: SCREEN_UNIT,
  padding: "1.2em 2em",
  boxSizing: "border-box",
});

const centeredContent = { alignItems: "center", gap: "1.3em" };

/**
 * Scène WAITING — entrée dans la Salle : titre + CTA + GROS QR.
 * @param {{
 *   shell: Record<string, unknown>;
 *   joinSlug: string | null | undefined;
 *   pollsProgress?: { current?: number; total?: number } | null;
 *   pastPollsCount?: number | null;
 *   waitingTitle?: string | null;
 *   waitingBody?: string | null;
 * }} props
 */
export function ScreenWaiting({
  shell,
  joinSlug,
  pollsProgress = null,
  pastPollsCount = null,
  waitingTitle = null,
  waitingBody = null,
}) {
  const [joinUrl, setJoinUrl] = useState("");

  useEffect(() => {
    if (!joinSlug || typeof window === "undefined") return;
    setJoinUrl(
      buildParticipantAbsoluteUrl({
        origin: window.location.origin,
        slug: joinSlug,
        search: window.location.search,
      }),
    );
  }, [joinSlug]);

  return (
    <main style={sceneStyle(shell)}>
      <ScreenFit max={1.4} contentStyle={centeredContent}>
        <h1
          data-fit-text
          style={{
            margin: 0,
            fontSize: "4.6em",
            fontWeight: 900,
            letterSpacing: "-0.02em",
            lineHeight: 1.05,
            color: "#f8fafc",
            maxWidth: waitingTitle ? "20em" : "18em",
            textWrap: "balance",
            overflowWrap: SCREEN_FIT_WRAP,
          }}
        >
          {waitingTitle ||
            getScreenWaitingDiffusionLabel({ pollsProgress, pastPollsCount })}
        </h1>

        {waitingBody ? (
          <p
            style={{
              margin: 0,
              fontSize: "2em",
              fontWeight: 600,
              lineHeight: 1.4,
              color: "#cbd5e1",
              maxWidth: "30em",
            }}
          >
            {waitingBody}
          </p>
        ) : null}

        <p
          style={{
            margin: 0,
            fontSize: "2.8em",
            fontWeight: 900,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "#e2e8f0",
          }}
        >
          {SCREEN_QR_CTA_JOIN}
        </p>

        {joinUrl ? (
          <>
            <RehearsalSupportBadge url={joinUrl} />
            <div
              style={{
                padding: "1.1em",
                borderRadius: "1.4em",
                background: "#ffffff",
                boxShadow: "0 1.2em 3em rgba(0,0,0,0.45)",
                lineHeight: 0,
              }}
            >
              <QRCodeSVG
                value={joinUrl}
                size={720}
                level="M"
                marginSize={2}
                bgColor="#ffffff"
                fgColor="#0f172a"
                style={{ width: "24em", height: "24em" }}
              />
            </div>
          </>
        ) : null}
      </ScreenFit>
    </main>
  );
}

/**
 * Scène FINISHED — clôture Screen A/B (vidéoprojecteur + mobile).
 * @param {{
 *   shell: Record<string, unknown>;
 *   eventTitle?: string | null;
 * }} props
 */
export function ScreenFinished({ shell, eventTitle = null }) {
  const title =
    typeof eventTitle === "string" && eventTitle.trim()
      ? eventTitle.trim()
      : null;

  return (
    <main style={sceneStyle(shell)}>
      <ScreenFit contentStyle={centeredContent}>
        {title ? (
          <p
            data-fit-text
            style={{
              margin: 0,
              fontSize: "2.4em",
              fontWeight: 800,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: "#94a3b8",
              maxWidth: "30em",
              textWrap: "balance",
              overflowWrap: SCREEN_FIT_WRAP,
            }}
          >
            {title}
          </p>
        ) : null}
        <h1
          style={{
            margin: 0,
            fontSize: "6em",
            fontWeight: 900,
            letterSpacing: "-0.03em",
            lineHeight: 1.08,
            color: "#f8fafc",
            maxWidth: "14em",
            textWrap: "balance",
          }}
        >
          {getScreenDiffusionLabel("FINISHED")}
        </h1>
        <p
          style={{
            margin: 0,
            fontSize: "3em",
            fontWeight: 700,
            lineHeight: 1.25,
            color: "#cbd5e1",
            maxWidth: "22em",
            textWrap: "balance",
          }}
        >
          {SCREEN_FINISHED_SUBTITLE}
        </p>
      </ScreenFit>
    </main>
  );
}
