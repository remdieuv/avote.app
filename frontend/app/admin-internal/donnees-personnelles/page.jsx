"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import {
  DirectoryHeader,
  Field,
  FilterBar,
  PaginationBar,
  StatusBadge,
  controlStyle,
} from "@/components/internal-admin/AdminDirectoryUi";

const STATUS_OPTIONS = [
  { value: "", label: "Tous les statuts" },
  { value: "TO_PROCESS", label: "À traiter" },
  { value: "IN_PROGRESS", label: "En cours" },
  { value: "COMPLETED", label: "Traitée" },
  { value: "REFUSED", label: "Refusée" },
];

const KIND_OPTIONS = [
  { value: "", label: "Tous les droits" },
  { value: "ACCOUNT_DELETION", label: "Suppression du compte" },
  { value: "ACCESS", label: "Accès" },
  { value: "RECTIFICATION", label: "Rectification" },
  { value: "OPPOSITION", label: "Opposition" },
  { value: "RESTRICTION", label: "Limitation" },
  { value: "PORTABILITY", label: "Portabilité" },
  { value: "OTHER", label: "Autre" },
];

function fmtParis(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
  } catch {
    return "—";
  }
}

function statusTone(status) {
  if (status === "COMPLETED" || status === "PROCESSED") return "green";
  if (status === "REFUSED") return "red";
  if (status === "IN_PROGRESS") return "amber";
  return "neutral";
}

export default function AdminPersonalDataRequestsPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [requestKind, setRequestKind] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [pendingMedia, setPendingMedia] = useState([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [retryingId, setRetryingId] = useState(null);

  async function load() {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("pageSize", "25");
    if (q.trim()) params.set("q", q.trim());
    if (status) params.set("status", status);
    if (requestKind) params.set("requestKind", requestKind);
    const res = await adminFetch(`${apiBaseBrowser()}/internal/personal-data/requests?${params}`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
    setData(body);
  }

  async function loadPendingMedia() {
    const res = await adminFetch(`${apiBaseBrowser()}/internal/personal-data/pending-cloudinary-deletions?pageSize=50`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
    setPendingMedia(Array.isArray(body?.deletions) ? body.deletions : []);
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    load()
      .catch((e) => {
        if (!cancelled) setError(e?.message || "Erreur de chargement");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, q, status, requestKind]);

  useEffect(() => {
    let cancelled = false;
    setPendingLoading(true);
    loadPendingMedia()
      .catch((e) => {
        if (!cancelled) setError(e?.message || "Erreur de chargement des médias");
      })
      .finally(() => {
        if (!cancelled) setPendingLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function createManual() {
    const requesterEmail = window.prompt("E-mail du demandeur");
    if (!requesterEmail) return;
    const requesterName = window.prompt("Nom du demandeur (facultatif)") || "";
    const kind = window.prompt(
      "Nature : ACCESS, RECTIFICATION, OPPOSITION, RESTRICTION, PORTABILITY, ACCOUNT_DELETION ou OTHER",
      "ACCESS",
    );
    if (!kind) return;
    const note = window.prompt("Note (facultatif)") || "";
    const reason = window.prompt("Motif de l’enregistrement");
    if (!reason || reason.trim().length < 3) return;
    if (!window.confirm("Enregistrer cette demande dans la file RGPD ?")) return;
    setCreating(true);
    setError(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/internal/personal-data/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm: true,
          reason: reason.trim(),
          requesterEmail: requesterEmail.trim(),
          requesterName: requesterName.trim(),
          requestKind: kind.trim().toUpperCase(),
          note: note.trim(),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      setNotice("Demande enregistrée.");
      await load();
    } catch (e) {
      setError(e?.message || "Enregistrement impossible");
    } finally {
      setCreating(false);
    }
  }

  async function retryPendingMedia(row) {
    const reason = window.prompt("Motif de l’intervention");
    if (!reason || reason.trim().length < 3) return;
    if (!window.confirm("Relancer la suppression de ce média ?")) return;
    setRetryingId(row.id);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/internal/personal-data/pending-cloudinary-deletions/${encodeURIComponent(row.id)}/retry`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: true, reason: reason.trim() }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      setNotice("Média supprimé. La référence résiduelle a été retirée.");
      await loadPendingMedia();
    } catch (e) {
      setError(e?.message || "Relance impossible");
      await loadPendingMedia().catch(() => {});
    } finally {
      setRetryingId(null);
    }
  }

  const requests = Array.isArray(data?.requests) ? data.requests : [];
  const total = Number(data?.total || 0);
  const pageSize = Number(data?.pageSize || 25);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
      <DirectoryHeader title="Données personnelles — RGPD" count={total} />
      <p style={{ margin: 0, color: "#64748b", fontSize: "0.9rem" }}>
        File des demandes d’exercice des droits. Délai légal : un mois calendaire à compter de la réception.
        Affichage en heure de Paris.
      </p>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      {notice ? <p style={{ margin: 0, color: "#166534" }}>{notice}</p> : null}
      <FilterBar
        onReset={() => {
          setQ("");
          setStatus("");
          setRequestKind("");
          setPage(1);
        }}
      >
        <Field label="Recherche">
          <input value={q} onChange={(e) => { setPage(1); setQ(e.target.value); }} style={controlStyle} />
        </Field>
        <Field label="Statut">
          <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} style={controlStyle}>
            {STATUS_OPTIONS.map((item) => (
              <option key={item.value || "all"} value={item.value}>{item.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Nature">
          <select value={requestKind} onChange={(e) => { setPage(1); setRequestKind(e.target.value); }} style={controlStyle}>
            {KIND_OPTIONS.map((item) => (
              <option key={item.value || "all"} value={item.value}>{item.label}</option>
            ))}
          </select>
        </Field>
      </FilterBar>
      <button type="button" style={controlStyle} disabled={creating} onClick={() => void createManual()}>
        Enregistrer une demande reçue
      </button>
      <TableWrap>
        {loading ? (
          <EmptyState text="Chargement de la file…" />
        ) : !requests.length ? (
          <EmptyState text="Aucune demande." />
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "860px" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: "0.55rem" }}>Demandeur</th>
                <th style={{ textAlign: "left", padding: "0.55rem" }}>Nature</th>
                <th style={{ textAlign: "left", padding: "0.55rem" }}>Réception</th>
                <th style={{ textAlign: "left", padding: "0.55rem" }}>Échéance</th>
                <th style={{ textAlign: "left", padding: "0.55rem" }}>Statut</th>
                <th style={{ textAlign: "left", padding: "0.55rem" }}></th>
              </tr>
            </thead>
            <tbody>
              {requests.map((row) => (
                <tr key={row.id}>
                  <td style={{ padding: "0.55rem" }}>
                    <div>{row.requesterName || "—"}</div>
                    <div style={{ color: "#64748b", fontSize: "0.82rem" }}>{row.requesterEmail || "—"}</div>
                  </td>
                  <td style={{ padding: "0.55rem" }}>{row.requestKindLabel}</td>
                  <td style={{ padding: "0.55rem" }}>{fmtParis(row.receivedAt)}</td>
                  <td style={{ padding: "0.55rem", color: row.overdue ? "#b91c1c" : undefined }}>
                    {fmtParis(row.effectiveDueAt)}
                    {row.extendedDueAt ? " · prolongée" : ""}
                  </td>
                  <td style={{ padding: "0.55rem" }}>
                    <StatusBadge tone={statusTone(row.status)}>{row.statusLabel}</StatusBadge>
                  </td>
                  <td style={{ padding: "0.55rem" }}>
                    <Link href={`/admin-internal/donnees-personnelles/${encodeURIComponent(row.id)}`} style={{ color: "#6d28d9" }}>
                      Ouvrir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableWrap>
      <PaginationBar
        page={page}
        pageSize={pageSize}
        total={total}
        onPage={setPage}
        onPageSize={() => {}}
      />
      <section style={{ display: "grid", gap: "0.55rem" }}>
        <h2 style={{ margin: 0, fontSize: "1rem" }}>Suppressions média en échec</h2>
        <p style={{ margin: 0, color: "#64748b", fontSize: "0.86rem" }}>
          Identifiants techniques conservés après un échec Cloudinary. La référence n’est retirée qu’après suppression confirmée.
        </p>
        <TableWrap>
          {pendingLoading ? (
            <EmptyState text="Chargement des suppressions média…" />
          ) : !pendingMedia.length ? (
            <EmptyState text="Aucune suppression média en échec." />
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "760px" }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: "0.55rem" }}>publicId</th>
                  <th style={{ textAlign: "left", padding: "0.55rem" }}>Type</th>
                  <th style={{ textAlign: "left", padding: "0.55rem" }}>Compte</th>
                  <th style={{ textAlign: "left", padding: "0.55rem" }}>Dernier échec</th>
                  <th style={{ textAlign: "left", padding: "0.55rem" }}></th>
                </tr>
              </thead>
              <tbody>
                {pendingMedia.map((row) => (
                  <tr key={row.id}>
                    <td style={{ padding: "0.55rem", fontFamily: "monospace", fontSize: "0.82rem" }}>{row.publicId}</td>
                    <td style={{ padding: "0.55rem" }}>{row.resourceType}</td>
                    <td style={{ padding: "0.55rem" }}>
                      <Link href={`/admin-internal/users/${encodeURIComponent(row.userId)}`} style={{ color: "#6d28d9" }}>
                        {row.userId}
                      </Link>
                    </td>
                    <td style={{ padding: "0.55rem", fontSize: "0.82rem" }}>
                      {fmtParis(row.updatedAt || row.createdAt)}
                      {row.lastError ? ` · ${row.lastError}` : ""}
                    </td>
                    <td style={{ padding: "0.55rem" }}>
                      <button
                        type="button"
                        style={controlStyle}
                        disabled={retryingId === row.id}
                        onClick={() => void retryPendingMedia(row)}
                      >
                        Relancer la suppression
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </TableWrap>
      </section>
    </div>
  );
}
