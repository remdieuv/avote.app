"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import {
  fetchModerationAvailability,
  fetchOrdinaryReports,
  fetchContributionReports,
  hideContributionAdmin,
  hideWordTermAdmin,
} from "@/lib/internalModerationApi";
import { commentStatusLabel, reportStatusLabel } from "@/lib/exchangesStatus";

export default function AdminModerationReportsPage() {
  const [available, setAvailable] = useState(/** @type {boolean | null} */ (null));
  const [rows, setRows] = useState([]);
  const [contributionReports, setContributionReports] = useState([]);
  const [status, setStatus] = useState("OPEN");
  const [error, setError] = useState(/** @type {string | null} */ (null));

  async function hideContribution(report) {
    const reason = window.prompt("Motif de masquage");
    if (!reason || reason.trim().length < 3) return;
    const { res, body } = await hideContributionAdmin(report.contributionId, {
      reason: reason.trim(),
    });
    if (!res.ok) setError(body?.error || `Erreur ${res.status}`);
  }

  async function hideTerm(report) {
    const reason = window.prompt("Motif de masquage");
    if (!reason || reason.trim().length < 3) return;
    const { res, body } = await hideWordTermAdmin({
      pollId: report.pollId,
      term: report.normalizedTerm,
      reason: reason.trim(),
    });
    if (!res.ok) setError(body?.error || `Erreur ${res.status}`);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const avail = await fetchModerationAvailability();
      if (cancelled) return;
      if (!avail.res.ok) {
        setAvailable(false);
        return;
      }
      setAvailable(avail.body?.available === true);
      const { res, body } = await fetchOrdinaryReports({ status, limit: 50 });
      if (cancelled) return;
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setRows(Array.isArray(body.reports) ? body.reports : []);
      const extra = await fetchContributionReports({ status });
      if (cancelled) return;
      setContributionReports(Array.isArray(extra.body?.reports) ? extra.body.reports : []);
    })();
    return () => {
      cancelled = true;
    };
  }, [status]);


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
        <option value="OPEN">Ouvert</option>
        <option value="REVIEWED">Traité</option>
        <option value="DISMISSED">Ignoré</option>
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
                  <td style={td}>{reportStatusLabel(r.status)}</td>
                  <td style={td}>{r.reason}</td>
                  <td style={td}>
                    {r.comment ? (
                      <span>
                        {commentStatusLabel(r.comment.status)}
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
      <h2 style={{ margin: "0.4rem 0 0", fontSize: "1rem" }}>Contributions publiques signalées</h2>
      {contributionReports.length === 0 ? (
        <p style={{ margin: 0, color: "#64748b" }}>Aucun signalement de contribution publique.</p>
      ) : (
        <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
          {contributionReports.map((report) => (
            <li key={report.id}>
              {report.question} — {report.text} — {report.reason}{" "}
              {report.eventId ? (
                <Link href={`/admin-internal/events/${encodeURIComponent(report.eventId)}`}>
                  événement
                </Link>
              ) : null}{" "}
              {report.contributionId ? (
                <button
                  type="button"
                  onClick={() => void hideContribution(report)}
                  style={{ marginLeft: "0.35rem" }}
                >
                  Masquer
                </button>
              ) : null}
              {report.normalizedTerm && report.pollId ? (
                <button
                  type="button"
                  onClick={() => void hideTerm(report)}
                  style={{ marginLeft: "0.35rem" }}
                >
                  Masquer le terme
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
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
