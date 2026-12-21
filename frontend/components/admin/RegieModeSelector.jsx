"use client";

import { LiveMicroIcon } from "@/components/admin/LiveMicroIcon";
import { normalizeConsultationModeUi } from "@/lib/consultationMode";

const AVOTE_PURPLE = "#7c3aed";

/**
 * Sélecteur principal Live animé | Libre-service.
 * Bloc indépendant, au-dessus du bandeau régie.
 * @param {{
 *   consultationMode?: string | null;
 *   disabled?: boolean;
 *   onSelect?: (mode: "live" | "self_service") => void;
 * }} props
 */
export function RegieModeSelector({
  consultationMode,
  disabled = false,
  onSelect,
}) {
  const mode = normalizeConsultationModeUi(consultationMode);
  const isSs = mode === "self_service";

  return (
    <div
      data-testid="regie-mode-selector-wrap"
      style={{
        display: "flex",
        justifyContent: "center",
        width: "100%",
        minWidth: 0,
      }}
    >
      <div
        role="group"
        aria-label="Mode de l’événement"
        data-testid="regie-mode-selector"
        style={{
          display: "grid",
          gap: "0.42rem",
          width: "100%",
          maxWidth: "32rem",
          minWidth: 0,
          padding: "0.62rem 0.78rem 0.58rem",
          borderRadius: "16px",
          border: "1px solid rgba(148, 163, 184, 0.28)",
          background: "#ffffff",
          boxShadow: "0 10px 28px rgba(15, 23, 42, 0.06)",
          boxSizing: "border-box",
        }}
      >
        <p
          style={{
            margin: 0,
            textAlign: "center",
            fontSize: "0.92rem",
            fontWeight: 800,
            letterSpacing: "-0.02em",
            color: "#0f172a",
            lineHeight: 1.25,
          }}
        >
          Mode de l’événement
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
            gap: "0.45rem",
            minWidth: 0,
          }}
        >
          <ModeButton
            active={!isSs}
            disabled={disabled || !isSs}
            label="Live animé"
            icon={<LiveMicroIcon size={15} />}
            onClick={() => onSelect?.("live")}
          />
          <ModeButton
            active={isSs}
            disabled={disabled || isSs}
            label="Libre-service"
            icon={<GridIcon size={15} />}
            onClick={() => onSelect?.("self_service")}
          />
        </div>
        <p
          data-testid="regie-mode-explanation"
          style={{
            margin: 0,
            minHeight: "2.7em",
            textAlign: "center",
            fontSize: "0.76rem",
            fontWeight: 600,
            color: "#475569",
            lineHeight: 1.35,
            overflowWrap: "anywhere",
          }}
        >
          {isSs
            ? "Les participants choisissent et votent librement, sans régisseur connecté."
            : "Le régisseur pilote les questions et les votes en direct."}
        </p>
      </div>
    </div>
  );
}

function ModeButton({ active, disabled, label, icon, onClick }) {
  return (
    <button
      type="button"
      disabled={disabled && !active}
      aria-pressed={active}
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.32rem",
        width: "100%",
        minWidth: 0,
        minHeight: "2.35rem",
        padding: "0.38rem 0.48rem",
        borderRadius: "999px",
        border: active
          ? `1px solid ${AVOTE_PURPLE}`
          : "1px solid rgba(148, 163, 184, 0.42)",
        background: active ? AVOTE_PURPLE : "#f8fafc",
        color: active ? "#ffffff" : "#1e293b",
        fontWeight: 800,
        fontSize: "0.8rem",
        lineHeight: 1.2,
        cursor: active ? "default" : disabled ? "not-allowed" : "pointer",
        opacity: disabled && !active ? 0.55 : 1,
        boxShadow: "none",
        boxSizing: "border-box",
      }}
    >
      <span
        aria-hidden
        style={{
          display: "inline-flex",
          flexShrink: 0,
          color: "inherit",
        }}
      >
        {icon}
      </span>
      <span
        style={{
          minWidth: 0,
          overflowWrap: "anywhere",
          textAlign: "center",
        }}
      >
        {label}
      </span>
      <span
        aria-hidden
        data-testid={active ? "regie-mode-check" : undefined}
        style={{
          flexShrink: 0,
          width: "1rem",
          height: "1rem",
          borderRadius: "999px",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          visibility: active ? "visible" : "hidden",
          background: active ? "rgba(255, 255, 255, 0.22)" : "transparent",
          color: "#ffffff",
          fontSize: "0.62rem",
          fontWeight: 900,
          lineHeight: 1,
        }}
      >
        ✓
      </span>
    </button>
  );
}

function GridIcon({ size = 15 }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      style={{ display: "block", flexShrink: 0 }}
    >
      <rect
        x="2.1"
        y="2.1"
        width="4.6"
        height="4.6"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect
        x="9.3"
        y="2.1"
        width="4.6"
        height="4.6"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect
        x="2.1"
        y="9.3"
        width="4.6"
        height="4.6"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect
        x="9.3"
        y="9.3"
        width="4.6"
        height="4.6"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}
