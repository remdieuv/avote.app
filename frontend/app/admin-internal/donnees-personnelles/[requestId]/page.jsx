"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { EmptyState } from "@/components/internal-admin/InternalAdminUi";
import { DirectoryHeader, StatusBadge, controlStyle } from "@/components/internal-admin/AdminDirectoryUi";

function fmtParis(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
  } catch {
    return "—";
  }
}

export default function AdminPersonalDataRequestDetailPage() {
  const params = useParams();
  const requestId = String(params?.requestId || "");
  const [request, setRequest] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [internalNote, setInternalNote] = useState("");

  async function load() {
    const res = await adminFetch(`${apiBaseBrowser()}/internal/personal-data/requests/${encodeURIComponent(requestId)}`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
    setRequest(body.request);
    setInternalNote(body.request?.internalNote || "");
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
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
  }, [requestId]);

  async function patch(payload) {
    const reason = window.prompt("Motif de l’intervention");
    if (!reason || reason.trim().length < 3) return;
    if (!window.confirm("Confirmer cette intervention ?")) return;
    setError(null);
    setNotice(null);
    const res = await adminFetch(`${apiBaseBrowser()}/internal/personal-data/requests/${encodeURIComponent(requestId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, confirm: true, reason: reason.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
    setRequest(body.request);
    setNotice("Demande mise à jour.");
  }

  if (loading) return <EmptyState text="Chargement de la demande…" />;
  if (!request) return <p style={{ color: "#b91c1c" }}>{error || "Demande introuvable."}</p>;

  return (
    <div style={{ display: "grid", gap: "0.9rem" }}>
      <DirectoryHeader title="Demande RGPD" />
      <p style={{ margin: 0 }}>
        <Link href="/admin-internal/donnees-personnelles" style={{ color: "#6d28d9" }}>Retour à la file</Link>
      </p>
      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      {notice ? <p style={{ margin: 0, color: "#166534" }}>{notice}</p> : null}
      <section style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "1rem", display: "grid", gap: "0.55rem" }}>
        <p style={{ margin: 0 }}>Demandeur : {request.requesterName || "—"} · {request.requesterEmail || "—"}</p>
        {request.userId ? (
          <p style={{ margin: 0 }}>
            Compte : <Link href={`/admin-internal/users/${encodeURIComponent(request.userId)}`} style={{ color: "#6d28d9" }}>{request.userId}</Link>
          </p>
        ) : (
          <p style={{ margin: 0 }}>Compte : non rattaché</p>
        )}
        <p style={{ margin: 0 }}>Nature : {request.requestKindLabel}</p>
        <p style={{ margin: 0 }}>Réception : {fmtParis(request.receivedAt)}</p>
        <p style={{ margin: 0 }}>Échéance : {fmtParis(request.effectiveDueAt)} {request.overdue ? "· hors délai" : ""}</p>
        {request.extensionReason ? <p style={{ margin: 0 }}>Prolongation : {request.extensionReason}</p> : null}
        <p style={{ margin: 0 }}>Statut : <StatusBadge>{request.statusLabel}</StatusBadge></p>
        {request.note ? <p style={{ margin: 0 }}>Note du demandeur : {request.note}</p> : null}
        {request.refusalReason ? <p style={{ margin: 0 }}>Justification du refus : {request.refusalReason}</p> : null}
        <p style={{ margin: 0 }}>Identité vérifiée : {request.identityVerifiedAt ? fmtParis(request.identityVerifiedAt) : "Non"}</p>
        <label style={{ display: "grid", gap: "0.3rem", fontSize: "0.86rem" }}>
          Note interne
          <textarea
            value={internalNote}
            onChange={(e) => setInternalNote(e.target.value)}
            rows={4}
            style={{ ...controlStyle, width: "100%" }}
          />
        </label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
          <button type="button" style={controlStyle} onClick={() => void patch({ internalNote }).catch((e) => setError(e.message))}>
            Enregistrer la note interne
          </button>
          <button type="button" style={controlStyle} onClick={() => void patch({ identityVerified: true }).catch((e) => setError(e.message))}>
            Marquer l’identité vérifiée
          </button>
          <button type="button" style={controlStyle} onClick={() => void patch({ status: "IN_PROGRESS" }).catch((e) => setError(e.message))}>
            Passer en cours
          </button>
          <button type="button" style={controlStyle} onClick={() => void patch({ status: "COMPLETED" }).catch((e) => setError(e.message))}>
            Marquer traitée
          </button>
          <button
            type="button"
            style={controlStyle}
            onClick={() => {
              const refusalReason = window.prompt("Justification du refus");
              if (!refusalReason) return;
              void patch({ status: "REFUSED", refusalReason }).catch((e) => setError(e.message));
            }}
          >
            Refuser
          </button>
          <button
            type="button"
            style={controlStyle}
            onClick={() => {
              const extendDueAt = window.prompt("Nouvelle échéance (AAAA-MM-JJ)");
              if (!extendDueAt) return;
              const extensionReason = window.prompt("Motif légal de prolongation");
              if (!extensionReason) return;
              void patch({ extendDueAt: `${extendDueAt}T23:59:59.000Z`, extensionReason }).catch((e) => setError(e.message));
            }}
          >
            Prolonger l’échéance
          </button>
        </div>
      </section>
      <section style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "1rem" }}>
        <h2 style={{ margin: "0 0 0.6rem", fontSize: "1rem" }}>Trace des actions</h2>
        {!request.actionLog?.length ? (
          <p style={{ margin: 0, color: "#64748b" }}>Aucune action enregistrée.</p>
        ) : (
          request.actionLog.map((entry, idx) => (
            <p key={`${entry.at}-${idx}`} style={{ margin: "0 0 0.35rem", fontSize: "0.86rem" }}>
              {fmtParis(entry.at)} · {entry.action} · {entry.reason || "—"}
            </p>
          ))
        )}
      </section>
    </div>
  );
}
