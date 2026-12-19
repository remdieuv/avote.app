"use client";

import { useCallback, useEffect, useState } from "react";
import { PublicIdentityAvatar } from "@/components/account/PublicIdentityAvatar";
import {
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { ADMIN_CONTENT_MAX_FORM_NARROW } from "@/lib/adminLayout";
import {
  fetchPublicIdentity,
  requestEmailVerification,
  updatePublicIdentity,
} from "@/lib/exchangesApi";
import { exchangesErrorMessage } from "@/lib/exchangesErrors";
import {
  readOwnerPublicIdentity,
  validatePublicDisplayNameClient,
} from "@/lib/publicIdentity";

const LABEL = {
  display: "grid",
  gap: "0.3rem",
  color: "#334155",
  fontSize: "0.84rem",
  fontWeight: 740,
};

const INPUT = {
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

/**
 * Identité publique des échanges — distincte du profil privé et du profil organisateur.
 */
export function AccountPublicIdentitySection() {
  const [loading, setLoading] = useState(true);
  const [emailVerified, setEmailVerified] = useState(false);
  const [publicDisplayName, setPublicDisplayName] = useState(
    /** @type {string | null} */ (null),
  );
  const [canChange, setCanChange] = useState(true);
  const [nextChangeAt, setNextChangeAt] = useState(
    /** @type {string | null} */ (null),
  );
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const applyIdentity = useCallback((body) => {
    const identity = readOwnerPublicIdentity(body);
    setEmailVerified(identity.emailVerified === true);
    setPublicDisplayName(identity.publicDisplayName);
    setDraft(identity.publicDisplayName || "");
    setCanChange(identity.canChangePublicDisplayName !== false);
    setNextChangeAt(identity.nextPublicDisplayNameChangeAt);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { res, body } = await fetchPublicIdentity();
      if (!res.ok) {
        setError(
          exchangesErrorMessage(body, "Impossible de charger l’identité publique."),
        );
        return;
      }
      applyIdentity(body);
    } catch {
      setError("Impossible de charger l’identité publique.");
    } finally {
      setLoading(false);
    }
  }, [applyIdentity]);

  useEffect(() => {
    void load();
  }, [load]);

  async function savePseudo(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    const checked = validatePublicDisplayNameClient(draft);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setBusy(true);
    try {
      const { res, body } = await updatePublicIdentity({
        publicDisplayName: checked.value,
      });
      if (!res.ok) {
        setError(exchangesErrorMessage(body, "Enregistrement impossible."));
        if (typeof body?.nextPublicDisplayNameChangeAt === "string") {
          setNextChangeAt(body.nextPublicDisplayNameChangeAt);
          setCanChange(false);
        }
        return;
      }
      applyIdentity({
        identity: body.identity,
        emailVerified,
      });
      setSuccess(
        body.unchanged
          ? "Nom public inchangé."
          : "Nom public enregistré. Il sera visible dans les échanges.",
      );
    } catch {
      setError("Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function sendVerify() {
    setError("");
    setSuccess("");
    setVerifyBusy(true);
    try {
      const { res, body } = await requestEmailVerification();
      if (!res.ok) {
        setError(exchangesErrorMessage(body, "Envoi impossible."));
        return;
      }
      setSuccess(
        typeof body.message === "string"
          ? body.message
          : "E-mail de vérification envoyé.",
      );
    } catch {
      setError("Envoi impossible. Vérifiez votre connexion.");
    } finally {
      setVerifyBusy(false);
    }
  }

  const nextLabel = nextChangeAt
    ? new Date(nextChangeAt).toLocaleString("fr-FR")
    : null;

  return (
    <article style={{ ...ACCOUNT_CARD, marginTop: "0.85rem" }}>
      <h2 style={ACCOUNT_CARD_TITLE}>Identité publique</h2>
      <p
        style={{
          margin: "0 0 0.85rem",
          padding: "0.45rem 0.65rem",
          borderRadius: 10,
          border: "1px solid #e9d5ff",
          background: "#faf5ff",
          color: "#6b21a8",
          fontSize: "0.8rem",
          fontWeight: 700,
          lineHeight: 1.45,
        }}
      >
        Ce nom est visible uniquement lorsque vous participez aux échanges. Vos
        informations privées (e-mail, nom, photo) restent confidentielles. Vos
        profils organisateurs restent distincts.
      </p>

      {loading ? (
        <p style={{ margin: 0, color: "#64748b", fontWeight: 600 }}>Chargement…</p>
      ) : (
        <div
          style={{
            display: "grid",
            gap: "0.85rem",
            maxWidth: `${ADMIN_CONTENT_MAX_FORM_NARROW}px`,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.75rem",
              alignItems: "center",
            }}
          >
            <PublicIdentityAvatar publicDisplayName={publicDisplayName} size={48} />
            <div>
              <p style={{ margin: 0, fontWeight: 850, color: "#0f172a" }}>
                {publicDisplayName || "Aucun nom public défini"}
              </p>
              <p
                style={{
                  margin: "0.2rem 0 0",
                  color: "#64748b",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                }}
              >
                Les initiales publiques sont calculées à partir de ce nom uniquement.
              </p>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gap: "0.4rem",
              padding: "0.65rem 0.75rem",
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              background: "#f8fafc",
              fontSize: "0.84rem",
              color: "#475569",
            }}
          >
            <p style={{ margin: 0 }}>
              <span style={{ fontWeight: 750, color: "#64748b" }}>
                Adresse e-mail :{" "}
              </span>
              {emailVerified ? "vérifiée" : "non vérifiée"}
            </p>
            {!emailVerified ? (
              <>
                <p style={{ margin: 0, lineHeight: 1.45 }}>
                  Vérifiez votre adresse e-mail pour pouvoir participer aux échanges.
                </p>
                <button
                  type="button"
                  disabled={verifyBusy}
                  onClick={() => void sendVerify()}
                  style={ghostBtn}
                >
                  {verifyBusy ? "Envoi…" : "Envoyer l’e-mail de vérification"}
                </button>
              </>
            ) : null}
          </div>

          <form onSubmit={(e) => void savePseudo(e)} style={{ display: "grid", gap: "0.65rem" }}>
            <label style={LABEL}>
              Nom public des échanges
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                style={INPUT}
                maxLength={30}
                disabled={!canChange || busy}
                autoComplete="nickname"
              />
            </label>
            <p
              style={{
                margin: 0,
                color: "#64748b",
                fontSize: "0.78rem",
                fontWeight: 600,
                lineHeight: 1.45,
              }}
            >
              2 à 30 caractères. Après la première définition, une modification
              est possible tous les 30 jours.
              {!canChange && nextLabel
                ? ` Prochaine modification possible le ${nextLabel}.`
                : ""}
            </p>
            {error ? (
              <p style={{ margin: 0, color: "#b91c1c", fontWeight: 700, fontSize: "0.82rem" }}>
                {error}
              </p>
            ) : null}
            {success ? (
              <p style={{ margin: 0, color: "#166534", fontWeight: 700, fontSize: "0.82rem" }}>
                {success}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy || !canChange}
              style={{
                width: "fit-content",
                minHeight: 40,
                padding: "0.55rem 0.9rem",
                borderRadius: 10,
                border: "1px solid #7c3aed",
                background:
                  busy || !canChange
                    ? "#e2e8f0"
                    : "linear-gradient(180deg, #8b5cf6, #7c3aed)",
                color: busy || !canChange ? "#64748b" : "#fff",
                fontWeight: 800,
                fontSize: "0.86rem",
                cursor: busy || !canChange ? "not-allowed" : "pointer",
              }}
            >
              {busy ? "Enregistrement…" : publicDisplayName ? "Modifier le nom public" : "Enregistrer le nom public"}
            </button>
          </form>
        </div>
      )}
    </article>
  );
}

const ghostBtn = {
  width: "fit-content",
  minHeight: 36,
  padding: "0.4rem 0.75rem",
  borderRadius: 10,
  border: "1px solid #c4b5fd",
  background: "#f5f3ff",
  color: "#5b21b6",
  fontWeight: 750,
  fontSize: "0.82rem",
  cursor: "pointer",
  fontFamily: "inherit",
};
