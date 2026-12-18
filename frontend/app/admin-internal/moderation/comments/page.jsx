"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import {
  fetchModerationAvailability,
  fetchModerationComments,
  moderatePlatformComment,
} from "@/lib/internalModerationApi";
import {
  commentContextLabel,
  commentStatusLabel,
  moderationAuthorLabel,
} from "@/lib/exchangesStatus";

export default function AdminModerationCommentsPage() {
  const [available, setAvailable] = useState(/** @type {boolean | null} */ (null));
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    context: "",
    status: "",
    publicDisplayName: "",
    eventId: "",
    reported: false,
  });
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [busyId, setBusyId] = useState(/** @type {string | null} */ (null));
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setError(null);
    const avail = await fetchModerationAvailability();
    if (!avail.res.ok) {
      setError(avail.body?.error || "Accès refusé");
      setAvailable(false);
      return;
    }
    setAvailable(avail.body?.available === true);
    const { res, body } = await fetchModerationComments({
      page,
      limit: 20,
      context: filters.context || undefined,
      status: filters.status || undefined,
      publicDisplayName: filters.publicDisplayName || undefined,
      eventId: filters.eventId || undefined,
      reported: filters.reported ? "1" : undefined,
    });
    if (!res.ok) {
      setError(body?.error || `Erreur ${res.status}`);
      return;
    }
    setRows(Array.isArray(body.comments) ? body.comments : []);
    setTotal(Number(body.total) || 0);
  }, [page, filters]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(commentId, action) {
    if ((action === "HIDE" || action === "DELETE") && !reason.trim()) {
      setError("Motif requis pour cette action.");
      return;
    }
    if (!window.confirm(`Confirmer l’action ${action} ?`)) return;
    setBusyId(commentId);
    setError(null);
    try {
      const { res, body } = await moderatePlatformComment(commentId, action, {
        reason,
        notify: true,
      });
      if (!res.ok) {
        setError(body?.error || `Erreur ${res.status}`);
        return;
      }
      setReason("");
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
        <h1 style={{ margin: 0, fontSize: "1.25rem" }}>Commentaires</h1>
      </div>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
        <input
          placeholder="Événement (id)"
          value={filters.eventId}
          onChange={(e) => setFilters((f) => ({ ...f, eventId: e.target.value }))}
          style={inputStyle}
        />
        <select
          value={filters.context}
          onChange={(e) => setFilters((f) => ({ ...f, context: e.target.value }))}
          style={inputStyle}
        >
          <option value="">Contexte</option>
          <option value="EVENT">EVENT</option>
          <option value="ARTICLE">ARTICLE</option>
          <option value="PHOTO">PHOTO</option>
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
          style={inputStyle}
        >
          <option value="">Statut</option>
          {["PENDING", "PUBLISHED", "REJECTED", "HIDDEN", "DELETED"].map((s) => (
            <option key={s} value={s}>{commentStatusLabel(s)}</option>
          ))}
        </select>
        <input
          placeholder="Pseudonyme public"
          value={filters.publicDisplayName}
          onChange={(e) => setFilters((f) => ({ ...f, publicDisplayName: e.target.value }))}
          style={inputStyle}
        />
        <label style={{ fontSize: "0.82rem", display: "inline-flex", gap: "0.35rem", alignItems: "center" }}>
          <input
            type="checkbox"
            checked={filters.reported}
            onChange={(e) => {
              setPage(1);
              setFilters((f) => ({ ...f, reported: e.target.checked }));
            }}
          />
          Signalés seulement
        </label>
        <button type="button" onClick={() => { setPage(1); void load(); }} style={btnStyle}>
          Filtrer
        </button>
      </div>

      <label style={{ fontSize: "0.82rem", color: "#475569" }}>
        Motif (actions restrictives)
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          style={{ ...inputStyle, display: "block", width: "100%", maxWidth: "480px", marginTop: "0.25rem" }}
        />
      </label>

      <TableWrap>
        {rows.length === 0 ? (
          <EmptyState text="Aucun commentaire." />
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "820px" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Créé", "Contexte", "Statut", "Pseudo", "Extrait", "Signalements", "Actions"].map((h) => (
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td style={tdStyle}>{fmt(c.createdAt)}</td>
                  <td style={tdStyle}>{commentContextLabel(c.context)}</td>
                  <td style={tdStyle}>{commentStatusLabel(c.status)}</td>
                  <td style={tdStyle}>{moderationAuthorLabel(c)}</td>
                  <td style={{ ...tdStyle, maxWidth: "220px" }}>
                    {c.status === "DELETED" ? (c.placeholder || "—") : String(c.body || "").slice(0, 120)}
                  </td>
                  <td style={tdStyle}>{c.openReportsCount ?? 0}</td>
                  <td style={tdStyle}>
                    <div style={{ display: "flex", gap: "0.3rem", flexWrap: "wrap" }}>
                      {c.status === "PUBLISHED" ? (
                        <button type="button" disabled={busyId === c.id} onClick={() => void act(c.id, "HIDE")} style={btnStyle}>Masquer</button>
                      ) : null}
                      {c.status === "HIDDEN" || c.status === "REJECTED" || (c.status === "DELETED" && c.deletedBy && c.deletedBy !== "AUTHOR") ? (
                        <button type="button" disabled={busyId === c.id} onClick={() => void act(c.id, "RESTORE")} style={btnStyle}>Restaurer</button>
                      ) : null}
                      {c.status !== "DELETED" ? (
                        <button type="button" disabled={busyId === c.id} onClick={() => void act(c.id, "DELETE")} style={{ ...btnStyle, color: "#b91c1c" }}>Supprimer</button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableWrap>

      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
        <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} style={btnStyle}>Précédent</button>
        <span style={{ fontSize: "0.85rem", color: "#475569" }}>Page {page} — {total} au total</span>
        <button type="button" disabled={rows.length < 20} onClick={() => setPage((p) => p + 1)} style={btnStyle}>Suivant</button>
      </div>
    </div>
  );
}

const inputStyle = {
  padding: "0.35rem 0.5rem",
  border: "1px solid #cbd5e1",
  borderRadius: "7px",
  fontSize: "0.82rem",
};
const btnStyle = {
  padding: "0.35rem 0.55rem",
  border: "1px solid #e2e8f0",
  borderRadius: "7px",
  background: "#fff",
  cursor: "pointer",
  fontSize: "0.78rem",
};
const thStyle = {
  textAlign: "left",
  padding: "0.55rem",
  borderBottom: "1px solid #e2e8f0",
  fontSize: "0.75rem",
  color: "#475569",
};
const tdStyle = {
  padding: "0.55rem",
  borderBottom: "1px solid #f1f5f9",
  fontSize: "0.82rem",
  verticalAlign: "top",
};

function fmt(x) {
  try {
    return new Date(x).toLocaleString("fr-FR");
  } catch {
    return "—";
  }
}
