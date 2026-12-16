"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { ADMIN_CONTENT_MAX_FORM_NARROW } from "@/lib/adminLayout";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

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

const WARN = {
  margin: 0,
  color: "#c2410c",
  fontSize: "0.82rem",
  fontWeight: 700,
};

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

const BTN = (busy, variant = "primary") => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "fit-content",
  minHeight: "40px",
  padding: "0.58rem 0.9rem",
  borderRadius: "10px",
  border:
    variant === "danger"
      ? "1px solid #fecaca"
      : variant === "secondary"
        ? "1px solid #cbd5e1"
        : "1px solid #c4b5fd",
  background: busy
    ? "#e2e8f0"
    : variant === "danger"
      ? "#fef2f2"
      : variant === "secondary"
        ? "#f8fafc"
        : "#f5f3ff",
  color: busy
    ? "#64748b"
    : variant === "danger"
      ? "#991b1b"
      : variant === "secondary"
        ? "#334155"
        : "#5b21b6",
  fontWeight: 700,
  fontSize: "0.86rem",
  cursor: busy ? "not-allowed" : "pointer",
});

/**
 * V1A Lot 6.2 — Mes données personnelles (export, consentements, suppression).
 */
export function AccountPersonalDataPanel() {
  const [consents, setConsents] = useState(
    /** @type {Array<Record<string, any>>} */ ([]),
  );
  const [consentNotice, setConsentNotice] = useState("");
  const [pendingDeletion, setPendingDeletion] = useState(
    /** @type {Record<string, any> | null} */ (null),
  );
  const [loadError, setLoadError] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState("");
  const [exportOk, setExportOk] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [note, setNote] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteOk, setDeleteOk] = useState("");
  const [deleteWarn, setDeleteWarn] = useState("");
  const [withdrawBusyId, setWithdrawBusyId] = useState("");
  const [withdrawError, setWithdrawError] = useState("");
  const [withdrawOk, setWithdrawOk] = useState("");

  const loadConsents = useCallback(async () => {
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/me/personal-data/consents`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoadError(true);
        return;
      }
      setConsents(Array.isArray(body?.consents) ? body.consents : []);
      setConsentNotice(
        typeof body?.notice === "string" ? body.notice : "",
      );
      setPendingDeletion(body?.pendingDeletionRequest || null);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (cancelled) return;
      await loadConsents();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadConsents]);

  async function downloadExport() {
    setExportBusy(true);
    setExportError("");
    setExportOk("");
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/me/personal-data/export.zip`,
        { cache: "no-store" },
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setExportError(
          typeof body?.error === "string"
            ? body.error
            : "Export impossible pour le moment.",
        );
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition") || "";
      const match = /filename="([^"]+)"/i.exec(cd);
      const filename = match?.[1] || "avote-mes-donnees.zip";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportOk("Téléchargement démarré.");
    } catch {
      setExportError("Export impossible pour le moment.");
    } finally {
      setExportBusy(false);
    }
  }

  async function withdrawConsent(consentId) {
    setWithdrawBusyId(consentId);
    setWithdrawError("");
    setWithdrawOk("");
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/me/personal-data/consents/${encodeURIComponent(consentId)}/withdraw`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setWithdrawError(
          typeof body?.error === "string"
            ? body.error
            : "Retrait impossible.",
        );
        return;
      }
      setWithdrawOk("Consentement retiré.");
      await loadConsents();
    } catch {
      setWithdrawError("Retrait impossible.");
    } finally {
      setWithdrawBusyId("");
    }
  }

  async function submitDeletion(e) {
    e.preventDefault();
    setDeleteBusy(true);
    setDeleteError("");
    setDeleteOk("");
    setDeleteWarn("");
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/me/personal-data/deletion-request`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            password,
            confirmPhrase,
            note,
          }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(
          typeof body?.error === "string"
            ? body.error
            : "Demande impossible.",
        );
        return;
      }
      setDeleteOk(
        typeof body?.message === "string"
          ? body.message
          : "Demande enregistrée.",
      );
      if (typeof body?.mailWarning === "string" && body.mailWarning) {
        setDeleteWarn(body.mailWarning);
      }
      setPassword("");
      setConfirmPhrase("");
      setNote("");
      setPendingDeletion(body?.request || null);
      await loadConsents();
    } catch {
      setDeleteError("Demande impossible pour le moment.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: "0.85rem" }}>
      <section style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Télécharger mes données</h2>
        <p style={{ ...MUTED, marginBottom: "0.75rem" }}>
          Téléchargez un fichier ZIP contenant les données personnelles de
          votre compte (informations, profils organisateurs, modèles, achats
          et activations, événements, favoris, organisateurs suivis,
          consentements). Les mots de passe, secrets, données de tiers et
          votes individuels des participants sont exclus.
        </p>
        <button
          type="button"
          data-testid="personal-data-export"
          disabled={exportBusy}
          onClick={downloadExport}
          style={BTN(exportBusy)}
        >
          {exportBusy ? "Préparation…" : "Télécharger mon export ZIP"}
        </button>
        {exportError ? (
          <p style={{ ...ERR, marginTop: "0.65rem" }}>{exportError}</p>
        ) : null}
        {exportOk ? (
          <p style={{ ...OK, marginTop: "0.65rem" }}>{exportOk}</p>
        ) : null}
      </section>

      <section style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Mes consentements</h2>
        {loadError ? (
          <p style={ERR}>Impossible de charger les consentements.</p>
        ) : consents.length === 0 ? (
          <p style={MUTED} data-testid="personal-data-consents-empty">
            {consentNotice ||
              "Aucun consentement personnel enregistré sur votre compte AVOTE pour le moment."}
          </p>
        ) : (
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: "none",
              display: "grid",
              gap: "0.55rem",
            }}
          >
            {consents.map((c) => (
              <li
                key={c.id}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.55rem",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0.65rem 0.75rem",
                  borderRadius: 10,
                  border: "1px solid #e2e8f0",
                  background: "#f8fafc",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 750, color: "#0f172a", fontSize: "0.86rem" }}>
                    {c.label || c.type || "Consentement"}
                  </div>
                  <div style={{ ...MUTED, marginTop: "0.15rem" }}>
                    Statut : {c.status || "—"}
                  </div>
                </div>
                {c.canWithdraw ? (
                  <button
                    type="button"
                    disabled={Boolean(withdrawBusyId)}
                    onClick={() => withdrawConsent(c.id)}
                    style={BTN(Boolean(withdrawBusyId), "secondary")}
                  >
                    {withdrawBusyId === c.id ? "Retrait…" : "Retirer"}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {withdrawError ? (
          <p style={{ ...ERR, marginTop: "0.65rem" }}>{withdrawError}</p>
        ) : null}
        {withdrawOk ? (
          <p style={{ ...OK, marginTop: "0.65rem" }}>{withdrawOk}</p>
        ) : null}
        <p style={{ ...MUTED, marginTop: "0.75rem" }}>
          Les consentements marketing éventuels donnés lors d’un événement
          s’exercent auprès de l’organisateur concerné. Voir la{" "}
          <Link
            href="/politique-de-confidentialite"
            style={{ color: "#6d28d9", fontWeight: 750 }}
          >
            politique de confidentialité
          </Link>
          .
        </p>
      </section>

      <section style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Supprimer mon compte</h2>
        <p style={{ ...MUTED, marginBottom: "0.65rem" }}>
          La suppression d’un compte est une demande sécurisée traitée{" "}
          <strong style={{ color: "#334155" }}>manuellement</strong> par
          l’équipe AVOTE (
          <a href="mailto:contact@avote.app" style={{ color: "#6d28d9", fontWeight: 750 }}>
            contact@avote.app
          </a>
          ). Aucune suppression automatique n’est effectuée depuis cette page.
        </p>
        <ul
          style={{
            margin: "0 0 0.85rem",
            paddingLeft: "1.1rem",
            color: "#475569",
            fontSize: "0.82rem",
            lineHeight: 1.5,
            fontWeight: 600,
          }}
        >
          <li>Vos événements et mini-sites associés pourront être retirés.</li>
          <li>Vos profils organisateurs publics pourront être retirés.</li>
          <li>
            Les activations non utilisées liées au compte pourront être
            perdues.
          </li>
          <li>
            Les factures et données nécessaires aux obligations légales
            comptables / fiscales sont conservées.
          </li>
        </ul>

        {pendingDeletion ? (
          <p
            style={{ ...WARN, marginBottom: "0.75rem" }}
            data-testid="personal-data-deletion-pending"
          >
            Une demande est déjà en cours (réf. {pendingDeletion.id}). Notre
            équipe la traitera manuellement.
          </p>
        ) : null}

        <form
          onSubmit={submitDeletion}
          style={{
            display: "grid",
            gap: "0.7rem",
            maxWidth: ADMIN_CONTENT_MAX_FORM_NARROW,
          }}
        >
          <label style={LABEL}>
            Mot de passe (confirmation d’identité)
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={INPUT}
              required
              data-testid="personal-data-deletion-password"
            />
          </label>
          <label style={LABEL}>
            Saisissez « supprimer mon compte » pour confirmer
            <input
              type="text"
              value={confirmPhrase}
              onChange={(e) => setConfirmPhrase(e.target.value)}
              style={INPUT}
              required
              data-testid="personal-data-deletion-phrase"
            />
          </label>
          <label style={LABEL}>
            Message facultatif
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              style={{ ...INPUT, minHeight: 84, resize: "vertical" }}
              maxLength={1000}
            />
          </label>
          <button
            type="submit"
            disabled={deleteBusy}
            data-testid="personal-data-deletion-submit"
            style={BTN(deleteBusy, "danger")}
          >
            {deleteBusy ? "Envoi…" : "Envoyer la demande de suppression"}
          </button>
          {deleteError ? <p style={ERR}>{deleteError}</p> : null}
          {deleteOk ? <p style={OK}>{deleteOk}</p> : null}
          {deleteWarn ? <p style={WARN}>{deleteWarn}</p> : null}
        </form>
      </section>

      <section style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Documents légaux</h2>
        <p style={MUTED}>
          Pour en savoir plus sur le traitement de vos données :{" "}
          <Link
            href="/politique-de-confidentialite"
            style={{ color: "#6d28d9", fontWeight: 750 }}
          >
            Politique de confidentialité
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
