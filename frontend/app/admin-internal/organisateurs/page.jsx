"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import { CLASSIFICATION_OPTIONS, ClassificationBadge } from "@/components/internal-admin/InternalAdminClassification";
import {
  DirectoryHeader,
  Field,
  FilterBar,
  PaginationBar,
  StatusBadge,
  controlStyle,
} from "@/components/internal-admin/AdminDirectoryUi";

const emptyFilters = { q: "", classification: "", visibility: "", restriction: "", sort: "createdAt_desc" };

function fmtDate(value) {
  try {
    return new Date(value).toLocaleDateString("fr-FR");
  } catch {
    return "—";
  }
}

export default function AdminInternalOrganizersPage() {
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sort: filters.sort });
        if (filters.q.trim()) params.set("q", filters.q.trim());
        if (filters.classification) params.set("classification", filters.classification);
        if (filters.visibility) params.set("visibility", filters.visibility);
        if (filters.restriction) params.set("restriction", filters.restriction);
        const res = await adminFetch(`${apiBaseBrowser()}/internal/organizers?${params}`);
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
        if (!cancelled) {
          setRows(Array.isArray(body?.organizers) ? body.organizers : []);
          setTotal(Number(body?.total) || 0);
        }
      } catch (e) {
        if (!cancelled) setError(e?.message || "Erreur de chargement");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filters, page, pageSize]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
      <DirectoryHeader title="Organisateurs" count={loading ? undefined : total} />
      <FilterBar onReset={() => { setFilters(emptyFilters); setPage(1); }}>
        <Field label="Recherche">
          <input value={filters.q} onChange={(event) => { setPage(1); setFilters((prev) => ({ ...prev, q: event.target.value })); }} placeholder="Profil ou compte propriétaire" style={controlStyle} />
        </Field>
        <Field label="Classification héritée">
          <select value={filters.classification} onChange={(event) => { setPage(1); setFilters((prev) => ({ ...prev, classification: event.target.value })); }} style={controlStyle}>
            <option value="">Toutes</option>
            {CLASSIFICATION_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        <Field label="Statut public">
          <select value={filters.visibility} onChange={(event) => { setPage(1); setFilters((prev) => ({ ...prev, visibility: event.target.value })); }} style={controlStyle}>
            <option value="">Tous</option>
            <option value="public">Public</option>
            <option value="private">Privé</option>
          </select>
        </Field>
        <Field label="Restriction">
          <select value={filters.restriction} onChange={(event) => { setPage(1); setFilters((prev) => ({ ...prev, restriction: event.target.value })); }} style={controlStyle}>
            <option value="">Toutes</option>
            <option value="restricted">Restreinte</option>
            <option value="none">Aucune</option>
          </select>
        </Field>
        <Field label="Tri">
          <select value={filters.sort} onChange={(event) => setFilters((prev) => ({ ...prev, sort: event.target.value }))} style={controlStyle}>
            <option value="createdAt_desc">Plus récents</option>
            <option value="createdAt_asc">Plus anciens</option>
          </select>
        </Field>
      </FilterBar>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      <TableWrap>
        {loading ? <EmptyState text="Chargement des organisateurs…" /> : null}
        {!loading && rows.length === 0 ? <EmptyState text="Aucun profil organisateur ne correspond à ces filtres." /> : null}
        {!loading && rows.length > 0 ? (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "920px" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Profil", "Propriétaire", "Classification", "Visibilité", "Restriction", "Créé le", "Événements", "Abonnés", ""].map((label) => (
                  <th key={label || "open"} style={{ textAlign: "left", padding: "0.62rem", fontSize: "0.76rem", color: "#475569" }}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>{row.displayName}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9", fontSize: "0.86rem" }}>{row.ownerEmail || "—"}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}><ClassificationBadge value={row.classification} /></td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}><StatusBadge tone={row.isPublic ? "violet" : "neutral"}>{row.isPublic ? "Public" : "Privé"}</StatusBadge></td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>{row.visibilityRestricted ? <StatusBadge tone="amber">Restreinte</StatusBadge> : "Aucune"}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>{fmtDate(row.createdAt)}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>{row.eventCount}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>{row.followerCount}</td>
                  <td style={{ padding: "0.62rem", borderBottom: "1px solid #f1f5f9" }}>
                    <Link href={`/admin-internal/organisateurs/${encodeURIComponent(row.id)}`} style={{ color: "#6d28d9", fontWeight: 700, textDecoration: "none" }}>Ouvrir</Link>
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
