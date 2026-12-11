"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { withRehearsalQuery } from "@/lib/publicTestParticipation";
import { downloadBlobFile } from "@/lib/qrDownload";

/**
 * Styles partagés — colonnes Partage & accès (régie).
 * Distinction visuelle Répétition (orange) / Public (vert).
 */

export const PARTAGE_PREMIUM_BORDER = "1px solid rgba(148, 163, 184, 0.28)";

export const PARTAGE_CARD = {
  borderRadius: "16px",
  border: PARTAGE_PREMIUM_BORDER,
  background: "rgba(255,255,255,0.9)",
  boxSizing: "border-box",
};

const QR_EXPORT_SOURCE_SIZE = 1024;

const qrExportBtnStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: "42px",
  border: PARTAGE_PREMIUM_BORDER,
  borderRadius: "12px",
  background: "rgba(255,255,255,0.8)",
  color: "#334155",
  fontSize: "0.72rem",
  fontWeight: 700,
  padding: "0.4rem 0.28rem",
  cursor: "pointer",
  boxShadow: "0 8px 18px rgba(15, 23, 42, 0.04)",
};

const qrExportBtnLabelWrap = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "0.06rem",
  lineHeight: 1.1,
};

const qrExportBtnFormat = {
  fontSize: "0.72rem",
  fontWeight: 800,
  letterSpacing: "0.02em",
};

const qrExportBtnHint = {
  fontSize: "0.62rem",
  fontWeight: 600,
  color: "#64748b",
};

/**
 * @param {string} path
 */
export function lienDiffusionAbsoluPartage(path) {
  if (typeof window === "undefined" || !path) return "";
  try {
    return new URL(path, window.location.origin).href;
  } catch {
    return "";
  }
}

function parseSvgMarkup(svgMarkup) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup, "image/svg+xml");
  return doc.documentElement;
}

/**
 * Aligné sur l’export régie historique (page événement).
 * @param {{ qrSvgMarkup: string; mirror?: boolean }} args
 */
function buildPrintableQrSvg({ qrSvgMarkup, mirror = false }) {
  const qrRoot = parseSvgMarkup(qrSvgMarkup);
  const sourceViewBox =
    qrRoot.getAttribute("viewBox") ||
    `0 0 ${QR_EXPORT_SOURCE_SIZE} ${QR_EXPORT_SOURCE_SIZE}`;
  const pageW = 1600;
  const pageH = 2000;
  const qrSize = 1240;
  const qrX = Math.round((pageW - qrSize) / 2);
  const qrY = 180;
  const qrInnerMarkup = qrRoot.innerHTML || "";
  const quietZone = 92;
  const quietRect = `<rect x="${qrX - quietZone}" y="${qrY - quietZone}" width="${qrSize + quietZone * 2}" height="${qrSize + quietZone * 2}" fill="#ffffff" />`;
  const qrGroup = [
    `<g transform="translate(${qrX} ${qrY})">`,
    `<svg width="${qrSize}" height="${qrSize}" viewBox="${sourceViewBox}" preserveAspectRatio="xMidYMid meet">`,
    qrInnerMarkup,
    `</svg>`,
    `</g>`,
  ].join("");
  const labelText = `<text x="${pageW / 2}" y="${qrY + qrSize + 160}" text-anchor="middle" fill="#0f172a" font-size="84" font-family="Arial, Helvetica, sans-serif" font-weight="700">Scannez pour participer</text>`;
  const printableBody = `${quietRect}${qrGroup}${labelText}`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${pageH}" viewBox="0 0 ${pageW} ${pageH}">`,
    `<rect x="0" y="0" width="${pageW}" height="${pageH}" fill="#ffffff" />`,
    mirror
      ? `<g transform="translate(${pageW} 0) scale(-1 1)">${printableBody}</g>`
      : printableBody,
    `</svg>`,
  ].join("");
}

/**
 * @param {string} svgMarkup
 * @param {number} [size]
 */
async function svgToPngBlob(svgMarkup, size = 2400) {
  const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = async () => {
        try {
          if (typeof el.decode === "function") await el.decode();
        } catch {
          // decode optional
        }
        resolve(el);
      };
      el.onerror = reject;
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = Math.round((img.height / img.width) * size);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponible.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png", 1),
    );
    if (!blob) throw new Error("PNG indisponible.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Badge MODE TEST / statut public.
 * @param {{ label: string; tone: "test" | "public" | "neutral" }} props
 */
export function PartageAccessBadge({ label, tone }) {
  const styles =
    tone === "test"
      ? {
          background: "rgba(234, 88, 12, 0.12)",
          color: "#9a3412",
          border: "1px solid rgba(251, 146, 60, 0.45)",
        }
      : tone === "public"
        ? {
            background: "rgba(22, 163, 74, 0.12)",
            color: "#166534",
            border: "1px solid rgba(74, 222, 128, 0.45)",
          }
        : {
            background: "rgba(139, 92, 246, 0.08)",
            color: "#6d28d9",
            border: "1px solid rgba(167, 139, 250, 0.2)",
          };
  return (
    <span
      style={{
        fontSize: "0.62rem",
        fontWeight: 800,
        letterSpacing: "0.06em",
        padding: "0.18rem 0.46rem",
        borderRadius: "999px",
        textTransform: "uppercase",
        ...styles,
      }}
    >
      {label}
    </span>
  );
}

/**
 * Enveloppe visuelle d’un bloc Partage (répétition / public).
 * @param {{
 *   tone: "test" | "public";
 *   title: string;
 *   badgeLabel: string;
 *   description: string;
 *   warning?: string | null;
 *   testId: string;
 *   children: import("react").ReactNode;
 * }} props
 */
export function PartageAccessBlockShell({
  tone,
  title,
  badgeLabel,
  description,
  warning = null,
  testId,
  children,
}) {
  const isTest = tone === "test";
  return (
    <section
      data-testid={testId}
      data-partage-tone={tone}
      style={{
        ...PARTAGE_CARD,
        padding: "0.85rem 0.8rem",
        border: isTest
          ? "1px solid rgba(251, 146, 60, 0.42)"
          : "1px solid rgba(74, 222, 128, 0.42)",
        background: isTest
          ? "linear-gradient(165deg, rgba(255,247,237,0.98) 0%, rgba(255,255,255,0.92) 100%)"
          : "linear-gradient(165deg, rgba(240,253,244,0.98) 0%, rgba(255,255,255,0.92) 100%)",
        display: "flex",
        flexDirection: "column",
        gap: "0.55rem",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.4rem",
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: "0.82rem",
            fontWeight: 800,
            color: "#0f172a",
            letterSpacing: "-0.02em",
            flex: "1 1 auto",
          }}
        >
          {title}
        </h3>
        <PartageAccessBadge label={badgeLabel} tone={tone} />
      </div>
      <p
        style={{
          margin: 0,
          fontSize: "0.72rem",
          color: "#475569",
          lineHeight: 1.4,
          fontWeight: 500,
        }}
      >
        {description}
      </p>
      {warning ? (
        <p
          role="note"
          data-testid={`${testId}-warning`}
          style={{
            margin: 0,
            fontSize: "0.7rem",
            fontWeight: 700,
            color: "#9a3412",
            lineHeight: 1.35,
            padding: "0.4rem 0.5rem",
            borderRadius: "10px",
            background: "rgba(255, 237, 213, 0.85)",
            border: "1px solid rgba(251, 146, 60, 0.35)",
          }}
        >
          {warning}
        </p>
      ) : null}
      {children}
    </section>
  );
}

/**
 * QR Ma salle / Vote direct — usage TEST ou PUBLIC.
 * @param {{
 *   slug: string;
 *   variant: "rail" | "mobile";
 *   rehearsalToken?: string | null;
 *   accessTone?: "test" | "public" | "neutral";
 *   showExports?: boolean;
 *   openLabel?: string;
 *   copyLabel?: string;
 *   statusHint?: string | null;
 *   embedded?: boolean;
 *   sceneBadge?: { label: string; bg: string; color: string; border: string } | null;
 *   stateLabel?: string;
 *   liveState?: string;
 *   testId?: string;
 * }} props
 */
export function RegieQrParticipantPanel({
  slug,
  variant,
  rehearsalToken = null,
  accessTone = "neutral",
  showExports = true,
  openLabel = "Ouvrir",
  copyLabel = "Copier le lien",
  statusHint = null,
  embedded = true,
  sceneBadge = null,
  stateLabel = "",
  liveState: _liveState = "",
  testId = "regie-qr-participant",
}) {
  const [mode, setMode] = useState(/** @type {"join" | "vote"} */ ("join"));
  const [exportOrientation, setExportOrientation] = useState(
    /** @type {"normal" | "mirror"} */ ("normal"),
  );
  const [exportBusy, setExportBusy] = useState(
    /** @type {null | "png" | "pdf" | "svg"} */ (null),
  );
  const [targetUrl, setTargetUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const exportQrHostRef = useRef(null);
  const rail = variant === "rail";

  const enc = encodeURIComponent(slug);
  const pathJoin = withRehearsalQuery(`/join/${enc}`, rehearsalToken);
  const pathVote = withRehearsalQuery(`/p/${enc}`, rehearsalToken);
  const pathActif = mode === "join" ? pathJoin : pathVote;
  const isTest = accessTone === "test";
  const isPublic = accessTone === "public";

  useEffect(() => {
    if (typeof window === "undefined" || !slug) return;
    setTargetUrl(`${window.location.origin}${pathActif}`);
  }, [slug, pathActif]);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copierLien() {
    const url = lienDiffusionAbsoluPartage(pathActif);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // ignore
    }
  }

  function ouvrirLien() {
    const url = lienDiffusionAbsoluPartage(pathActif);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  function getExportSourceSvgMarkup() {
    const host = exportQrHostRef.current;
    const svg = host?.querySelector("svg");
    return typeof svg?.outerHTML === "string" ? svg.outerHTML : "";
  }

  async function exportSvgFile() {
    const raw = getExportSourceSvgMarkup();
    if (!raw || !slug) return;
    const printable = buildPrintableQrSvg({
      qrSvgMarkup: raw,
      mirror: exportOrientation === "mirror",
    });
    downloadBlobFile(
      new Blob([printable], { type: "image/svg+xml;charset=utf-8" }),
      `avote-qr-${slug}-${exportOrientation}.svg`,
    );
  }

  async function exportPngFile() {
    const raw = getExportSourceSvgMarkup();
    if (!raw || !slug) return;
    const printable = buildPrintableQrSvg({
      qrSvgMarkup: raw,
      mirror: exportOrientation === "mirror",
    });
    const pngBlob = await svgToPngBlob(printable, 2600);
    downloadBlobFile(pngBlob, `avote-qr-${slug}-${exportOrientation}.png`);
  }

  async function exportPdfFile() {
    const raw = getExportSourceSvgMarkup();
    if (!raw || !slug) return;
    const printable = buildPrintableQrSvg({
      qrSvgMarkup: raw,
      mirror: exportOrientation === "mirror",
    });
    const pngBlob = await svgToPngBlob(printable, 2600);
    const pngUrl = URL.createObjectURL(pngBlob);
    try {
      const imgData = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement("canvas");
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext("2d");
          if (!ctx) return reject(new Error("Canvas indisponible."));
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0);
          resolve(c.toDataURL("image/png", 1));
        };
        img.onerror = reject;
        img.src = pngUrl;
      });
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const qrW = 170;
      const qrH = 212;
      const x = (pageW - qrW) / 2;
      const y = (pageH - qrH) / 2 - 8;
      pdf.setFillColor(255, 255, 255);
      pdf.rect(0, 0, pageW, pageH, "F");
      pdf.addImage(imgData, "PNG", x, y, qrW, qrH, undefined, "FAST");
      pdf.save(`avote-qr-${slug}-${exportOrientation}.pdf`);
    } finally {
      URL.revokeObjectURL(pngUrl);
    }
  }

  async function runExport(type) {
    try {
      setExportBusy(type);
      if (type === "svg") await exportSvgFile();
      if (type === "png") await exportPngFile();
      if (type === "pdf") await exportPdfFile();
    } catch {
      // ignore: keeps regie flow intact
    } finally {
      setExportBusy(null);
    }
  }

  const qrSize = rail ? 200 : 176;
  const hasDuplicateStateLabel =
    String(stateLabel || "").trim().toLowerCase() ===
    String(sceneBadge?.label || "").trim().toLowerCase();

  const toggleWrap = {
    display: "flex",
    gap: "3px",
    padding: "3px",
    borderRadius: "12px",
    background: isTest
      ? "rgba(154, 52, 18, 0.08)"
      : isPublic
        ? "rgba(22, 101, 52, 0.08)"
        : "rgba(15, 23, 42, 0.05)",
    marginBottom: "0.65rem",
  };

  /** @param {"join" | "vote"} m */
  function styleSeg(m) {
    const on = mode === m;
    return {
      flex: 1,
      padding: "0.42rem 0.5rem",
      fontSize: "0.74rem",
      fontWeight: 700,
      border: "none",
      borderRadius: "8px",
      cursor: "pointer",
      background: on ? "#fff" : "transparent",
      color: on ? "#0f172a" : "#64748b",
      boxShadow: on ? "0 1px 2px rgba(15,23,42,0.08)" : "none",
    };
  }

  const openBtnStyle = {
    padding: "0.46rem 0.85rem",
    fontSize: "0.74rem",
    fontWeight: 700,
    borderRadius: "12px",
    border: isTest
      ? "1px solid rgba(251, 146, 60, 0.45)"
      : isPublic
        ? "1px solid rgba(74, 222, 128, 0.45)"
        : "1px solid rgba(167, 139, 250, 0.28)",
    background: isTest
      ? "rgba(234, 88, 12, 0.1)"
      : isPublic
        ? "rgba(22, 163, 74, 0.1)"
        : "rgba(139, 92, 246, 0.08)",
    color: isTest ? "#9a3412" : isPublic ? "#166534" : "#5b21b6",
    cursor: "pointer",
    flex: rail ? undefined : 1,
    minWidth: "5rem",
  };

  const usageLabel =
    mode === "join"
      ? isTest
        ? "Ma salle (TEST)"
        : isPublic
          ? "Ma salle (PUBLIC)"
          : "Ma salle"
      : isTest
        ? "Vote direct (TEST)"
        : isPublic
          ? "Vote direct (PUBLIC)"
          : "Vote direct";

  return (
    <aside
      data-testid={testId}
      data-access-tone={accessTone}
      data-has-reh={Boolean(rehearsalToken) ? "1" : "0"}
      aria-label={
        isTest
          ? "Accès répétition privée"
          : isPublic
            ? "Accès participation publique"
            : "Accès audience rapide"
      }
      style={{ minWidth: 0 }}
    >
      {embedded ? null : (
        <>
          <h3
            style={{
              margin: "0 0 0.2rem 0",
              fontSize: "0.92rem",
              fontWeight: 800,
              color: "#0f172a",
              letterSpacing: "-0.02em",
            }}
          >
            Accès audience
          </h3>
          <p
            style={{
              margin: "0 0 0.75rem 0",
              fontSize: "0.72rem",
              color: "#64748b",
              fontWeight: 500,
            }}
          >
            QR et lien de participation
          </p>
        </>
      )}

      {accessTone === "neutral" ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "0.4rem",
            marginBottom: "0.65rem",
          }}
        >
          <PartageAccessBadge label="Participation" tone="neutral" />
          {!hasDuplicateStateLabel && stateLabel ? (
            <span
              style={{
                fontSize: "0.78rem",
                fontWeight: 600,
                color: "#475569",
                lineHeight: 1.3,
              }}
            >
              {stateLabel}
            </span>
          ) : null}
        </div>
      ) : null}

      {statusHint ? (
        <p
          data-testid={`${testId}-status`}
          style={{
            margin: "0 0 0.55rem 0",
            fontSize: "0.7rem",
            fontWeight: 700,
            color: isPublic ? "#166534" : "#9a3412",
            lineHeight: 1.35,
          }}
        >
          {statusHint}
        </p>
      ) : null}

      <div style={toggleWrap} role="group" aria-label={`Type de lien — ${usageLabel}`}>
        <button
          type="button"
          aria-pressed={mode === "join"}
          onClick={() => setMode("join")}
          style={styleSeg("join")}
        >
          Ma salle
        </button>
        <button
          type="button"
          aria-pressed={mode === "vote"}
          onClick={() => setMode("vote")}
          style={styleSeg("vote")}
        >
          Vote direct
        </button>
      </div>
      <p
        style={{
          margin: "0 0 0.55rem 0",
          fontSize: "0.65rem",
          fontWeight: 700,
          color: isTest ? "#9a3412" : isPublic ? "#166534" : "#64748b",
          letterSpacing: "0.02em",
        }}
      >
        Usage : {usageLabel}
      </p>

      <div
        style={{
          display: "flex",
          justifyContent: "center",
          padding: rail ? "0.85rem 0.65rem" : "0.75rem 0.55rem",
          background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
          borderRadius: "16px",
          border: isTest
            ? "1px solid rgba(251, 146, 60, 0.35)"
            : isPublic
              ? "1px solid rgba(74, 222, 128, 0.35)"
              : PARTAGE_PREMIUM_BORDER,
          marginBottom: "0.55rem",
          boxShadow:
            "inset 0 1px 0 rgba(255,255,255,0.8), 0 12px 24px rgba(15, 23, 42, 0.04)",
        }}
      >
        {targetUrl ? (
          <QRCodeSVG
            value={targetUrl}
            size={qrSize}
            level="M"
            marginSize={2}
            bgColor="#ffffff"
            fgColor="#0f172a"
          />
        ) : (
          <p style={{ margin: 0, fontSize: "0.8rem", color: "#94a3b8" }}>
            Chargement…
          </p>
        )}
      </div>

      {showExports ? (
        <div
          ref={exportQrHostRef}
          style={{
            position: "absolute",
            width: 0,
            height: 0,
            overflow: "hidden",
            opacity: 0,
            pointerEvents: "none",
          }}
          aria-hidden
        >
          <QRCodeSVG
            value={lienDiffusionAbsoluPartage(pathJoin) || pathJoin}
            size={QR_EXPORT_SOURCE_SIZE}
            level="H"
            marginSize={4}
            bgColor="#ffffff"
            fgColor="#000000"
          />
        </div>
      ) : null}

      {targetUrl ? (
        <p
          title={targetUrl}
          data-testid={`${testId}-path`}
          style={{
            margin: "0 0 0.55rem 0",
            textAlign: "center",
            fontFamily: "ui-monospace, monospace",
            fontSize: "0.68rem",
            fontWeight: 600,
            color: "#64748b",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {pathActif}
        </p>
      ) : null}

      {showExports ? (
        <div
          data-testid={`${testId}-exports`}
          style={{
            margin: "0.15rem 0 0.7rem",
            border: PARTAGE_PREMIUM_BORDER,
            borderRadius: "14px",
            background: "rgba(255,255,255,0.72)",
            padding: "0.65rem",
          }}
        >
          <p
            style={{
              margin: "0 0 0.45rem",
              fontSize: "0.76rem",
              fontWeight: 800,
              color: "#0f172a",
            }}
          >
            Export QR officiel
          </p>
          <div style={{ display: "grid", gap: "0.28rem", marginBottom: "0.5rem" }}>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
                fontSize: "0.75rem",
                color: "#334155",
                fontWeight: 600,
              }}
            >
              <input
                type="radio"
                name={`qr-export-orientation-${variant}-${accessTone}`}
                checked={exportOrientation === "normal"}
                onChange={() => setExportOrientation("normal")}
              />
              QR normal
            </label>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
                fontSize: "0.75rem",
                color: "#334155",
                fontWeight: 600,
              }}
            >
              <input
                type="radio"
                name={`qr-export-orientation-${variant}-${accessTone}`}
                checked={exportOrientation === "mirror"}
                onChange={() => setExportOrientation("mirror")}
              />
              QR miroir textile (Transfert)
            </label>
            {exportOrientation === "mirror" ? (
              <p
                style={{
                  margin: "0.1rem 0 0",
                  fontSize: "0.68rem",
                  color: "#64748b",
                  fontWeight: 600,
                }}
              >
                Copie prête impression textile
              </p>
            ) : null}
          </div>
          <p
            style={{
              margin: "0 0 0.42rem",
              fontSize: "0.74rem",
              fontWeight: 800,
              color: "#334155",
              letterSpacing: "-0.01em",
            }}
          >
            Télécharger le QR code
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "0.4rem",
            }}
          >
            <button
              type="button"
              onClick={() => void runExport("png")}
              disabled={exportBusy !== null}
              style={qrExportBtnStyle}
            >
              {exportBusy === "png" ? (
                "..."
              ) : (
                <span style={qrExportBtnLabelWrap}>
                  <span style={qrExportBtnFormat}>PNG</span>
                  <span style={qrExportBtnHint}>HD</span>
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void runExport("pdf")}
              disabled={exportBusy !== null}
              style={qrExportBtnStyle}
            >
              {exportBusy === "pdf" ? (
                "..."
              ) : (
                <span style={qrExportBtnLabelWrap}>
                  <span style={qrExportBtnFormat}>PDF</span>
                  <span style={qrExportBtnHint}>A4</span>
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void runExport("svg")}
              disabled={exportBusy !== null}
              style={qrExportBtnStyle}
            >
              {exportBusy === "svg" ? (
                "..."
              ) : (
                <span style={qrExportBtnLabelWrap}>
                  <span style={qrExportBtnFormat}>SVG</span>
                  <span style={qrExportBtnHint}>Vectoriel</span>
                </span>
              )}
            </button>
          </div>
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0.45rem",
        }}
      >
        <button type="button" onClick={ouvrirLien} style={openBtnStyle}>
          {openLabel}
        </button>
        <button
          type="button"
          onClick={() => void copierLien()}
          style={{
            ...openBtnStyle,
            background: "rgba(255,255,255,0.75)",
            color: "#475569",
            border: PARTAGE_PREMIUM_BORDER,
            fontWeight: 600,
          }}
        >
          {copyLabel}
        </button>
        {copied ? (
          <span
            style={{
              fontSize: "0.72rem",
              fontWeight: 600,
              color: "#15803d",
              alignSelf: "center",
            }}
          >
            Copié
          </span>
        ) : null}
      </div>
    </aside>
  );
}

/**
 * Liens participant / screen / overlay — tone TEST ou PUBLIC.
 * @param {{
 *   slug: string;
 *   showScreenOverlay?: boolean;
 *   onlyScreenOverlay?: boolean;
 *   rehearsalToken?: string | null;
 *   accessTone?: "test" | "public" | "neutral";
 *   testId?: string;
 * }} props
 */
export function RegieLiensDiffusionCompact({
  slug,
  showScreenOverlay = true,
  onlyScreenOverlay = false,
  rehearsalToken = null,
  accessTone = "neutral",
  testId = "regie-liens-diffusion",
}) {
  const [clientPret, setClientPret] = useState(false);
  const [copied, setCopied] = useState(
    /** @type {null | "join" | "vote" | "screen" | "overlay"} */ (null),
  );

  useEffect(() => {
    if (typeof window !== "undefined") setClientPret(true);
  }, []);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(null), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  const enc = encodeURIComponent(slug);
  const pathJoin = withRehearsalQuery(`/join/${enc}`, rehearsalToken);
  const pathVote = withRehearsalQuery(`/p/${enc}`, rehearsalToken);
  const pathScreen = withRehearsalQuery(`/screen/${enc}`, rehearsalToken);
  const pathOverlay = withRehearsalQuery(`/overlay/${enc}`, rehearsalToken);
  const isTest = accessTone === "test";
  const isPublic = accessTone === "public";

  const linkAct = {
    fontSize: "0.68rem",
    fontWeight: 700,
    color: isTest ? "#9a3412" : isPublic ? "#166534" : "#0f766e",
    background: isTest
      ? "rgba(234, 88, 12, 0.1)"
      : isPublic
        ? "rgba(22, 163, 74, 0.1)"
        : "rgba(13, 148, 136, 0.08)",
    border: isTest
      ? "1px solid rgba(251, 146, 60, 0.35)"
      : isPublic
        ? "1px solid rgba(74, 222, 128, 0.35)"
        : "1px solid rgba(13, 148, 136, 0.22)",
    padding: "0.28rem 0.55rem",
    borderRadius: "999px",
    cursor: "pointer",
  };

  async function copier(path, key) {
    const url = lienDiffusionAbsoluPartage(path);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(key);
    } catch {
      // ignore
    }
  }

  function ouvrir(path) {
    const url = lienDiffusionAbsoluPartage(path);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  /** @param {{ titre: string; path: string; k: string; hint: string; openLabel?: string; copyLabel?: string }} p */
  function cell(p) {
    const abs = clientPret ? lienDiffusionAbsoluPartage(p.path) : "";
    const openLabel = p.openLabel ?? "Ouvrir";
    const copyLabel = p.copyLabel ?? "Copier";
    return (
      <div
        style={{
          padding: "0.62rem 0.68rem",
          borderRadius: "14px",
          border: PARTAGE_PREMIUM_BORDER,
          background: "rgba(255,255,255,0.78)",
          minWidth: 0,
        }}
      >
        <p
          style={{
            margin: "0 0 0.25rem 0",
            fontSize: "0.7rem",
            fontWeight: 700,
            color: "#0f172a",
            lineHeight: 1.25,
          }}
        >
          {p.titre}
        </p>
        <p
          title={abs || undefined}
          style={{
            margin: "0 0 0.4rem 0",
            fontSize: "0.62rem",
            color: "#94a3b8",
            fontFamily: "ui-monospace, monospace",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {p.hint}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", alignItems: "center" }}>
          <button type="button" onClick={() => ouvrir(p.path)} style={linkAct}>
            {openLabel}
          </button>
          <button type="button" onClick={() => void copier(p.path, p.k)} style={linkAct}>
            {copyLabel}
          </button>
          {copied === p.k ? (
            <span style={{ fontSize: "0.62rem", fontWeight: 600, color: "#15803d" }}>OK</span>
          ) : null}
        </div>
      </div>
    );
  }

  const showParticipant = !onlyScreenOverlay;
  const showAdvanced = onlyScreenOverlay || showScreenOverlay;
  const suffix = isTest ? " TEST" : isPublic ? " public" : "";

  return (
    <div
      data-testid={testId}
      data-access-tone={accessTone}
      data-has-reh={Boolean(rehearsalToken) ? "1" : "0"}
      aria-label="Liens utiles"
      style={{
        display: "grid",
        gridTemplateColumns: "1fr",
        gap: "0.45rem",
      }}
      className="liens-partage-grid"
    >
      {showParticipant
        ? cell({
            titre: isTest ? "Lien participant (TEST)" : "Lien participant",
            path: pathJoin,
            k: "join",
            hint: pathJoin,
            openLabel: isTest ? "Ouvrir le test" : isPublic ? "Ouvrir la salle" : "Ouvrir",
            copyLabel: isTest ? "Copier TEST" : isPublic ? "Copier public" : "Copier",
          })
        : null}
      {showAdvanced
        ? cell({
            titre: `Screen (salle)${suffix}`,
            path: pathScreen,
            k: "screen",
            hint: pathScreen,
            openLabel: isTest ? "Ouvrir TEST" : "Ouvrir",
            copyLabel: isTest ? "Copier TEST" : "Copier",
          })
        : null}
      {showAdvanced
        ? cell({
            titre: `Overlay OBS${suffix}`,
            path: pathOverlay,
            k: "overlay",
            hint: pathOverlay,
            openLabel: isTest ? "Ouvrir TEST" : "Ouvrir",
            copyLabel: isTest ? "Copier TEST" : "Copier",
          })
        : null}
      {showParticipant
        ? cell({
            titre: isTest ? "Vote /p (TEST)" : "Vote /p (deep-link)",
            path: pathVote,
            k: "vote",
            hint: pathVote,
            openLabel: isTest ? "Ouvrir le test" : isPublic ? "Ouvrir" : "Ouvrir",
            copyLabel: isTest ? "Copier TEST" : isPublic ? "Copier public" : "Copier",
          })
        : null}
      <style>{`
        @media (min-width: 260px) {
          .liens-partage-grid {
            grid-template-columns: 1fr 1fr;
            gap: 0.5rem;
          }
        }
      `}</style>
    </div>
  );
}
