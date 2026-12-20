"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

const field = {
  width: "100%",
  boxSizing: "border-box",
  padding: "0.5rem 0.6rem",
  borderRadius: "8px",
  border: "1px solid #e2e8f0",
  fontSize: "0.9rem",
};

const button = {
  ...field,
  background: "#1d4ed8",
  color: "#fff",
  border: "1px solid #1d4ed8",
  fontWeight: 700,
  cursor: "pointer",
};

const secondaryButton = {
  ...field,
  background: "#fff",
  color: "#1e3a8a",
  fontWeight: 700,
  cursor: "pointer",
};

/**
 * Enrôlement ou vérification du second facteur administratif.
 * Le QR code et le fichier des codes sont générés dans le navigateur.
 * @param {{ enrolled: boolean, onVerified: () => void }} props
 */
export function InternalAdminMfaPanel({ enrolled, onVerified }) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState("");
  const [secret, setSecret] = useState("");
  const [otpauth, setOtpauth] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const [savedCodes, setSavedCodes] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function post(path, body) {
    const res = await adminFetch(`${apiBaseBrowser()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || "La demande n’a pas pu aboutir.");
    return data;
  }

  async function reauthAndStart() {
    setBusy(true);
    setError(null);
    try {
      await post("/internal/mfa/reauth", { password });
      const started = await post("/internal/mfa/enroll/start", {});
      setSecret(started.secret || "");
      setOtpauth(started.otpauthUrl || "");
      setPassword("");
    } catch (e) {
      setError(e?.message || "L’enrôlement n’a pas pu démarrer.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmEnroll() {
    setBusy(true);
    setError(null);
    try {
      const data = await post("/internal/mfa/enroll/confirm", { code });
      setRecoveryCodes(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : []);
      setSecret("");
      setOtpauth("");
    } catch (e) {
      setError(e?.message || "Le code à six chiffres est invalide.");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      await post("/internal/mfa/verify", recovery ? { recoveryCode: recovery } : { code });
      onVerified();
    } catch (e) {
      setError(e?.message || "La vérification a échoué.");
    } finally {
      setBusy(false);
    }
  }

  async function copyText(value, mark) {
    try {
      await navigator.clipboard.writeText(value);
      mark(true);
    } catch {
      setError("La copie n’a pas pu être effectuée.");
    }
  }

  function downloadCodes() {
    if (!recoveryCodes?.length) return;
    const text = [
      "Codes de récupération AVOTE",
      "Chaque code ne peut être utilisé qu’une fois.",
      "",
      ...recoveryCodes,
      "",
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "avote-codes-recuperation.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section
      style={{
        maxWidth: "34rem",
        width: "100%",
        background: "#fff",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        padding: "1.1rem",
        boxSizing: "border-box",
      }}
    >
      <h1 style={{ margin: "0 0 0.5rem", fontSize: "1.2rem", color: "#0f172a" }}>
        {enrolled ? "Vérification administrateur" : "Configurer la double authentification"}
      </h1>
      {error ? <p style={{ color: "#b91c1c", marginTop: 0 }}>{error}</p> : null}

      {!enrolled && !secret && !recoveryCodes ? (
        <div style={{ display: "grid", gap: "0.7rem" }}>
          <p style={{ margin: 0, color: "#475569", fontSize: "0.92rem" }}>
            Confirmez votre mot de passe pour commencer. Vous installerez ensuite une application
            d’authentification, vous scannerez un QR code, puis vous saisirez le code à six chiffres.
          </p>
          <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.86rem", color: "#334155" }}>
            Mot de passe
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              style={field}
            />
          </label>
          <button type="button" disabled={busy || !password} onClick={() => void reauthAndStart()} style={button}>
            Confirmer le mot de passe
          </button>
        </div>
      ) : null}

      {!enrolled && secret && !recoveryCodes ? (
        <div style={{ display: "grid", gap: "0.75rem" }}>
          <ol style={{ margin: 0, paddingLeft: "1.2rem", color: "#334155", fontSize: "0.92rem" }}>
            <li>Installez une application compatible : Google Authenticator, Microsoft Authenticator ou 2FAS.</li>
            <li>Scannez le QR code ci-dessous.</li>
            <li>Saisissez le code à six chiffres affiché par l’application.</li>
          </ol>
          {otpauth ? (
            <div style={{ display: "grid", justifyItems: "center", gap: "0.4rem" }}>
              <QRCodeSVG value={otpauth} size={196} level="M" includeMargin />
              <span style={{ fontSize: "0.8rem", color: "#64748b" }}>QR code généré sur cet appareil</span>
            </div>
          ) : null}
          <button type="button" onClick={() => setManualOpen((open) => !open)} style={secondaryButton}>
            {manualOpen ? "Masquer la configuration manuelle" : "Configuration manuelle"}
          </button>
          {manualOpen ? (
            <div style={{ display: "grid", gap: "0.45rem" }}>
              <p style={{ margin: 0, fontSize: "0.86rem", color: "#475569" }}>
                Si le scan est impossible, saisissez cette clé dans l’application.
              </p>
              <code style={{ wordBreak: "break-all", fontSize: "0.9rem" }}>{secret}</code>
              <button
                type="button"
                onClick={() => void copyText(secret, setCopiedSecret)}
                style={secondaryButton}
              >
                {copiedSecret ? "Clé copiée" : "Copier la clé secrète"}
              </button>
            </div>
          ) : null}
          <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.86rem", color: "#334155" }}>
            Code à six chiffres
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              style={field}
            />
          </label>
          <button type="button" disabled={busy || code.length !== 6} onClick={() => void confirmEnroll()} style={button}>
            Activer la double authentification
          </button>
        </div>
      ) : null}

      {recoveryCodes ? (
        <div style={{ display: "grid", gap: "0.7rem" }}>
          <p style={{ margin: 0, color: "#334155", fontSize: "0.92rem" }}>
            Ces codes de récupération ne seront plus affichés. Conservez-les hors de cet appareil.
            Chacun ne peut servir qu’une fois, si vous n’avez plus accès à l’application d’authentification.
          </p>
          <ul
            style={{
              margin: 0,
              padding: "0.7rem 0.8rem",
              listStyle: "none",
              display: "grid",
              gap: "0.35rem",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "8px",
            }}
          >
            {recoveryCodes.map((item) => (
              <li key={item}>
                <code style={{ fontSize: "0.95rem" }}>{item}</code>
              </li>
            ))}
          </ul>
          <div style={{ display: "grid", gap: "0.45rem" }}>
            <button
              type="button"
              onClick={() => void copyText(recoveryCodes.join("\n"), setCopiedCodes)}
              style={secondaryButton}
            >
              {copiedCodes ? "Codes copiés" : "Copier les codes"}
            </button>
            <button type="button" onClick={downloadCodes} style={secondaryButton}>
              Télécharger les codes
            </button>
          </div>
          <label style={{ display: "flex", gap: "0.45rem", alignItems: "flex-start", fontSize: "0.88rem", color: "#334155" }}>
            <input type="checkbox" checked={savedCodes} onChange={(e) => setSavedCodes(e.target.checked)} />
            J’ai sauvegardé ces codes de récupération.
          </label>
          <button type="button" disabled={!savedCodes} onClick={onVerified} style={button}>
            Poursuivre
          </button>
        </div>
      ) : null}

      {enrolled ? (
        <div style={{ display: "grid", gap: "0.7rem" }}>
          <p style={{ margin: 0, color: "#475569", fontSize: "0.92rem" }}>
            Saisissez le code à six chiffres de votre application d’authentification, ou un code de récupération.
          </p>
          <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.86rem", color: "#334155" }}>
            Code à six chiffres
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              style={field}
            />
          </label>
          <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.86rem", color: "#334155" }}>
            Code de récupération
            <input value={recovery} onChange={(e) => setRecovery(e.target.value)} style={field} />
          </label>
          <button type="button" disabled={busy || (!code && !recovery)} onClick={() => void verify()} style={button}>
            Vérifier
          </button>
        </div>
      ) : null}
    </section>
  );
}
