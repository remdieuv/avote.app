"use client";

import { useState } from "react";
import Link from "next/link";
import { PublicIdentityAvatar } from "@/components/account/PublicIdentityAvatar";
import {
  acceptContributionRules,
  requestEmailVerification,
  updatePublicIdentity,
} from "@/lib/exchangesApi";
import { exchangesErrorMessage } from "@/lib/exchangesErrors";
import {
  readOwnerPublicIdentity,
  validatePublicDisplayNameClient,
} from "@/lib/publicIdentity";

/**
 * Étapes d’identification progressives (auth → e-mail → pseudo → règles).
 * Ne publie jamais automatiquement.
 *
 * @param {{
 *   step: 'auth' | 'email' | 'pseudonym' | 'rules';
 *   accent?: string;
 *   loginHref: string;
 *   rulesVersion?: string | null;
 *   rulesProvisional?: boolean;
 *   rulesNote?: string | null;
 *   publicDisplayName?: string | null;
 *   onCompleted: () => void | Promise<void>;
 *   onCancel?: () => void;
 * }} props
 */
export function ExchangesIdentityGate({
  step,
  accent = "#0f766e",
  loginHref,
  rulesVersion = null,
  rulesProvisional = true,
  rulesNote = null,
  publicDisplayName = null,
  onCompleted,
  onCancel,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [status, setStatus] = useState(/** @type {string | null} */ (null));
  const [pseudo, setPseudo] = useState(publicDisplayName || "");
  const [rulesChecked, setRulesChecked] = useState(false);

  async function sendVerify() {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const { res, body } = await requestEmailVerification();
      if (!res.ok) {
        setError(exchangesErrorMessage(body, "Envoi impossible."));
        return;
      }
      setStatus(
        typeof body.message === "string"
          ? body.message
          : "E-mail de vérification envoyé. Revenez ici après confirmation.",
      );
    } catch {
      setError("Envoi impossible. Vérifiez votre connexion.");
    } finally {
      setBusy(false);
    }
  }

  async function savePseudo(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const checked = validatePublicDisplayNameClient(pseudo);
    if (!checked.ok) {
      setError(checked.error);
      setBusy(false);
      return;
    }
    try {
      const { res, body } = await updatePublicIdentity({
        publicDisplayName: checked.value,
      });
      if (!res.ok) {
        setError(exchangesErrorMessage(body, "Enregistrement impossible."));
        return;
      }
      const saved = readOwnerPublicIdentity(body);
      if (!saved.publicDisplayName) {
        setError(
          "Le nom public n’a pas pu être confirmé. Réessayez, votre saisie est conservée.",
        );
        return;
      }
      await onCompleted();
    } catch {
      setError("Enregistrement impossible. Vérifiez votre connexion.");
    } finally {
      setBusy(false);
    }
  }

  async function acceptRules(e) {
    e.preventDefault();
    if (!rulesChecked || !rulesVersion) {
      setError("Cochez la case pour accepter les règles de contribution.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { res, body } = await acceptContributionRules({
        version: rulesVersion,
      });
      if (!res.ok) {
        setError(exchangesErrorMessage(body, "Acceptation impossible."));
        return;
      }
      await onCompleted();
    } catch {
      setError("Acceptation impossible. Vérifiez votre connexion.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      data-testid="exchanges-identity-gate"
      data-step={step}
      style={{
        marginTop: "0.75rem",
        padding: "0.9rem 1rem",
        borderRadius: 12,
        border: "1px solid rgba(15,23,42,0.08)",
        background: "#f8fafc",
        display: "grid",
        gap: "0.65rem",
      }}
    >
      {step === "auth" ? (
        <>
          <p style={titleStyle}>Connectez-vous pour publier</p>
          <p style={helpStyle}>
            Votre brouillon est conservé. Après connexion ou inscription, vous
            reviendrez à cette discussion.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <Link
              href={loginHref}
              data-testid="exchanges-identity-login"
              style={primaryLink(accent)}
            >
              Se connecter ou créer un compte
            </Link>
            {onCancel ? (
              <button type="button" onClick={onCancel} style={ghostBtn}>
                Annuler
              </button>
            ) : null}
          </div>
        </>
      ) : null}

      {step === "email" ? (
        <>
          <p style={titleStyle}>Vérifiez votre adresse e-mail</p>
          <p style={helpStyle}>
            Vérifiez votre adresse e-mail pour pouvoir participer aux échanges.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <button
              type="button"
              data-testid="exchanges-identity-verify"
              disabled={busy}
              onClick={() => void sendVerify()}
              style={primaryBtn(accent, busy)}
            >
              {busy ? "Envoi…" : "Envoyer l’e-mail de vérification"}
            </button>
            <button
              type="button"
              data-testid="exchanges-identity-refresh"
              disabled={busy}
              onClick={() => void onCompleted()}
              style={ghostBtn}
            >
              J’ai vérifié — actualiser
            </button>
            {onCancel ? (
              <button type="button" onClick={onCancel} style={ghostBtn}>
                Annuler
              </button>
            ) : null}
          </div>
        </>
      ) : null}

      {step === "pseudonym" ? (
        <form onSubmit={(e) => void savePseudo(e)} style={{ display: "grid", gap: "0.55rem" }}>
          <p style={titleStyle}>Choisissez votre nom public</p>
          <p style={helpStyle}>
            Ce nom sera visible lorsque vous participerez aux échanges. Vous
            pouvez utiliser votre prénom ou un pseudonyme. Votre adresse e-mail
            restera privée.
          </p>
          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.84rem", fontWeight: 700, color: "#334155" }}>
            Nom public
            <input
              data-testid="exchanges-identity-pseudo"
              value={pseudo}
              onChange={(ev) => setPseudo(ev.target.value)}
              maxLength={30}
              disabled={busy}
              style={inputStyle}
            />
          </label>
          {pseudo.trim() ? (
            <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
              <PublicIdentityAvatar publicDisplayName={pseudo.trim()} size={36} />
              <span style={{ fontSize: "0.9rem", fontWeight: 650, color: "#0f172a" }}>
                {pseudo.trim()}
              </span>
            </div>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <button
              type="submit"
              data-testid="exchanges-identity-pseudo-save"
              disabled={busy}
              style={primaryBtn(accent, busy)}
            >
              {busy ? "Enregistrement…" : "Enregistrer"}
            </button>
            {onCancel ? (
              <button type="button" onClick={onCancel} style={ghostBtn}>
                Annuler
              </button>
            ) : null}
          </div>
        </form>
      ) : null}

      {step === "rules" ? (
        <form onSubmit={(e) => void acceptRules(e)} style={{ display: "grid", gap: "0.55rem" }}>
          <p style={titleStyle}>Règles de contribution</p>
          <p style={helpStyle}>
            {rulesProvisional || !rulesLegallyEffective
              ? "Version provisoire des règles de contribution — non juridiquement validée. L’acceptation technique est requise pour publier ; une future version définitive exigera une nouvelle acceptation explicite."
              : "Acceptez les règles de contribution pour publier."}
          </p>
          {rulesNote ? <p style={{ ...helpStyle, fontStyle: "italic" }}>{rulesNote}</p> : null}
          <label
            style={{
              display: "flex",
              gap: "0.55rem",
              alignItems: "flex-start",
              fontSize: "0.88rem",
              color: "#334155",
              fontWeight: 600,
              lineHeight: 1.4,
            }}
          >
            <input
              type="checkbox"
              data-testid="exchanges-identity-rules-check"
              checked={rulesChecked}
              onChange={(ev) => setRulesChecked(ev.target.checked)}
              disabled={busy}
              style={{ marginTop: "0.2rem" }}
            />
            <span>
              J’accepte la version {rulesVersion || "courante"} des règles de
              contribution
              {rulesProvisional ? " (provisoire)" : ""}.
            </span>
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <button
              type="submit"
              data-testid="exchanges-identity-rules-accept"
              disabled={busy || !rulesChecked}
              style={primaryBtn(accent, busy || !rulesChecked)}
            >
              {busy ? "Enregistrement…" : "Continuer"}
            </button>
            {onCancel ? (
              <button type="button" onClick={onCancel} style={ghostBtn}>
                Annuler
              </button>
            ) : null}
          </div>
        </form>
      ) : null}

      {error ? (
        <p role="alert" style={{ margin: 0, color: "#b91c1c", fontSize: "0.86rem", fontWeight: 650 }}>
          {error}
        </p>
      ) : null}
      {status ? (
        <p role="status" style={{ margin: 0, color: "#166534", fontSize: "0.86rem", fontWeight: 650 }}>
          {status}
        </p>
      ) : null}
    </div>
  );
}

const titleStyle = {
  margin: 0,
  fontSize: "0.98rem",
  fontWeight: 760,
  color: "#0f172a",
};

const helpStyle = {
  margin: 0,
  fontSize: "0.88rem",
  lineHeight: 1.45,
  color: "#475569",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "0.55rem 0.7rem",
  borderRadius: 10,
  border: "1px solid rgba(15,23,42,0.14)",
  fontSize: "0.92rem",
};

const ghostBtn = {
  border: "1px solid rgba(15,23,42,0.12)",
  background: "#fff",
  borderRadius: 999,
  padding: "0.48rem 0.9rem",
  fontSize: "0.84rem",
  fontWeight: 700,
  color: "#334155",
  cursor: "pointer",
};

/** @param {string} accent @param {boolean} [disabled] */
function primaryBtn(accent, disabled = false) {
  return {
    border: "none",
    background: accent,
    borderRadius: 999,
    padding: "0.48rem 0.95rem",
    fontSize: "0.84rem",
    fontWeight: 760,
    color: "#fff",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.6 : 1,
  };
}

/** @param {string} accent */
function primaryLink(accent) {
  return {
    ...primaryBtn(accent, false),
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
  };
}
