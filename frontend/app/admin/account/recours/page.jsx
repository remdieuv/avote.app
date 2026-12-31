"use client";

import { useEffect, useState } from "react";
import { AccountShell } from "@/components/account/AccountShell";
import { appealStatusLabel } from "@/lib/exchangesStatus";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * EE.5 — parcours minimal de recours (personne concernée authentifiée).
 * Accessible depuis l’espace participant et l’espace organisateur.
 * Déclarants externes sans compte : hors parcours
 * Les déclarants sans compte ne disposent pas de ce parcours.
 */
export default function AccountRecoursPage() {
  const [decisions, setDecisions] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [motive, setMotive] = useState("");
  const [selectedDecisionId, setSelectedDecisionId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(/** @type {string | null} */ (null));

  async function load() {
    setError(null);
    const [dRes, aRes] = await Promise.all([
      adminFetch(`${apiBaseBrowser()}/me/moderation-decisions`),
      adminFetch(`${apiBaseBrowser()}/me/moderation-appeals`),
    ]);
    const dBody = await dRes.json().catch(() => ({}));
    const aBody = await aRes.json().catch(() => ({}));
    if (!dRes.ok) {
      setError(dBody?.error || `Erreur décisions ${dRes.status}`);
      return;
    }
    if (!aRes.ok) {
      setError(aBody?.error || `Erreur recours ${aRes.status}`);
      return;
    }
    setDecisions(Array.isArray(dBody.decisions) ? dBody.decisions : []);
    setAppeals(Array.isArray(aBody.appeals) ? aBody.appeals : []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function submitAppeal(e) {
    e.preventDefault();
    if (!selectedDecisionId || motive.trim().length < 10) {
      setError("Sélectionnez une décision et précisez un motif (10 caractères min.).");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/me/moderation-appeals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decisionId: selectedDecisionId,
          motive,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setMessage(
        body.alreadyOpen
          ? "Un recours est déjà ouvert sur cette décision."
          : `Recours déposé (${body.appeal?.reference || "ok"}). Aucune restauration automatique.`,
      );
      setMotive("");
      await load();
    } catch {
      setError("Erreur réseau.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountShell
      title="Recours de modération"
      subtitle="Contester une décision de modération vous concernant. Identification sécurisée via votre compte AVOTE."
    >
      <div style={{ display: "grid", gap: "1rem", maxWidth: "720px" }}>
        <p style={{ margin: 0, fontSize: "0.88rem", color: "#64748b", lineHeight: 1.5 }}>
          Un recours ne restaure pas automatiquement un commentaire ni ne lève une suspension.
          Vous pouvez aussi écrire à contact@avote.app et exercer les recours légaux.
          Les déclarants externes sans compte AVOTE ne disposent pas de ce parcours compte
          (limite actuelle — hors messagerie généraliste / V1B).
        </p>
        {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
        {message ? <p style={{ margin: 0, color: "#065f46" }}>{message}</p> : null}

        <section style={card}>
          <h2 style={h2}>Décisions me concernant</h2>
          {decisions.length === 0 ? (
            <p style={muted}>Aucune décision enregistrée pour votre compte.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "1.1rem", display: "grid", gap: "0.55rem" }}>
              {decisions.map((d) => (
                <li key={d.id} style={{ fontSize: "0.88rem", color: "#334155" }}>
                  <code>{d.reference}</code> — {d.nature} — {d.authority}
                  <br />
                  <span style={{ color: "#64748b" }}>{String(d.reason || "").slice(0, 160)}</span>
                  <br />
                  <button
                    type="button"
                    onClick={() => setSelectedDecisionId(d.id)}
                    style={btn}
                  >
                    Contester
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section style={card}>
          <h2 style={h2}>Déposer un recours</h2>
          <form onSubmit={(e) => void submitAppeal(e)} style={{ display: "grid", gap: "0.55rem" }}>
            <label style={label}>
              Décision
              <select
                value={selectedDecisionId}
                onChange={(e) => setSelectedDecisionId(e.target.value)}
                style={input}
                required
              >
                <option value="">Choisir…</option>
                {decisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.reference} — {d.nature}
                  </option>
                ))}
              </select>
            </label>
            <label style={label}>
              Motif de contestation
              <textarea
                value={motive}
                onChange={(e) => setMotive(e.target.value)}
                rows={4}
                required
                style={input}
              />
            </label>
            <button type="submit" disabled={busy} style={{ ...btn, width: "fit-content", fontWeight: 700 }}>
              {busy ? "Envoi…" : "Déposer le recours"}
            </button>
          </form>
        </section>

        <section style={card}>
          <h2 style={h2}>Mes recours</h2>
          {appeals.length === 0 ? (
            <p style={muted}>Aucun recours déposé.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "1.1rem", display: "grid", gap: "0.45rem" }}>
              {appeals.map((a) => (
                <li key={a.id} style={{ fontSize: "0.88rem" }}>
                  <code>{a.reference}</code> — {appealStatusLabel(a.status)}
                  {a.finalDecisionNote ? (
                    <>
                      <br />
                      <span style={{ color: "#64748b" }}>
                        Décision finale : {String(a.finalDecisionNote).slice(0, 200)}
                      </span>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AccountShell>
  );
}

const card = {
  background: "#fff",
  border: "1px solid #e2e8f0",
  borderRadius: "12px",
  padding: "0.9rem 1rem",
};
const h2 = { margin: "0 0 0.55rem", fontSize: "1rem", color: "#0f172a" };
const muted = { margin: 0, color: "#64748b", fontSize: "0.88rem" };
const label = { display: "grid", gap: "0.25rem", fontSize: "0.82rem", color: "#475569" };
const input = {
  padding: "0.45rem 0.55rem",
  borderRadius: "8px",
  border: "1px solid #cbd5e1",
  fontSize: "0.9rem",
};
const btn = {
  marginTop: "0.25rem",
  padding: "0.35rem 0.6rem",
  borderRadius: "8px",
  border: "1px solid #e2e8f0",
  background: "#fff",
  cursor: "pointer",
  fontSize: "0.8rem",
};
