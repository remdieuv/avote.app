"use client";

import { useState } from "react";
import {
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { ADMIN_CONTENT_MAX_FORM_NARROW } from "@/lib/adminLayout";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

const LABEL_STYLE = {
  display: "grid",
  gap: "0.3rem",
  color: "#334155",
  fontSize: "0.84rem",
  fontWeight: 740,
};

const INPUT_STYLE = {
  width: "100%",
  boxSizing: "border-box",
  minHeight: "42px",
  padding: "0.58rem 0.68rem",
  borderRadius: "10px",
  border: "1px solid #cbd5e1",
  background: "#ffffff",
  color: "#0f172a",
  fontSize: "0.88rem",
  outline: "none",
};

/** Changement de mot de passe (logique existante inchangée). */
export function AccountSecurityPanel() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  async function submitPasswordChange(e) {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordError("Tous les champs sont requis.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError(
        "Le nouveau mot de passe doit contenir au moins 8 caractères.",
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("La confirmation du mot de passe ne correspond pas.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError(
        "Le nouveau mot de passe doit être différent de l’actuel.",
      );
      return;
    }

    setPasswordBusy(true);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/auth/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof body?.error === "string" && body.error.trim()
            ? body.error
            : "Impossible de modifier le mot de passe.",
        );
      }
      setPasswordSuccess(
        typeof body?.message === "string" && body.message.trim()
          ? body.message
          : "Mot de passe mis à jour.",
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (err) {
      setPasswordError(
        err?.message || "Impossible de modifier le mot de passe.",
      );
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <article style={ACCOUNT_CARD}>
      <h2 style={ACCOUNT_CARD_TITLE}>Sécurité</h2>
      <form
        onSubmit={submitPasswordChange}
        style={{
          display: "grid",
          gap: "0.75rem",
          maxWidth: `${ADMIN_CONTENT_MAX_FORM_NARROW}px`,
        }}
      >
        <label style={LABEL_STYLE}>
          Mot de passe actuel
          <input
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            style={INPUT_STYLE}
            required
          />
        </label>
        <label style={LABEL_STYLE}>
          Nouveau mot de passe
          <input
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={8}
            style={INPUT_STYLE}
            required
          />
        </label>
        <label style={LABEL_STYLE}>
          Confirmer le nouveau mot de passe
          <input
            type="password"
            autoComplete="new-password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            minLength={8}
            style={INPUT_STYLE}
            required
          />
        </label>
        {passwordError ? (
          <p style={{ margin: 0, color: "#b91c1c", fontSize: "0.82rem", fontWeight: 700 }}>
            {passwordError}
          </p>
        ) : null}
        {passwordSuccess ? (
          <p style={{ margin: 0, color: "#166534", fontSize: "0.82rem", fontWeight: 700 }}>
            {passwordSuccess}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={passwordBusy}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "fit-content",
            minHeight: "40px",
            padding: "0.58rem 0.9rem",
            borderRadius: "10px",
            border: "1px solid #c4b5fd",
            background: passwordBusy ? "#e2e8f0" : "#f5f3ff",
            color: passwordBusy ? "#64748b" : "#5b21b6",
            fontWeight: 700,
            fontSize: "0.86rem",
            cursor: passwordBusy ? "not-allowed" : "pointer",
          }}
        >
          {passwordBusy ? "Mise à jour..." : "Modifier mon mot de passe"}
        </button>
      </form>
    </article>
  );
}
