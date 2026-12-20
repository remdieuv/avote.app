"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import {
  CLASSIFICATION_OPTIONS,
  ClassificationBadge,
  ClassificationBulkBar,
  classificationLabel,
} from "@/components/internal-admin/InternalAdminClassification";
import {
  DirectoryHeader,
  Field,
  FilterBar,
  PaginationBar,
  StatusBadge,
  controlStyle,
} from "@/components/internal-admin/AdminDirectoryUi";

const emptyFilters = {
  q: "",
  role: "",
  classification: "",
  status: "",
  emailVerified: "",
  sort: "createdAt_desc",
};

function fmtDate(value) {
  try {
    return new Date(value).toLocaleString("fr-FR");
  } catch {
    return "—";
  }
}

export default function AdminInternalUsersPage() {
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [selected, setSelected] = useState([]);
  const [bulkClassification, setBulkClassification] = useState("REAL");
  const [bulkReason, setBulkReason] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sort: filters.sort });
      if (filters.q.trim()) params.set("q", filters.q.trim());
      if (filters.role) params.set("role", filters.role);
      if (filters.classification) params.set("classification", filters.classification);
      if (filters.status) params.set("status", filters.status);
      if (filters.emailVerified) params.set("emailVerified", filters.emailVerified);
      const res = await adminFetch(`${apiBaseBrowser()}/internal/users?${params}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      setRows(Array.isArray(body?.users) ? body.users : []);
      setTotal(Number(body?.total) || 0);
      setSelected([]);
    } catch (e) {
      setError(e?.message || "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [page, pageSize, filters]);

  async function applyBulk() {
    if (!selected.length) return;
    if (bulkReason.trim().length < 3) {
      setError("Motif obligatoire.");
      return;
    }
    if (!window.confirm(`Confirmer la classification « ${classificationLabel(bulkClassification)} » pour ${selected.length} utilisateur${selected.length > 1 ? "s" : ""} ?`)) return;
    setBulkBusy(true);
    setError(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/internal/users/classification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selected, classification: bulkClassification, confirm: true, reason: bulkReason.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      setNotice(`${body.updated || 0} modifié${(body.updated || 0) > 1 ? "s" : ""}, ${body.unchanged || 0} inchangé${(body.unchanged || 0) > 1 ? "s" : ""}.`);
      setBulkReason("");
      await load();
    } catch (e) {
      setError(e?.message || "Classification groupée impossible");
    } finally {
      setBulkBusy(false);
    }
  }

  const allSelected = rows.length > 0 && selected.length === rows.length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
      <DirectoryHeader title="Utilisateurs" count={loading ? undefined : total} />
      <FilterBar onReset={() => { setFilters(emptyFilters); setPage(1); }}>
        <Field label="Recherche">
          <input value={filters.q} onChange={(event) => { setPage(1); setFilters((prev) => ({ ...prev, q: event.target.value })); }} placeholder="Nom, pseudo ou e-mail" style={controlStyle} />
        </Field>
        <Field label="Rôle">
          <select value={filters.role} onChange={(event) => { setPage(1); setFilters((prev) => ({ ...prev, role: event.target.value })); }} style={controlStyle}>
            <option value="">Tous</option>
            <option value="USER">Utilisateur</option>
            <option value="ADMIN">Administrateur</option>
          </select>
        </Field>
        <Field label="Classification">
          <select value={filters.classification} onChange={(event) => { setPage(1); setFilters((prev) => ({ ...prev, classification: event.target.value })); }} style={controlStyle}>
            <option value="">Toutes</option>
            {CLASSIFICATION_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        <Field label="Statut du compte">
          <select value={filters.status} onChange={(event) => { setPage(1); setFilters((prev) => ({ ...prev, status: event.target.value })); }} style={controlStyle}>
            <option value="">Tous</option>
            <option value="ACTIVE">Actif</option>
            <option value="SUSPENDED">Suspendu</option>
          </select>
        </Field>
        <Field label="E-mail vérifié">
          <select value={filters.emailVerified} onChange={(event) => { setPage(1); setFilters((prev) => ({ ...prev, emailVerified: event.target.value })); }} style={controlStyle}>
            <option value="">Tous</option>
            <option value="yes">Vérifié</option>
            <option value="no">Non vérifié</option>
          </select>
        </Field>
        <Field label="Tri">
          <select value={filters.sort} onChange={(event) => setFilters((prev) => ({ ...prev, sort: event.target.value }))} style={controlStyle}>
            <option value="createdAt_desc">Plus récents</option>
            <option value="createdAt_asc">Plus anciens</option>
          </select>
        </Field>
      </FilterBar>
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
        {loading ? <EmptyState text="Chargement des utilisateurs…" /> : null}
        {!loading && rows.length === 0 ? <EmptyState text="Aucun utilisateur ne correspond à ces filtres." /> : null}
        {!loading && rows.length > 0 ? (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "980px" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                <th style={{ padding: "0.62rem", textAlign: "left" }}>
                  <input type="checkbox" checked={allSelected} aria-label="Sélectionner les utilisateurs affichés" onChange={(event) => setSelected(event.target.checked ? rows.map((row) => row.id) : [])} />
                </th>
                {["Identité", "E-mail", "Rôle", "Compte", "E-mail vérifié", "Classification", "Créé le", "Profils", "Événements", ""].map((label) => (
                  <th key={label || "open"} style={{ textAlign: "left", padding: "0.62rem", borderBottom: "1px solid #e2e8f0", fontSize: "0.76rem", color: "#475569" }}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((user) => (
                <tr key={user.id}>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>
                    <input type="checkbox" checked={selected.includes(user.id)} aria-label={`Sélectionner ${user.email}`} onChange={(event) => setSelected((prev) => event.target.checked ? [...prev, user.id] : prev.filter((id) => id !== user.id))} />
                  </td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>{user.name || "—"}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.86rem" }}>{user.email}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}><StatusBadge tone={user.role === "ADMIN" ? "violet" : "neutral"}>{user.role === "ADMIN" ? "Administrateur" : "Utilisateur"}</StatusBadge></td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}><StatusBadge tone={user.accountStatus === "SUSPENDED" ? "red" : "green"}>{user.accountStatus === "SUSPENDED" ? "Suspendu" : "Actif"}</StatusBadge></td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>{user.emailVerified ? "Oui" : "Non"}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}><ClassificationBadge value={user.classification} /></td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.84rem" }}>{fmtDate(user.createdAt)}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>{user.organizerProfileCount}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>{user.eventCount}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>
                    <Link href={`/admin-internal/users/${encodeURIComponent(user.id)}`} style={{ color: "#6d28d9", fontWeight: 700, textDecoration: "none" }}>Ouvrir</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </TableWrap>
      <PaginationBar page={page} pageSize={pageSize} total={total} onPage={setPage} onPageSize={(size) => { setPageSize(size); setPage(1); }} />
    </div>
  );
}
