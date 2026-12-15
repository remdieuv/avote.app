"use client";

import { useEffect, useId, useState } from "react";
import { AVOTE_ACCENT, AVOTE_GRADIENT } from "@/lib/organizerProfileUi";

/**
 * Lot 3 bis — modale AVOTE pour enregistrer un événement comme modèle.
 *
 * @param {{
 *   open: boolean;
 *   busy?: boolean;
 *   error?: string;
 *   defaultName?: string;
 *   eventTitle?: string;
 *   onCancel: () => void;
 *   onConfirm: (name: string) => void | Promise<void>;
 * }} props
 */
export function SaveEventAsTemplateModal({
  open,
  busy = false,
  error = "",
  defaultName = "",
  eventTitle = "",
  onCancel,
  onConfirm,
}) {
  const titleId = useId();
  const inputId = useId();
  const [name, setName] = useState("");

  useEffect(() => {
    if (!open) return;
    const prefill =
      String(defaultName || "").trim() ||
      (eventTitle
        ? `Modèle — ${String(eventTitle).trim().slice(0, 80)}`
        : "");
    setName(prefill);
  }, [open, defaultName, eventTitle]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="save-event-as-template-modal"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        background: "rgba(15, 23, 42, 0.45)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        style={{
          width: "min(440px, 100%)",
          borderRadius: "14px",
          background: "#fff",
          border: "1px solid #e2e8f0",
          boxShadow: "0 18px 50px rgba(15, 23, 42, 0.22)",
          padding: "1.15rem 1.2rem 1.05rem",
          boxSizing: "border-box",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          id={titleId}
          style={{
            margin: "0 0 0.55rem",
            fontSize: "1.08rem",
            fontWeight: 800,
            color: "#0f172a",
            letterSpacing: "-0.02em",
          }}
        >
          Enregistrer comme modèle
        </h3>
        <p
          style={{
            margin: "0 0 0.85rem",
            color: "#64748b",
            fontSize: "0.86rem",
            lineHeight: 1.45,
          }}
        >
          La configuration salle et mini-site de cet événement sera enregistrée.
          Les votes, dates et contenus ne sont pas copiés.
        </p>
        <label
          htmlFor={inputId}
          style={{
            display: "block",
            fontSize: "0.78rem",
            fontWeight: 700,
            color: "#334155",
            marginBottom: "0.28rem",
          }}
        >
          Nom du modèle
        </label>
        <input
          id={inputId}
          type="text"
          value={name}
          disabled={busy}
          maxLength={120}
          autoFocus
          placeholder="Ex. Concert standard"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !busy && name.trim()) {
              e.preventDefault();
              void onConfirm(name.trim());
            }
            if (e.key === "Escape" && !busy) onCancel();
          }}
          data-testid="save-template-name-input"
          style={{
            width: "100%",
            minHeight: "42px",
            padding: "0.5rem 0.7rem",
            fontSize: "0.9rem",
            borderRadius: "10px",
            border: "1px solid #cbd5e1",
            boxSizing: "border-box",
            marginBottom: "0.75rem",
            outline: "none",
          }}
        />
        {error ? (
          <p
            role="alert"
            style={{
              margin: "0 0 0.75rem",
              color: "#b91c1c",
              fontSize: "0.82rem",
              fontWeight: 700,
            }}
          >
            {error}
          </p>
        ) : null}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            flexWrap: "wrap",
            gap: "0.5rem",
          }}
        >
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            data-testid="save-template-cancel"
            style={{
              padding: "0.55rem 0.9rem",
              fontSize: "0.88rem",
              fontWeight: 650,
              borderRadius: "10px",
              border: "1px solid #cbd5e1",
              background: "#fff",
              color: "#334155",
              cursor: busy ? "not-allowed" : "pointer",
            }}
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={busy || !name.trim()}
            onClick={() => void onConfirm(name.trim())}
            data-testid="save-template-confirm"
            style={{
              padding: "0.55rem 0.9rem",
              fontSize: "0.88rem",
              fontWeight: 750,
              borderRadius: "10px",
              border: `1px solid ${AVOTE_ACCENT}`,
              background: AVOTE_GRADIENT,
              color: "#fff",
              cursor: busy || !name.trim() ? "not-allowed" : "pointer",
              opacity: busy || !name.trim() ? 0.65 : 1,
            }}
          >
            {busy ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}
