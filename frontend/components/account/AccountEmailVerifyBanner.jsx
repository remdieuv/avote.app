"use client";

import Link from "next/link";
import { useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * Rappel discret tant que l’e-mail n’est pas vérifié (espace personnel).
 * @param {{ emailVerified?: boolean | null }} props
 */
export function AccountEmailVerifyBanner({ emailVerified }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(/** @type {string | null} */ (null));
  const [err, setErr] = useState("");

  if (emailVerified === true) return null;

  async function resend() {
    setBusy(true);
    setErr("");
    setFeedback(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/auth/email/request-verification`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || "Envoi impossible.");
      }
      const msg =
        typeof body?.message === "string" && body.message.trim()
          ? body.message.trim()
          : "E-mail de vérification envoyé.";
      setFeedback(
        body?.mailOk === false && body?.mailWarning
          ? String(body.mailWarning)
          : msg,
      );
    } catch (e) {
      setErr(e?.message || "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      data-testid="account-email-verify-banner"
      style={{
        marginBottom: "1rem",
        padding: "0.75rem 0.9rem",
        borderRadius: "12px",
        border: "1px solid #fed7aa",
        background: "#fff7ed",
        fontSize: "0.88rem",
        color: "#9a3412",
        lineHeight: 1.45,
      }}
      role="status"
    >
      <p style={{ margin: 0 }}>
        <strong>Adresse e-mail non vérifiée.</strong> Consultez votre boîte de
        réception ou{" "}
        <button
          type="button"
          disabled={busy}
          onClick={() => void resend()}
          style={{
            border: "none",
            background: "none",
            padding: 0,
            color: "#c2410c",
            fontWeight: 700,
            cursor: busy ? "wait" : "pointer",
            textDecoration: "underline",
          }}
        >
          {busy ? "envoi…" : "renvoyer l’e-mail de vérification"}
        </button>
        . Détails dans{" "}
        <Link
          href="/admin/account/security"
          style={{ color: "#c2410c", fontWeight: 700 }}
        >
          Connexion et sécurité
        </Link>
        .
      </p>
      {feedback ? (
        <p style={{ margin: "0.45rem 0 0", color: "#166534", fontWeight: 600 }}>
          {feedback}
        </p>
      ) : null}
      {err ? (
        <p style={{ margin: "0.45rem 0 0", color: "#b91c1c", fontWeight: 600 }}>
          {err}
        </p>
      ) : null}
    </div>
  );
}