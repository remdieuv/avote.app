"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import {
  EXCHANGES_BODY_MAX,
  exchangesUnicodeLength,
} from "@/lib/exchangesUnicode";

/**
 * Formulaire mutualisé commentaire / réponse / édition.
 * @param {{
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   mode?: 'compose' | 'reply' | 'edit';
 *   initialValue?: string;
 *   accent?: string;
 *   busy?: boolean;
 *   disabled?: boolean;
 *   submitLabel?: string;
 *   onSubmit: (payload: { body: string; honeypot: string }) => void | Promise<void>;
 *   onCancel?: () => void;
 *   onChangeText?: (text: string) => void;
 *   footer?: import('react').ReactNode;
 *   error?: string | null;
 *   statusMessage?: string | null;
 * }} props
 */
export function ExchangesComposeForm({
  context,
  mode = "compose",
  initialValue = "",
  accent = "#0f766e",
  busy = false,
  disabled = false,
  submitLabel,
  onSubmit,
  onCancel,
  onChangeText,
  footer = null,
  error = null,
  statusMessage = null,
}) {
  const fieldId = useId();
  const [text, setText] = useState(initialValue);
  const [honeypot, setHoneypot] = useState("");

  useEffect(() => {
    setText(initialValue);
  }, [initialValue]);

  const count = exchangesUnicodeLength(text);
  const overLimit = count > EXCHANGES_BODY_MAX;
  const empty = !text.trim();
  const canSubmit = !busy && !disabled && !overLimit && !empty;

  const placeholder =
    mode === "reply"
      ? "Écrire une réponse…"
      : mode === "edit"
        ? "Modifier votre commentaire…"
        : context === "ARTICLE"
          ? "Réagissez à cet article…"
          : context === "PHOTO"
            ? "Partagez votre commentaire sur ce Moment…"
            : "Partagez votre idée, votre avis ou votre question…";

  const label =
    submitLabel ||
    (mode === "edit" ? "Enregistrer" : mode === "reply" ? "Répondre" : "Publier");

  return (
    <form
      data-testid="exchanges-compose-form"
      data-mode={mode}
      onSubmit={(e) => {
        e.preventDefault();
        if (!canSubmit) return;
        void onSubmit({ body: text, honeypot });
      }}
      style={{
        margin: mode === "compose" ? "1rem 0 0" : "0.65rem 0 0",
        display: "grid",
        gap: "0.55rem",
      }}
    >
      <label htmlFor={fieldId} className="sr-only" style={srOnly}>
        {mode === "reply"
          ? "Votre réponse"
          : mode === "edit"
            ? "Modifier le commentaire"
            : "Votre commentaire"}
      </label>
      <textarea
        id={fieldId}
        data-testid="exchanges-compose-textarea"
        value={text}
        disabled={busy || disabled}
        onChange={(ev) => {
          const next = ev.target.value;
          setText(next);
          onChangeText?.(next);
        }}
        placeholder={placeholder}
        rows={mode === "reply" || mode === "edit" ? 3 : 4}
        aria-invalid={overLimit || undefined}
        style={{
          width: "100%",
          boxSizing: "border-box",
          resize: "vertical",
          minHeight: mode === "compose" ? "6.5rem" : "5rem",
          padding: "0.75rem 0.85rem",
          borderRadius: 12,
          border: overLimit
            ? "1px solid #fca5a5"
            : "1px solid rgba(15,23,42,0.12)",
          background: "#fff",
          color: "#0f172a",
          fontSize: "0.95rem",
          lineHeight: 1.5,
          fontFamily: "inherit",
        }}
      />
      {/* Honeypot anti-robot — masqué des utilisateurs */}
      <input
        type="text"
        name="website"
        data-testid="exchanges-honeypot"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={honeypot}
        onChange={(ev) => setHoneypot(ev.target.value)}
        style={{
          position: "absolute",
          left: "-10000px",
          width: 1,
          height: 1,
          overflow: "hidden",
        }}
      />
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.55rem",
        }}
      >
        <span
          data-testid="exchanges-char-count"
          style={{
            fontSize: "0.8rem",
            fontWeight: 650,
            color: overLimit ? "#b91c1c" : "#94a3b8",
          }}
        >
          {count} / {EXCHANGES_BODY_MAX}
        </span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
          {typeof onCancel === "function" ? (
            <button
              type="button"
              data-testid="exchanges-compose-cancel"
              onClick={() => onCancel()}
              disabled={busy}
              style={secondaryBtn}
            >
              Annuler
            </button>
          ) : null}
          <button
            type="submit"
            data-testid="exchanges-compose-submit"
            disabled={!canSubmit}
            style={{
              ...primaryBtn(accent),
              opacity: canSubmit ? 1 : 0.55,
              cursor: canSubmit ? "pointer" : "not-allowed",
            }}
          >
            {busy ? "Envoi…" : label}
          </button>
        </div>
      </div>
      {error ? (
        <p
          role="alert"
          data-testid="exchanges-compose-error"
          style={{ margin: 0, color: "#b91c1c", fontSize: "0.88rem", fontWeight: 650 }}
        >
          {error}
        </p>
      ) : null}
      {statusMessage ? (
        <p
          role="status"
          data-testid="exchanges-compose-status"
          style={{ margin: 0, color: "#166534", fontSize: "0.88rem", fontWeight: 650 }}
        >
          {statusMessage}
        </p>
      ) : null}
      {mode !== "edit" ? (
        <p
          data-testid="exchanges-compose-privacy"
          style={{
            margin: 0,
            fontSize: "0.75rem",
            lineHeight: 1.4,
            color: "#64748b",
          }}
        >
          Votre commentaire est associé à votre compte et à votre nom
          d’affichage public. L’organisateur de cet événement et AVOTE peuvent
          le modérer.{" "}
          <Link
            href="/politique-de-confidentialite"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: accent, fontWeight: 700 }}
          >
            Politique de confidentialité
          </Link>
        </p>
      ) : null}
      {footer}
    </form>
  );
}

const srOnly = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0,0,0,0)",
  whiteSpace: "nowrap",
  border: 0,
};

const secondaryBtn = {
  border: "1px solid rgba(15,23,42,0.12)",
  background: "#fff",
  borderRadius: 999,
  padding: "0.5rem 0.95rem",
  fontSize: "0.86rem",
  fontWeight: 720,
  color: "#334155",
  cursor: "pointer",
};

/** @param {string} accent */
function primaryBtn(accent) {
  return {
    border: "none",
    background: accent,
    borderRadius: 999,
    padding: "0.5rem 1.05rem",
    fontSize: "0.86rem",
    fontWeight: 760,
    color: "#fff",
    cursor: "pointer",
  };
}
