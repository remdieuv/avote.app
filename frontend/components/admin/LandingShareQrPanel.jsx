"use client";

import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  QR_PRINT_PNG_SIZE,
  downloadQrPngFromElement,
  downloadQrSvgFromElement,
} from "@/lib/qrDownload";
import {
  LANDING_ADMIN_PURPLE_BORDER,
  landingAdminCardStyle,
} from "@/lib/landingAdminTheme";

/**
 * @param {{
 *   title: string;
 *   description: string;
 *   pathHint: string;
 *   absoluteUrl: string | null;
 *   slug: string | null;
 *   fileStem: string;
 *   testId: string;
 *   btnSecondaryStyle?: Record<string, string | number>;
 *   hintStyle?: Record<string, string | number>;
 * }} props
 */
function QrShareBlock({
  title,
  description,
  pathHint,
  absoluteUrl,
  slug,
  fileStem,
  testId,
  btnSecondaryStyle,
  hintStyle,
}) {
  const svgHostRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(/** @type {null | "png" | "svg"} */ (null));
  const [exportError, setExportError] = useState(
    /** @type {string | null} */ (null),
  );

  const secondary = btnSecondaryStyle || {
    padding: "0.45rem 0.8rem",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    background: "#fff",
    color: "#334155",
    fontWeight: 650,
    fontSize: "0.84rem",
    fontFamily: "inherit",
    cursor: "pointer",
  };
  const hint = hintStyle || {
    margin: 0,
    fontSize: "0.82rem",
    color: "#64748b",
    lineHeight: 1.45,
  };

  async function copyLink() {
    if (!absoluteUrl) return;
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  function openLink() {
    if (!absoluteUrl) return;
    window.open(absoluteUrl, "_blank", "noopener,noreferrer");
  }

  function getSvg() {
    return svgHostRef.current?.querySelector("svg") || null;
  }

  async function downloadPng() {
    if (!absoluteUrl || !slug) return;
    setBusy("png");
    setExportError(null);
    try {
      await downloadQrPngFromElement(
        getSvg(),
        `avote-qr-${slug}-${fileStem}`,
        QR_PRINT_PNG_SIZE,
      );
    } catch (e) {
      setExportError(
        e?.message ||
          "Téléchargement PNG impossible. Réessayez ou utilisez le SVG.",
      );
    } finally {
      setBusy(null);
    }
  }

  function downloadSvg() {
    if (!absoluteUrl || !slug) return;
    setBusy("svg");
    setExportError(null);
    try {
      downloadQrSvgFromElement(getSvg(), `avote-qr-${slug}-${fileStem}`);
    } catch (e) {
      setExportError(
        e?.message || "Téléchargement SVG impossible. Réessayez.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      data-testid={testId}
      style={{
        padding: "1rem",
        borderRadius: 14,
        border: `1px solid ${LANDING_ADMIN_PURPLE_BORDER}`,
        background: "#faf8ff",
        display: "grid",
        gap: "0.75rem",
      }}
    >
      <div>
        <p
          style={{
            margin: "0 0 0.25rem",
            fontSize: "0.95rem",
            fontWeight: 800,
            color: "#0f172a",
          }}
        >
          {title}
        </p>
        <p style={{ ...hint, margin: 0 }}>{description}</p>
        <p
          style={{
            margin: "0.35rem 0 0",
            fontSize: "0.78rem",
            fontWeight: 700,
            color: "#7c3aed",
          }}
        >
          {pathHint}
        </p>
      </div>

      {absoluteUrl ? (
        <>
          <div
            ref={svgHostRef}
            style={{
              display: "inline-flex",
              padding: "0.75rem",
              background: "#fff",
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              width: "fit-content",
            }}
          >
            <QRCodeSVG
              value={absoluteUrl}
              size={220}
              level="M"
              includeMargin
              bgColor="#ffffff"
              fgColor="#000000"
            />
          </div>

          {exportError ? (
            <p
              role="alert"
              data-testid={`${testId}-export-error`}
              style={{
                margin: 0,
                fontSize: "0.82rem",
                fontWeight: 650,
                color: "#b91c1c",
                lineHeight: 1.4,
              }}
            >
              {exportError}
            </p>
          ) : null}

          <div>
            <p
              style={{
                margin: "0 0 0.3rem",
                fontSize: "0.72rem",
                fontWeight: 700,
                color: "#64748b",
              }}
            >
              Lien complet
            </p>
            <code
              style={{
                display: "block",
                fontSize: "0.78rem",
                padding: "0.5rem 0.65rem",
                borderRadius: 8,
                background: "#fff",
                border: "1px solid #e2e8f0",
                color: "#334155",
                wordBreak: "break-all",
              }}
            >
              {absoluteUrl}
            </code>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
            <button type="button" style={secondary} onClick={() => void copyLink()}>
              {copied ? "Lien copié" : "Copier le lien"}
            </button>
            <button type="button" style={secondary} onClick={openLink}>
              Ouvrir le lien
            </button>
            <button
              type="button"
              style={secondary}
              disabled={busy !== null}
              onClick={() => void downloadPng()}
            >
              {busy === "png" ? "…" : "Télécharger PNG"}
            </button>
            <button
              type="button"
              style={secondary}
              disabled={busy !== null}
              onClick={downloadSvg}
            >
              {busy === "svg" ? "…" : "Télécharger SVG"}
            </button>
          </div>
        </>
      ) : (
        <p style={hint}>Slug manquant — enregistrez l’événement pour générer les liens.</p>
      )}
    </div>
  );
}

/**
 * Partage et QR codes — deux destinations distinctes /join et /e.
 * @param {{
 *   slug: string | null;
 *   absoluteJoinUrl: string | null;
 *   absoluteLandingUrl: string | null;
 *   btnSecondaryStyle?: Record<string, string | number>;
 *   hintStyle?: Record<string, string | number>;
 * }} props
 */
export function LandingShareQrPanel({
  slug,
  absoluteJoinUrl,
  absoluteLandingUrl,
  btnSecondaryStyle,
  hintStyle,
}) {
  const hint = hintStyle || {
    margin: 0,
    fontSize: "0.84rem",
    color: "#64748b",
    lineHeight: 1.5,
  };

  return (
    <section style={landingAdminCardStyle} data-testid="landing-admin-partage">
      <h2
        style={{
          margin: "0 0 0.55rem",
          fontSize: "0.72rem",
          fontWeight: 800,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "#64748b",
        }}
      >
        QR codes et partage
      </h2>
      <p style={{ ...hint, margin: "0 0 1rem" }}>
        Deux destinations distinctes : participation directe (/join) et mini-site
        événementiel (/e). Les URL et redirections actuelles sont conservées.
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(16rem, 1fr))",
          gap: "1rem",
        }}
      >
        <QrShareBlock
          title="QR participation directe"
          description="Envoie les participants dans la salle de vote / catalogue (/join)."
          pathHint="/join — salle et vote"
          absoluteUrl={absoluteJoinUrl}
          slug={slug}
          fileStem="join"
          testId="landing-share-qr-join"
          btnSecondaryStyle={btnSecondaryStyle}
          hintStyle={hintStyle}
        />
        <QrShareBlock
          title="QR mini-site événementiel"
          description="Ouvre l’accueil du mini-site public (/e) : programme, journal, galerie…"
          pathHint="/e — Accueil du mini-site"
          absoluteUrl={absoluteLandingUrl}
          slug={slug}
          fileStem="minisite"
          testId="landing-share-qr-e"
          btnSecondaryStyle={btnSecondaryStyle}
          hintStyle={hintStyle}
        />
      </div>
    </section>
  );
}
