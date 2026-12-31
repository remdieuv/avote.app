"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import {
  fetchModerationAvailability,
  fetchIllicitReports,
  updateIllicitReport,
  unpublishEventAdmin,
} from "@/lib/internalModerationApi";
import { moderatePlatformComment } from "@/lib/internalModerationApi";
import { illicitStatusLabel } from "@/lib/exchangesStatus";

export default function AdminIllicitReportsPage() {
  const [available, setAvailable] = useState(/** @type {boolean | null} */ (null));
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [notes, setNotes] = useState("");
  const [busyId, setBusyId] = useState(/** @type {string | null} */ (null));

  async function load() {
    const avail = await fetchModerationAvailability();
    if (!avail.res.ok) {
      setError(avail.body?.error || "Accès refusé");
      setAvailable(false);
      return;
    }
    setAvailable(avail.body?.available === true);
    const { res, body } = await fetchIllicitReports({
      status: status || undefined,
      limit: 50,
    });
    if (!res.ok) {
      setError(body?.error || `Erreur ${res.status}`);
      return;
    }
    setRows(Array.isArray(body.reports) ? body.reports : []);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function setReportStatus(id, next) {
    if ((next === "DECIDED" || next === "CLOSED") && !notes.trim()) {
      setError("Notes de décision requises.");
      return;
    }
    if (!window.confirm(`Passer le dossier en ${next} ?`)) return;
    setBusyId(id);
    setError(null);
    try {
      const { res, body } = await updateIllicitReport(id, {
        status: next,
        decisionNotes: notes,
        notify: true,
      });
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setNotes("");
      await load();
    } catch (e) {
      setError(e?.message || "Erreur");
    } finally {
      setBusyId(null);
    }
  }

  async function unpublishFromReport(report) {
    const reason = window.prompt("Motif de dépublication");
    if (!reason || reason.trim().length < 3) return;
    if (!window.confirm("Dépublier cet événement (privé + mini-site désactivé) ?")) return;
    setBusyId(report.id);
    setError(null);
    try {
      const { res, body } = await unpublishEventAdmin(report.eventId, {
        reason: reason.trim(),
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

  async function hideCommentFromReport(report) {
    const reason = window.prompt("Motif de masquage");
    if (!reason || reason.trim().length < 3) return;
    if (!window.confirm("Masquer ce commentaire ?")) return;
    setBusyId(report.id);
    setError(null);
    try {
      const { res, body } = await moderatePlatformComment(report.comment.id, "HIDE", {
        reason: reason.trim(),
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

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "baseline", flexWrap: "wrap" }}>
        <Link href="/admin-internal/moderation" style={{ color: "#64748b", textDecoration: "none", fontWeight: 600 }}>
          ← Modération
        </Link>
        <h1 style={{ margin: 0, fontSize: "1.25rem" }}>Contenus potentiellement illicites</h1>
      </div>
      <p style={{ margin: 0, fontSize: "0.85rem", color: "#64748b" }}>
        File dédiée, distincte des signalements ordinaires. Aucune suppression automatique à la réception.
        Pas de qualification juridique définitive du contenu.
      </p>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ maxWidth: "220px", padding: "0.35rem", borderRadius: "7px", border: "1px solid #cbd5e1" }}>
        <option value="">Tous statuts</option>
        {["RECEIVED", "UNDER_REVIEW", "DECIDED", "CLOSED"].map((s) => (
          <option key={s} value={s}>{illicitStatusLabel(s)}</option>
        ))}
      </select>
      <label style={{ fontSize: "0.82rem", color: "#475569" }}>
        Notes de décision
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          style={{ display: "block", width: "100%", maxWidth: "560px", marginTop: "0.25rem", padding: "0.45rem", borderRadius: "8px", border: "1px solid #cbd5e1" }}
        />
      </label>
      <TableWrap>
        {rows.length === 0 ? (
          <EmptyState text="Aucun dossier." />
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "860px" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Réf.", "Statut", "Reçu", "Cible", "Explication", "Contact", "Actions"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.55rem", borderBottom: "1px solid #e2e8f0", fontSize: "0.75rem", color: "#475569" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={td}><code>{r.reference}</code></td>
                  <td style={td}>{illicitStatusLabel(r.status)}</td>
                  <td style={td}>{fmt(r.createdAt)}</td>
                  <td style={{ ...td, maxWidth: "240px" }}>
                    {r.contentLocator ? <div>Lieu : {r.contentLocator}</div> : null}
                    {r.eventId ? (
                      <div>
                        Événement :{" "}
                        <Link href={`/admin-internal/events/${encodeURIComponent(r.eventId)}`}>
                          {r.eventId}
                        </Link>
                      </div>
                    ) : null}
                    {r.comment?.id || r.commentId ? (
                      <div>
                        Commentaire :{" "}
                        <Link href={`/admin-internal/moderation/comments?eventId=${encodeURIComponent(r.eventId || r.comment?.eventId || "")}`}>
                          {r.comment?.id || r.commentId}
                        </Link>
                      </div>
                    ) : null}
                    {!r.contentLocator && !r.eventId && !r.comment?.id ? "—" : null}
                  </td>
                  <td style={{ ...td, maxWidth: "280px" }}>{String(r.explanation || "").slice(0, 180)}</td>
                  <td style={td}>{r.contact?.hint || (r.contact?.hasContact ? "oui" : "—")}</td>
                  <td style={td}>
                    <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap" }}>
                      <button type="button" disabled={busyId === r.id} onClick={() => void setReportStatus(r.id, "UNDER_REVIEW")} style={btn}>Examen</button>
                      <button type="button" disabled={busyId === r.id} onClick={() => void setReportStatus(r.id, "DECIDED")} style={btn}>Décision</button>
                      <button type="button" disabled={busyId === r.id} onClick={() => void setReportStatus(r.id, "CLOSED")} style={btn}>Clôturer</button>
                      {r.eventId ? (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => void unpublishFromReport(r)}
                          style={btn}
                        >
                          Dépublier
                        </button>
                      ) : null}
                      {r.comment?.id ? (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => void hideCommentFromReport(r)}
                          style={btn}
                        >
                          Masquer le commentaire
                        </button>
                      ) : null}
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
function fmt(x) {
  try {
    return new Date(x).toLocaleString("fr-FR");
  } catch {
    return "—";
  }
}
