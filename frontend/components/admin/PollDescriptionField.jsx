"use client";

import {
  POLL_DESCRIPTION_HELP,
  POLL_DESCRIPTION_LABEL,
  POLL_DESCRIPTION_MAX_LENGTH,
} from "@/lib/pollDescription";

/**
 * Champ d’édition description — prêt pour mutualisation GQ.2.
 *
 * @param {{
 *   id?: string;
 *   value: string;
 *   onChange: (next: string) => void;
 *   disabled?: boolean;
 *   error?: string | null;
 *   blockedReason?: string | null;
 *   labelStyle?: React.CSSProperties;
 *   textareaStyle?: React.CSSProperties;
 *   helpStyle?: React.CSSProperties;
 *   helpTip?: import("react").ReactNode;
 * }} props
 */
export function PollDescriptionField({
  id = "poll-description",
  value,
  onChange,
  disabled = false,
  error = null,
  blockedReason = null,
  labelStyle,
  textareaStyle,
  helpStyle,
  helpTip = null,
}) {
  const length = typeof value === "string" ? value.length : 0;
  const over = length > POLL_DESCRIPTION_MAX_LENGTH;

  return (
    <div data-testid="poll-description-field" style={{ marginTop: "0.62rem" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.35rem",
        }}
      >
        <label
          htmlFor={id}
          style={{
            display: "block",
            fontSize: "0.78rem",
            fontWeight: 700,
            color: "#475569",
            ...labelStyle,
          }}
        >
          {POLL_DESCRIPTION_LABEL}
        </label>
        {helpTip}
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        rows={3}
        maxLength={POLL_DESCRIPTION_MAX_LENGTH + 50}
        aria-invalid={error || over ? "true" : undefined}
        aria-describedby={`${id}-help ${id}-count`}
        placeholder="Ex. Précisez le contexte, une consigne ou une information utile…"
        style={{
          width: "100%",
          boxSizing: "border-box",
          marginTop: "0.32rem",
          padding: "0.52rem 0.62rem",
          borderRadius: "8px",
          border: `1px solid ${error || over ? "#f87171" : "#cbd5e1"}`,
          fontSize: "0.88rem",
          fontFamily: "inherit",
          resize: "vertical",
          minHeight: "4rem",
          background: disabled ? "#f8fafc" : "#fff",
          color: disabled ? "#64748b" : "inherit",
          ...textareaStyle,
        }}
      />
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: "0.35rem 0.75rem",
          marginTop: "0.28rem",
        }}
      >
        <p
          id={`${id}-help`}
          style={{
            margin: 0,
            fontSize: "0.78rem",
            color: "#64748b",
            fontWeight: 500,
            lineHeight: 1.4,
            flex: "1 1 12rem",
            ...helpStyle,
          }}
        >
          {blockedReason || POLL_DESCRIPTION_HELP}
        </p>
        <p
          id={`${id}-count`}
          style={{
            margin: 0,
            fontSize: "0.75rem",
            fontWeight: 600,
            color: over ? "#b91c1c" : "#94a3b8",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {length}/{POLL_DESCRIPTION_MAX_LENGTH}
        </p>
      </div>
      {error ? (
        <p
          role="alert"
          style={{
            margin: "0.3rem 0 0",
            fontSize: "0.78rem",
            color: "#b91c1c",
            fontWeight: 600,
          }}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
