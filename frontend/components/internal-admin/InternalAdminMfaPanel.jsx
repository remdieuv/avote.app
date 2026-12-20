"use client";

import { useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

const field = {
  width: "100%",
  padding: "0.45rem 0.55rem",
  borderRadius: "8px",
  border: "1px solid #e2e8f0",
  fontSize: "0.9rem",
};

/**
 * Enrôlement ou vérification du second facteur administratif.
 * @param {{ enrolled: boolean, onVerified: () => void }} props
 */
export function InternalAdminMfaPanel({ enrolled, onVerified }) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState("");
  const [secret, setSecret] = useState("");
  const [otpauth, setOtpauth] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function post(path, body) {
    const res = await adminFetch(`${apiBaseBrowser()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || `Erreur ${res.status}`);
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
    } catch (e) {
      setError(e?.message || "Enrôlement impossible");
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
    } catch (e) {
      setError(e?.message || "Code invalide");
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
      setError(e?.message || "Vérification impossible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section style={{ maxWidth: "32rem", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "1rem" }}>
      <h1 style={{ margin: "0 0 0.5rem", fontSize: "1.2rem", color: "#0f172a" }}>
        {enrolled ? "Vérification administrateur" : "Configurer la double authentification"}
      </h1>
      <p style={{ margin: "0 0 0.8rem", color: "#475569", fontSize: "0.9rem" }}>
        {enrolled
          ? "Saisissez le code de votre application d’authentification, ou un code de récupération."
          : "Confirmez votre mot de passe, puis le premier code TOTP. Les codes de récupération ne seront affichés qu’une fois."}
      </p>
      {error ? <p style={{ color: "#b91c1c", marginTop: 0 }}>{error}</p> : null}

      {!enrolled && !secret ? (
        <div style={{ display: "grid", gap: "0.55rem" }}>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mot de passe" style={field} />
          <button type="button" disabled={busy} onClick={() => void reauthAndStart()} style={field}>
            Continuer
          </button>
        </div>
      ) : null}

      {!enrolled && secret && !recoveryCodes ? (
        <div style={{ display: "grid", gap: "0.55rem" }}>
          <p style={{ margin: 0, fontSize: "0.85rem", color: "#334155" }}>Secret : <code>{secret}</code></p>
          <p style={{ margin: 0, fontSize: "0.78rem", color: "#64748b", wordBreak: "break-all" }}>{otpauth}</p>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Premier code" style={field} />
          <button type="button" disabled={busy} onClick={() => void confirmEnroll()} style={field}>
            Confirmer
          </button>
        </div>
      ) : null}

      {recoveryCodes ? (
        <div style={{ display: "grid", gap: "0.55rem" }}>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>Conservez ces codes de récupération. Ils ne seront plus réaffichés.</p>
          <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
            {recoveryCodes.map((item) => (
              <li key={item}><code>{item}</code></li>
            ))}
          </ul>
          <button type="button" onClick={onVerified} style={field}>J’ai noté les codes</button>
        </div>
      ) : null}

      {enrolled ? (
        <div style={{ display: "grid", gap: "0.55rem" }}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code à 6 chiffres" style={field} />
          <input value={recovery} onChange={(e) => setRecovery(e.target.value)} placeholder="Code de récupération" style={field} />
          <button type="button" disabled={busy} onClick={() => void verify()} style={field}>
            Vérifier
          </button>
        </div>
      ) : null}
    </section>
  );
}
