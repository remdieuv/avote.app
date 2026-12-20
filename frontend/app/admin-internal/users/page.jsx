"use client";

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

export default function AdminInternalUsersPage() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState(null);
  const [filter, setFilter] = useState("ALL");
  const [selected, setSelected] = useState([]);
  const [bulkClassification, setBulkClassification] = useState("REAL");
  const [bulkReason, setBulkReason] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  async function load(nextFilter = filter) {
    setLoading(true);
    setError(null);
    try {
      const query = nextFilter && nextFilter !== "ALL" ? `?classification=${encodeURIComponent(nextFilter)}` : "";
      const res = await adminFetch(`${apiBaseBrowser()}/internal/users${query}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      setRows(Array.isArray(body?.users) ? body.users : []);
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

  async function updateRole(userId, role) {
    const reason = window.prompt("Motif du changement de rôle");
    if (!reason || !reason.trim()) return;
    const password = window.prompt("Mot de passe administrateur pour confirmer");
    if (!password) return;
    setBusyUserId(userId);
    setError(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/internal/users/${encodeURIComponent(userId)}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, confirm: true, reason: reason.trim(), password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      setRows((prev) => prev.map((u) => (u.id === userId ? { ...u, role: body?.user?.role || role } : u)));
    } catch (e) {
      setError(e?.message || "Mise à jour impossible");
    } finally {
      setBusyUserId(null);
    }
  }

  async function updateClassification(userId, classification) {
    const reason = window.prompt("Motif de la classification");
    if (!reason || reason.trim().length < 3) return;
    const confirmed = window.confirm(
      `Confirmer la classification « ${classificationLabel(classification)} » pour cet utilisateur ?`,
    );
    if (!confirmed) return;
    setBusyUserId(userId);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/internal/users/${encodeURIComponent(userId)}/classification`, {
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
      setBusyUserId(null);
    }
  }

  async function applyBulk() {
    if (selected.length === 0) return;
    if (bulkReason.trim().length < 3) {
      setError("Motif obligatoire.");
      return;
    }
    const confirmed = window.confirm(
      `Confirmer la classification « ${classificationLabel(bulkClassification)} » pour ${selected.length} utilisateur${selected.length > 1 ? "s" : ""} ?`,
    );
    if (!confirmed) return;
    setBulkBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/internal/users/classification`, {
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
        `${body.updated || 0} utilisateur${(body.updated || 0) > 1 ? "s" : ""} modifié${(body.updated || 0) > 1 ? "s" : ""}, ${body.unchanged || 0} déjà à cette classification.`,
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
      <h1 style={{ margin: 0, fontSize: "1.35rem", color: "#0f172a" }}>Utilisateurs</h1>
      <ClassificationFilter value={filter} onChange={setFilter} disabled={loading || bulkBusy} />
      <ClassificationBulkBar
        selectedCount={selected.length}
        noun="utilisateur"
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
          <EmptyState text="Chargement des utilisateurs…" />
        ) : rows.length === 0 ? (
          <EmptyState text="Aucun utilisateur trouvé." />
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "860px" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                <th style={{ textAlign: "left", padding: "0.62rem", borderBottom: "1px solid #e2e8f0" }}>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    aria-label="Sélectionner les utilisateurs affichés"
                    onChange={(event) => setSelected(event.target.checked ? rows.map((row) => row.id) : [])}
                  />
                </th>
                {["Email", "Rôle", "Classification", "Créé le", "Événements", "Action"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.62rem", borderBottom: "1px solid #e2e8f0", fontSize: "0.78rem", color: "#475569" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>
                    <input
                      type="checkbox"
                      checked={selected.includes(u.id)}
                      aria-label={`Sélectionner ${u.email}`}
                      onChange={(event) =>
                        setSelected((prev) =>
                          event.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id),
                        )
                      }
                    />
                  </td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.9rem" }}>{u.email}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>
                    <span style={{ fontSize: "0.75rem", padding: "0.18rem 0.45rem", borderRadius: "999px", border: `1px solid ${u.role === "ADMIN" ? "#bfdbfe" : "#e2e8f0"}`, background: u.role === "ADMIN" ? "#eff6ff" : "#fff", color: u.role === "ADMIN" ? "#1e40af" : "#475569" }}>
                      {u.role}
                    </span>
                  </td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>
                    <ClassificationBadge value={u.classification} />
                  </td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.85rem", color: "#334155" }}>{fmtDate(u.createdAt)}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.85rem", color: "#334155" }}>{u.eventCount}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>
                    <div style={{ display: "grid", gap: "0.35rem" }}>
                      <select
                        value={u.role}
                        disabled={busyUserId === u.id || bulkBusy}
                        onChange={(e) => void updateRole(u.id, e.target.value)}
                        style={{ padding: "0.33rem 0.4rem", border: "1px solid #cbd5e1", borderRadius: "7px", fontSize: "0.8rem" }}
                      >
                        <option value="USER">USER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                      <select
                        value={u.classification || "UNCLASSIFIED"}
                        disabled={busyUserId === u.id || bulkBusy}
                        aria-label={`Classification de ${u.email}`}
                        onChange={(e) => void updateClassification(u.id, e.target.value)}
                        style={{ padding: "0.33rem 0.4rem", border: "1px solid #cbd5e1", borderRadius: "7px", fontSize: "0.8rem" }}
                      >
                        {CLASSIFICATION_OPTIONS.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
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
