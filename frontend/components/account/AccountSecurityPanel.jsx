"use client";

import { useCallback, useEffect, useState } from "react";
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

const MUTED = {
  margin: 0,
  color: "#64748b",
  fontSize: "0.82rem",
  lineHeight: 1.45,
};

const ERR = {
  margin: 0,
  color: "#b91c1c",
  fontSize: "0.82rem",
  fontWeight: 700,
};

const OK = {
  margin: 0,
  color: "#166534",
  fontSize: "0.82rem",
  fontWeight: 700,
};

const BTN = (busy, variant = "primary") => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "fit-content",
  minHeight: "40px",
  padding: "0.58rem 0.9rem",
  borderRadius: "10px",
  border:
    variant === "danger" ? "1px solid #fecaca" : "1px solid #c4b5fd",
  background: busy
    ? "#e2e8f0"
    : variant === "danger"
      ? "#fef2f2"
      : "#f5f3ff",
  color: busy ? "#64748b" : variant === "danger" ? "#991b1b" : "#5b21b6",
  fontWeight: 700,
  fontSize: "0.86rem",
  cursor: busy ? "not-allowed" : "pointer",
});

const ACTIVITY_LABELS = {
  LOGIN: "Connexion",
  LOGOUT: "Déconnexion",
  EMAIL_VERIFY_SENT: "E-mail de vérification envoyé",
  EMAIL_VERIFIED: "Adresse e-mail vérifiée",
  EMAIL_CHANGE_REQUESTED: "Changement d’e-mail demandé",
  EMAIL_CHANGED: "Adresse e-mail modifiée",
  PASSWORD_CHANGED: "Mot de passe modifié",
  PASSWORD_RESET: "Mot de passe réinitialisé",
  SESSION_REVOKED: "Session révoquée",
  SESSIONS_REVOKED_OTHERS: "Autres sessions déconnectées",
};

function formatWhen(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  required = true,
  minLength,
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label style={LABEL_STYLE}>
      {label}
      <span style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "0.4rem" }}>
        <input
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          minLength={minLength}
          style={INPUT_STYLE}
          required={required}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          style={{
            ...BTN(false),
            minHeight: "42px",
            padding: "0.4rem 0.7rem",
            fontSize: "0.78rem",
          }}
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        >
          {visible ? "Masquer" : "Afficher"}
        </button>
      </span>
    </label>
  );
}

/** Connexion et sécurité — 4 panneaux (e-mail, mdp, appareils, activité). */
export function AccountSecurityPanel() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [data, setData] = useState(null);

  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState("");
  const [verifyErr, setVerifyErr] = useState("");

  const [emailPwd, setEmailPwd] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMsg, setEmailMsg] = useState("");
  const [emailErr, setEmailErr] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  const [sessionBusyId, setSessionBusyId] = useState("");
  const [sessionsMsg, setSessionsMsg] = useState("");
  const [sessionsErr, setSessionsErr] = useState("");

  const reload = useCallback(async () => {
    setLoadError("");
    const res = await adminFetch(`${apiBaseBrowser()}/auth/security`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof body?.error === "string" && body.error.trim()
          ? body.error
          : "Impossible de charger la sécurité du compte.",
      );
    }
    setData(body);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        await reload();
      } catch (e) {
        if (!cancelled) setLoadError(e?.message || "Erreur de chargement.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  async function requestVerification() {
    setVerifyBusy(true);
    setVerifyErr("");
    setVerifyMsg("");
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/auth/email/request-verification`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || "Envoi impossible.");
      }
      setVerifyMsg(
        body.mailWarning ||
          body.message ||
          "E-mail de vérification envoyé. Consultez votre boîte de réception.",
      );
      await reload();
    } catch (e) {
      setVerifyErr(e?.message || "Envoi impossible.");
    } finally {
      setVerifyBusy(false);
    }
  }

  async function submitEmailChange(e) {
    e.preventDefault();
    setEmailErr("");
    setEmailMsg("");
    setEmailBusy(true);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/auth/email/change`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: emailPwd, newEmail }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || "Demande impossible.");
      setEmailMsg(body.mailWarning || body.message || "Demande enregistrée.");
      setEmailPwd("");
      setNewEmail("");
      await reload();
    } catch (err) {
      setEmailErr(err?.message || "Demande impossible.");
    } finally {
      setEmailBusy(false);
    }
  }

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
        body.mailWarning ||
          (typeof body?.message === "string" && body.message.trim()
            ? body.message
            : "Mot de passe mis à jour."),
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      await reload();
    } catch (err) {
      setPasswordError(
        err?.message || "Impossible de modifier le mot de passe.",
      );
    } finally {
      setPasswordBusy(false);
    }
  }

  async function revokeSession(sessionId) {
    setSessionsErr("");
    setSessionsMsg("");
    setSessionBusyId(sessionId);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/auth/security/sessions/${encodeURIComponent(sessionId)}/revoke`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || "Révocation impossible.");
      setSessionsMsg("Session révoquée.");
      await reload();
    } catch (e) {
      setSessionsErr(e?.message || "Révocation impossible.");
    } finally {
      setSessionBusyId("");
    }
  }

  async function revokeOthers() {
    setSessionsErr("");
    setSessionsMsg("");
    setSessionBusyId("__others__");
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/auth/security/sessions/revoke-others`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || "Révocation impossible.");
      setSessionsMsg(body.message || "Autres sessions déconnectées.");
      await reload();
    } catch (e) {
      setSessionsErr(e?.message || "Révocation impossible.");
    } finally {
      setSessionBusyId("");
    }
  }

  if (loading) {
    return (
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Connexion et sécurité</h2>
        <p style={MUTED}>Chargement…</p>
      </article>
    );
  }

  if (loadError || !data) {
    return (
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Connexion et sécurité</h2>
        <p style={ERR}>{loadError || "Données indisponibles."}</p>
      </article>
    );
  }

  const email = data.email || {};
  const sessions = Array.isArray(data.sessions) ? data.sessions : [];
  const activity = Array.isArray(data.activity) ? data.activity : [];
  const retention = data.activityRetentionDays || 90;
  const canPassword = data.password?.canChange !== false && email.canManageEmail !== false;

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <article style={ACCOUNT_CARD} data-testid="account-security-email">
        <h2 style={ACCOUNT_CARD_TITLE}>Adresse e-mail</h2>
        <p style={{ ...MUTED, marginBottom: "0.75rem" }}>
          Adresse actuelle : <strong style={{ color: "#0f172a" }}>{email.current}</strong>
          {" · "}
          {email.verified ? (
            <span style={{ color: "#166534", fontWeight: 700 }}>Vérifiée</span>
          ) : (
            <span style={{ color: "#b45309", fontWeight: 700 }}>Non vérifiée</span>
          )}
        </p>
        {!email.verified ? (
          <p style={{ ...MUTED, marginBottom: "0.75rem" }}>
            Un compte non vérifié conserve l’accès à AVOTE. La vérification confirme
            uniquement que vous contrôlez cette adresse.
          </p>
        ) : null}
        {email.pendingEmail ? (
          <p style={{ ...MUTED, marginBottom: "0.75rem" }}>
            Changement en attente vers <strong>{email.pendingEmail}</strong>. L’adresse
            actuelle reste active jusqu’à confirmation du lien reçu.
          </p>
        ) : null}

        {email.canManageEmail && !email.verified ? (
          <div style={{ display: "grid", gap: "0.5rem", marginBottom: "1rem" }}>
            <button
              type="button"
              disabled={verifyBusy}
              onClick={requestVerification}
              style={BTN(verifyBusy)}
            >
              {verifyBusy ? "Envoi…" : "Envoyer / renvoyer l’e-mail de vérification"}
            </button>
            {verifyErr ? <p style={ERR}>{verifyErr}</p> : null}
            {verifyMsg ? <p style={OK}>{verifyMsg}</p> : null}
          </div>
        ) : null}

        {email.canManageEmail ? (
          <form
            onSubmit={submitEmailChange}
            style={{
              display: "grid",
              gap: "0.75rem",
              maxWidth: `${ADMIN_CONTENT_MAX_FORM_NARROW}px`,
            }}
          >
            <p style={MUTED}>
              Changer d’adresse : confirmation par mot de passe, puis lien à usage unique
              envoyé à la nouvelle adresse.
            </p>
            <PasswordField
              label="Mot de passe actuel"
              value={emailPwd}
              onChange={setEmailPwd}
              autoComplete="current-password"
            />
            <label style={LABEL_STYLE}>
              Nouvelle adresse e-mail
              <input
                type="email"
                autoComplete="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                style={INPUT_STYLE}
                required
              />
            </label>
            {emailErr ? <p style={ERR}>{emailErr}</p> : null}
            {emailMsg ? <p style={OK}>{emailMsg}</p> : null}
            <button type="submit" disabled={emailBusy} style={BTN(emailBusy)}>
              {emailBusy ? "Envoi…" : "Demander le changement d’e-mail"}
            </button>
          </form>
        ) : (
          <p style={MUTED}>
            La gestion e-mail / mot de passe n’est pas disponible pour ce type de compte.
          </p>
        )}
      </article>

      <article style={ACCOUNT_CARD} data-testid="account-security-password">
        <h2 style={ACCOUNT_CARD_TITLE}>Mot de passe</h2>
        {canPassword ? (
          <form
            onSubmit={submitPasswordChange}
            style={{
              display: "grid",
              gap: "0.75rem",
              maxWidth: `${ADMIN_CONTENT_MAX_FORM_NARROW}px`,
            }}
          >
            <p style={MUTED}>
              Le mot de passe actuel est obligatoire. Après changement, les autres
              sessions sont déconnectées.{" "}
              <a href="/forgot-password" style={{ color: "#5b21b6", fontWeight: 700 }}>
                Mot de passe oublié
              </a>
            </p>
            <PasswordField
              label="Mot de passe actuel"
              value={currentPassword}
              onChange={setCurrentPassword}
              autoComplete="current-password"
            />
            <PasswordField
              label="Nouveau mot de passe"
              value={newPassword}
              onChange={setNewPassword}
              autoComplete="new-password"
              minLength={8}
            />
            <PasswordField
              label="Confirmer le nouveau mot de passe"
              value={confirmNewPassword}
              onChange={setConfirmNewPassword}
              autoComplete="new-password"
              minLength={8}
            />
            {passwordError ? <p style={ERR}>{passwordError}</p> : null}
            {passwordSuccess ? <p style={OK}>{passwordSuccess}</p> : null}
            <button type="submit" disabled={passwordBusy} style={BTN(passwordBusy)}>
              {passwordBusy ? "Mise à jour…" : "Modifier mon mot de passe"}
            </button>
          </form>
        ) : (
          <p style={MUTED}>
            Ce compte n’utilise pas de mot de passe local.
          </p>
        )}
      </article>

      <article style={ACCOUNT_CARD} data-testid="account-security-sessions">
        <h2 style={ACCOUNT_CARD_TITLE}>Appareils connectés</h2>
        <p style={{ ...MUTED, marginBottom: "0.85rem" }}>
          Sessions persistantes détectées via le navigateur (sans géolocalisation ni
          empreinte appareil).
        </p>
        {sessions.length === 0 ? (
          <p style={MUTED}>Aucune session active enregistrée pour ce compte.</p>
        ) : (
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "grid",
              gap: "0.65rem",
            }}
          >
            {sessions.map((s) => (
              <li
                key={s.id}
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "0.75rem 0.85rem",
                  display: "grid",
                  gap: "0.35rem",
                }}
              >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", alignItems: "center" }}>
                  <strong style={{ color: "#0f172a", fontSize: "0.9rem" }}>
                    {s.browser} · {s.os} · {s.deviceLabel}
                  </strong>
                  {s.current ? (
                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 780,
                        color: "#166534",
                        background: "#ecfdf5",
                        border: "1px solid #a7f3d0",
                        borderRadius: "999px",
                        padding: "0.15rem 0.5rem",
                      }}
                    >
                      Session actuelle
                    </span>
                  ) : null}
                </div>
                <p style={MUTED}>
                  Connexion : {formatWhen(s.createdAt)} · Dernière activité :{" "}
                  {formatWhen(s.lastActiveAt)}
                </p>
                {!s.current ? (
                  <button
                    type="button"
                    disabled={Boolean(sessionBusyId)}
                    onClick={() => revokeSession(s.id)}
                    style={BTN(sessionBusyId === s.id, "danger")}
                  >
                    {sessionBusyId === s.id ? "Révocation…" : "Révoquer"}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: "0.85rem", display: "grid", gap: "0.5rem" }}>
          <button
            type="button"
            disabled={Boolean(sessionBusyId) || sessions.filter((s) => !s.current).length === 0}
            onClick={revokeOthers}
            style={BTN(sessionBusyId === "__others__", "danger")}
          >
            {sessionBusyId === "__others__"
              ? "Déconnexion…"
              : "Déconnecter tous les autres appareils"}
          </button>
          {sessionsErr ? <p style={ERR}>{sessionsErr}</p> : null}
          {sessionsMsg ? <p style={OK}>{sessionsMsg}</p> : null}
        </div>
      </article>

      <article style={ACCOUNT_CARD} data-testid="account-security-activity">
        <h2 style={ACCOUNT_CARD_TITLE}>Activité récente</h2>
        <p style={{ ...MUTED, marginBottom: "0.85rem" }}>
          Événements de sécurité réellement enregistrés. Rétention : {retention}{" "}
          jours (pas d’historique inventé).
        </p>
        {activity.length === 0 ? (
          <p style={MUTED}>Aucune activité dans la fenêtre de rétention.</p>
        ) : (
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "grid",
              gap: "0.5rem",
            }}
          >
            {activity.map((a) => (
              <li
                key={a.id}
                style={{
                  display: "grid",
                  gap: "0.15rem",
                  padding: "0.55rem 0",
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <strong style={{ color: "#0f172a", fontSize: "0.88rem" }}>
                  {ACTIVITY_LABELS[a.type] || a.type}
                </strong>
                <span style={MUTED}>{formatWhen(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </article>
    </div>
  );
}
