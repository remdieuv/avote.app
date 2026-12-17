"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import {
  fetchModerationAvailability,
  fetchOrdinaryReports,
} from "@/lib/internalModerationApi";

export default function AdminModerationReportsPage() {
  const [available, setAvailable] = useState(/** @type {boolean | null} */ (null));
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("OPEN");
  const [error, setError] = useState(/** @type {string | null} */ (null));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const avail = await fetchModerationAvailability();
      if (cancelled) return;
      if (!avail.res.ok || avail.body?.available !== true) {
        setAvailable(false);
        return;
      }
      setAvailable(true);
      const { res, body } = await fetchOrdinaryReports({ status, limit: 50 });
      if (cancelled) return;
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setRows(Array.isArray(body.reports) ? body.reports : []);
    })();
    return () => {
      cancelled = true;
    };
  }, [status]);

  if (available === false) {
    return <EmptyState text="Modération indisponible (verrou échanges OFF)." />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "baseline", flexWrap: "wrap" }}>
        <Link href="/admin-internal/moderation" style={{ color: "#64748b", textDecoration: "none", fontWeight: 600 }}>
          ← Modération
        </Link>
        <h1 style={{ margin: 0, fontSize: "1.25rem" }}>Signalements ordinaires</h1>
      </div>
      <p style={{ margin: 0, fontSize: "0.85rem", color: "#64748b" }}>
        Réutilise EventCommentReport. Le déclarant reste confidentiel. Un signalement traité n’implique pas de sanction automatique.
      </p>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ maxWidth: "200px", padding: "0.35rem", borderRadius: "7px", border: "1px solid #cbd5e1" }}>
        <option value="OPEN">OPEN</option>
        <option value="REVIEWED">REVIEWED</option>
        <option value="DISMISSED">DISMISSED</option>
      </select>
      <TableWrap>
        {rows.length === 0 ? (
          <EmptyState text="Aucun signalement." />
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "720px" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Date", "Statut", "Motif", "Commentaire", "Déclarant"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.55rem", borderBottom: "1px solid #e2e8f0", fontSize: "0.75rem", color: "#475569" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={td}>{fmt(r.createdAt)}</td>
                  <td style={td}>{r.status}</td>
                  <td style={td}>{r.reason}</td>
                  <td style={td}>
                    {r.comment ? (
                      <span>
                        {r.comment.status} / {r.comment.context}
                        <br />
                        <span style={{ color: "#64748b" }}>{String(r.comment.body || "").slice(0, 100) || "—"}</span>
                        <br />
                        <Link href={`/admin-internal/moderation/comments?eventId=${encodeURIComponent(r.comment.eventId || "")}`} style={{ fontSize: "0.78rem" }}>
                          Voir fil
                        </Link>
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td style={td}>{r.hasReporter ? "Compte (confidentiel)" : "—"}</td>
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
