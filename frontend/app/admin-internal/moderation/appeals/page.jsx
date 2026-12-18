"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import {
  fetchModerationAvailability,
  fetchAppeals,
  reviewAppeal,
} from "@/lib/internalModerationApi";
import { appealStatusLabel } from "@/lib/exchangesStatus";

export default function AdminAppealsPage() {
  const [available, setAvailable] = useState(/** @type {boolean | null} */ (null));
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [note, setNote] = useState("");
  const [applyRemediation, setApplyRemediation] = useState(false);
  const [busyId, setBusyId] = useState(/** @type {string | null} */ (null));

  async function load() {
    const avail = await fetchModerationAvailability();
    if (!avail.res.ok) {
      setError(avail.body?.error || "Accès refusé");
      setAvailable(false);
      return;
    }
    setAvailable(avail.body?.available === true);
    const { res, body } = await fetchAppeals({ limit: 50 });
    if (!res.ok) {
      setError(body?.error || `Erreur ${res.status}`);
      return;
    }
    setRows(Array.isArray(body.appeals) ? body.appeals : []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function decide(id, status) {
    if (!note.trim()) {
      setError("Motivation de la décision finale requise.");
      return;
    }
    if (!window.confirm(`Confirmer ${status} ? Aucune restauration automatique.`)) return;
    setBusyId(id);
    setError(null);
    try {
      const { res, body } = await reviewAppeal(id, {
        status,
        finalDecisionNote: note,
        notify: true,
        applyRemediation: status === "OVERTURNED" ? applyRemediation : false,
      });
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setNote("");
      await load();
    } catch (e) {
      setError(e?.message || "Erreur");
    } finally {
      setBusyId(null);
    }
  }


  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "baseline", flexWrap: "wrap" }}>
        <Link href="/admin-internal/moderation" style={{ color: "#64748b", textDecoration: "none", fontWeight: 600 }}>
          ← Modération
        </Link>
        <h1 style={{ margin: 0, fontSize: "1.25rem" }}>Recours</h1>
      </div>
      <p style={{ margin: 0, fontSize: "0.85rem", color: "#64748b" }}>
        Examen humain. Confirmer, modifier ou annuler une décision n’efface pas l’historique.
        Un recours ne restaure pas automatiquement un commentaire ni ne lève une suspension.
      </p>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      <label style={{ fontSize: "0.82rem", color: "#475569" }}>
        Décision finale
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          style={{ display: "block", width: "100%", maxWidth: "560px", marginTop: "0.25rem", padding: "0.45rem", borderRadius: "8px", border: "1px solid #cbd5e1" }}
        />
      </label>
      <label style={{ fontSize: "0.82rem", display: "inline-flex", gap: "0.4rem", alignItems: "center", color: "#475569" }}>
        <input
          type="checkbox"
          checked={applyRemediation}
          onChange={(e) => setApplyRemediation(e.target.checked)}
        />
        Si infirmation (OVERTURNED) : exécuter explicitement la remediation (restauration / unsuspend / levée) — jamais automatique
      </label>
      <TableWrap>
        {rows.length === 0 ? (
          <EmptyState text="Aucun recours." />
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "860px" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Réf.", "Statut", "Décision liée", "Motif", "Actions"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.55rem", borderBottom: "1px solid #e2e8f0", fontSize: "0.75rem", color: "#475569" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td style={td}><code>{a.reference}</code></td>
                  <td style={td}>{appealStatusLabel(a.status)}</td>
                  <td style={td}>
                    {a.decision ? (
                      <span>
                        <code>{a.decision.reference}</code>
                        <br />
                        {a.decision.nature} — {String(a.decision.reason || "").slice(0, 80)}
                      </span>
                    ) : "—"}
                  </td>
                  <td style={{ ...td, maxWidth: "220px" }}>{String(a.motive || "").slice(0, 160)}</td>
                  <td style={td}>
                    <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap" }}>
                      <button type="button" disabled={busyId === a.id} onClick={() => void decide(a.id, "UNDER_REVIEW")} style={btn}>Examen</button>
                      <button type="button" disabled={busyId === a.id} onClick={() => void decide(a.id, "UPHELD")} style={btn}>Confirmer</button>
                      <button type="button" disabled={busyId === a.id} onClick={() => void decide(a.id, "OVERTURNED")} style={btn}>Infirmer</button>
                      <button type="button" disabled={busyId === a.id} onClick={() => void decide(a.id, "CLOSED")} style={btn}>Clôturer</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableWrap>
    </div>
  );
}

const td = { padding: "0.55rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.82rem", verticalAlign: "top" };
const btn = { padding: "0.32rem 0.5rem", border: "1px solid #e2e8f0", borderRadius: "7px", background: "#fff", cursor: "pointer", fontSize: "0.75rem" };
