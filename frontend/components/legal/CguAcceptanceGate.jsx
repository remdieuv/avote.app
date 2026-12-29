"use client";

import { useState } from "react";
import Link from "next/link";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { CURRENT_CGU_VERSION } from "@/lib/cguAcceptance";
import { CguAcceptanceFields } from "./CguAcceptanceFields";

/**
 * Écran d’acceptation des CGU pour un compte déjà connecté.
 */
export function CguAcceptanceGate({ onAccepted, onLogout }) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    if (!checked) {
      setError(
        "Vous devez accepter les Conditions générales d’utilisation pour continuer.",
      );
      return;
    }
    setBusy(true);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/auth/cgu/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cguAccepted: true,
          cguVersion: CURRENT_CGU_VERSION,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || `Erreur ${res.status}`);
      }
      onAccepted?.(body);
    } catch (err) {
      setError(err?.message || "Acceptation impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.5rem",
        boxSizing: "border-box",
        fontFamily: 'system-ui, "Segoe UI", sans-serif',
        background: "linear-gradient(180deg, #f5f3ff 0%, #f8fafc 42%, #fff 100%)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "480px",
          padding: "1.85rem 1.7rem",
          borderRadius: "16px",
          border: "1px solid #ede9fe",
          background: "#fff",
          boxShadow: "0 16px 40px rgba(91, 33, 182, 0.08)",
        }}
      >
        <h1
          style={{
            margin: "0 0 0.5rem",
            fontSize: "1.35rem",
            fontWeight: 800,
            color: "#0f172a",
          }}
        >
          Conditions générales d’utilisation
        </h1>
        <p
          style={{
            margin: "0 0 1.15rem",
            color: "#64748b",
            fontSize: "0.95rem",
            lineHeight: 1.5,
          }}
        >
          Pour continuer à utiliser votre compte, veuillez lire et accepter les
          CGU en vigueur.
        </p>
        <form
          onSubmit={submit}
          style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}
        >
          <CguAcceptanceFields
            checked={checked}
            onCheckedChange={setChecked}
            idPrefix="cgu-gate"
          />
          {error ? (
            <p role="alert" style={{ margin: 0, color: "#b91c1c", fontSize: "0.9rem" }}>
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            style={{
              padding: "0.78rem 1rem",
              fontSize: "0.98rem",
              fontWeight: 800,
              borderRadius: "12px",
              border: "1px solid #6d28d9",
              background: "linear-gradient(180deg, #8b5cf6, #7c3aed)",
              color: "#fff",
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            {busy ? "Patientez…" : "Accepter et continuer"}
          </button>
        </form>
        <p style={{ margin: "1.1rem 0 0", fontSize: "0.86rem", lineHeight: 1.5 }}>
          <Link
            href="/admin/account/donnees"
            style={{ color: "#6d28d9", fontWeight: 700 }}
          >
            Mes données personnelles
          </Link>
          {" · "}
          <button
            type="button"
            onClick={onLogout}
            style={{
              border: "none",
              background: "none",
              color: "#6d28d9",
              fontWeight: 700,
              cursor: "pointer",
              padding: 0,
              fontFamily: "inherit",
              fontSize: "inherit",
            }}
          >
            Déconnexion
          </button>
        </p>
      </div>
    </main>
  );
}
