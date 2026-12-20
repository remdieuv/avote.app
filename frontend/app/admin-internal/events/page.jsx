"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import {
  CLASSIFICATION_OPTIONS,
  ClassificationBadge,
  ClassificationBulkBar,
  ClassificationFilter,
  classificationLabel,
} from "@/components/internal-admin/InternalAdminClassification";

function fmtDate(x) {
  try {
    return new Date(x).toLocaleString("fr-FR");
  } catch {
    return "-";
  }
}

export default function AdminInternalEventsPage() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [selected, setSelected] = useState([]);
  const [bulkClassification, setBulkClassification] = useState("REAL");
  const [bulkReason, setBulkReason] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [busyEventId, setBusyEventId] = useState(null);

  async function load(nextFilter = filter) {
    setLoading(true);
    setError(null);
    try {
      const query = nextFilter && nextFilter !== "ALL" ? `?classification=${encodeURIComponent(nextFilter)}` : "";
      const res = await adminFetch(`${apiBaseBrowser()}/internal/events${query}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      setRows(Array.isArray(body?.events) ? body.events : []);
      setSelected([]);
    } catch (e) {
      setError(e?.message || "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(filter);
  }, [filter]);

  async function updateClassification(eventId, classification) {
    const reason = window.prompt("Motif de la classification");
    if (!reason || reason.trim().length < 3) return;
    const confirmed = window.confirm(
      `Confirmer la classification « ${classificationLabel(classification)} » pour cet événement ?`,
    );
    if (!confirmed) return;
    setBusyEventId(eventId);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/internal/events/${encodeURIComponent(eventId)}/classification`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classification, confirm: true, reason: reason.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      setNotice(
        body.updated
          ? "Classification enregistrée."
          : "Aucune modification : la classification était déjà celle demandée.",
      );
      await load(filter);
    } catch (e) {
      setError(e?.message || "Classification impossible");
    } finally {
      setBusyEventId(null);
    }
  }

  async function applyBulk() {
    if (selected.length === 0) return;
    if (bulkReason.trim().length < 3) {
      setError("Motif obligatoire.");
      return;
    }
    const confirmed = window.confirm(
      `Confirmer la classification « ${classificationLabel(bulkClassification)} » pour ${selected.length} événement${selected.length > 1 ? "s" : ""} ?`,
    );
    if (!confirmed) return;
    setBulkBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/internal/events/classification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: selected,
          classification: bulkClassification,
          confirm: true,
          reason: bulkReason.trim(),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      setNotice(
        `${body.updated || 0} événement${(body.updated || 0) > 1 ? "s" : ""} modifié${(body.updated || 0) > 1 ? "s" : ""}, ${body.unchanged || 0} déjà à cette classification.`,
      );
      setBulkReason("");
      await load(filter);
    } catch (e) {
      setError(e?.message || "Classification groupée impossible");
    } finally {
      setBulkBusy(false);
    }
  }

  const allSelected = rows.length > 0 && selected.length === rows.length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
      <h1 style={{ margin: 0, fontSize: "1.35rem", color: "#0f172a" }}>Événements (globaux)</h1>
      <ClassificationFilter value={filter} onChange={setFilter} disabled={loading || bulkBusy} />
      <ClassificationBulkBar
        selectedCount={selected.length}
        noun="événement"
        classification={bulkClassification}
        reason={bulkReason}
        busy={bulkBusy}
        onClassification={setBulkClassification}
        onReason={setBulkReason}
        onApply={() => void applyBulk()}
      />
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      {notice ? <p style={{ margin: 0, color: "#166534" }}>{notice}</p> : null}
      <TableWrap>
        {loading ? (
          <EmptyState text="Chargement des événements…" />
        ) : rows.length === 0 ? (
          <EmptyState text="Aucun événement trouvé." />
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "1100px" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                <th style={{ textAlign: "left", padding: "0.62rem", borderBottom: "1px solid #e2e8f0" }}>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    aria-label="Sélectionner les événements affichés"
                    onChange={(event) => setSelected(event.target.checked ? rows.map((row) => row.id) : [])}
                  />
                </th>
                {["Titre", "Propriétaire", "Statut", "Live", "Classification", "Créé le", "Sondages", "Leads", "Action"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.62rem", borderBottom: "1px solid #e2e8f0", fontSize: "0.78rem", color: "#475569" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>
                    <input
                      type="checkbox"
                      checked={selected.includes(e.id)}
                      aria-label={`Sélectionner ${e.title}`}
                      onChange={(event) =>
                        setSelected((prev) =>
                          event.target.checked ? [...prev, e.id] : prev.filter((id) => id !== e.id),
                        )
                      }
                    />
                  </td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.9rem" }}>{e.title}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.85rem" }}>{e.ownerEmail}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.85rem" }}>{e.status}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.85rem" }}>{e.liveState}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>
                    <ClassificationBadge value={e.classification} />
                  </td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.85rem" }}>{fmtDate(e.createdAt)}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.85rem" }}>{e.pollCount}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.85rem" }}>{e.leadCount}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.82rem" }}>
                    <div style={{ display: "grid", gap: "0.35rem" }}>
                      <select
                        value={e.classification || "UNCLASSIFIED"}
                        disabled={busyEventId === e.id || bulkBusy}
                        aria-label={`Classification de ${e.title}`}
                        onChange={(event) => void updateClassification(e.id, event.target.value)}
                        style={{ padding: "0.33rem 0.4rem", border: "1px solid #cbd5e1", borderRadius: "7px", fontSize: "0.8rem" }}
                      >
                        {CLASSIFICATION_OPTIONS.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                      <Link href={`/admin-internal/events/${encodeURIComponent(e.id)}`} style={{ color: "#1d4ed8", textDecoration: "none" }}>
                        Ouvrir
                      </Link>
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
