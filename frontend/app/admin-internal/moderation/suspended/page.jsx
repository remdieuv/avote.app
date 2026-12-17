"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import {
  fetchModerationAvailability,
  fetchSuspendedUsers,
  unsuspendContributions,
  suspendContributions,
} from "@/lib/internalModerationApi";

export default function AdminSuspendedPage() {
  const [available, setAvailable] = useState(/** @type {boolean | null} */ (null));
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");
  const [busyId, setBusyId] = useState(/** @type {string | null} */ (null));

  async function load() {
    const avail = await fetchModerationAvailability();
    if (!avail.res.ok || avail.body?.available !== true) {
      setAvailable(false);
      return;
    }
    setAvailable(true);
    const { res, body } = await fetchSuspendedUsers({ limit: 50 });
    if (!res.ok) {
      setError(body?.error || `Erreur ${res.status}`);
      return;
    }
    setRows(Array.isArray(body.users) ? body.users : []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function suspend() {
    if (!userId.trim() || !reason.trim()) {
      setError("Identifiant interne du compte et motif requis (jamais le seul pseudo).");
      return;
    }
    if (!window.confirm("Confirmer la suspension globale des contributions ?")) return;
    setBusyId(userId);
    setError(null);
    try {
      const { res, body } = await suspendContributions(userId.trim(), { reason, notify: true });
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setUserId("");
      setReason("");
      await load();
    } catch (e) {
      setError(e?.message || "Erreur");
    } finally {
      setBusyId(null);
    }
  }

  async function lift(id) {
    if (!window.confirm("Rétablir les droits de contribution ? (ne lève pas les blocages événement)")) return;
    setBusyId(id);
    setError(null);
    try {
      const { res, body } = await unsuspendContributions(id, {
        reason: "Rétablissement des droits de contribution",
        notify: true,
      });
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      await load();
    } catch (e) {
      setError(e?.message || "Erreur");
    } finally {
      setBusyId(null);
    }
  }

  if (available === false) {
    return <EmptyState text="Modération indisponible (verrou échanges OFF)." />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "baseline", flexWrap: "wrap" }}>
        <Link href="/admin-internal/moderation" style={{ color: "#64748b", textDecoration: "none", fontWeight: 600 }}>
          ← Modération
        </Link>
        <h1 style={{ margin: 0, fontSize: "1.25rem" }}>Suspensions de contributions</h1>
      </div>
      <p style={{ margin: 0, fontSize: "0.85rem", color: "#64748b" }}>
        Suspension plateforme des commentaires uniquement — connexion, votes, sondages, quiz, suppression de ses propres contributions et droits RGPD préservés.
      </p>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}

      <section style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "0.85rem 1rem", display: "grid", gap: "0.5rem", maxWidth: "560px" }}>
        <strong style={{ fontSize: "0.9rem" }}>Suspendre (par identifiant interne)</strong>
        <input
          placeholder="userId"
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          style={{ padding: "0.4rem", borderRadius: "7px", border: "1px solid #cbd5e1" }}
        />
        <input
          placeholder="Motif"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          style={{ padding: "0.4rem", borderRadius: "7px", border: "1px solid #cbd5e1" }}
        />
        <button type="button" onClick={() => void suspend()} disabled={Boolean(busyId)} style={{ padding: "0.45rem 0.7rem", borderRadius: "8px", border: "1px solid #fecaca", background: "#fff", color: "#b91c1c", cursor: "pointer", width: "fit-content" }}>
          Suspendre
        </button>
      </section>

      <TableWrap>
        {rows.length === 0 ? (
          <EmptyState text="Aucun compte suspendu." />
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "720px" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Compte", "Pseudo public", "Depuis", "Motif", "Action"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.55rem", borderBottom: "1px solid #e2e8f0", fontSize: "0.75rem", color: "#475569" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td style={td}>
                    <div>{u.email}</div>
                    <code style={{ fontSize: "0.72rem", color: "#64748b" }}>{u.id}</code>
                  </td>
                  <td style={td}>{u.publicDisplayName || "—"}</td>
                  <td style={td}>{fmt(u.contributionsSuspendedAt)}</td>
                  <td style={td}>{u.suspensionReason || "—"}</td>
                  <td style={td}>
                    <button type="button" disabled={busyId === u.id} onClick={() => void lift(u.id)} style={{ padding: "0.32rem 0.5rem", border: "1px solid #e2e8f0", borderRadius: "7px", background: "#fff", cursor: "pointer", fontSize: "0.75rem" }}>
                      Rétablir
                    </button>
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
function fmt(x) {
  try {
    return new Date(x).toLocaleString("fr-FR");
  } catch {
    return "—";
  }
}
