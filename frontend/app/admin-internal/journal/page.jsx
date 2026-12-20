"use client";

import { useEffect, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";

function fmtDate(value) {
  try {
    return new Date(value).toLocaleString("fr-FR");
  } catch {
    return "—";
  }
}

const fieldStyle = {
  padding: "0.4rem 0.55rem",
  borderRadius: "8px",
  border: "1px solid #e2e8f0",
  fontSize: "0.86rem",
  background: "#fff",
};

export default function AdminInternalJournalPage() {
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [result, setResult] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("pageSize", "20");
    if (q.trim()) params.set("q", q.trim());
    if (action) params.set("action", action);
    if (result) params.set("result", result);

    setLoading(true);
    setError(null);
    (async () => {
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/internal/admin-journal?${params.toString()}`,
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
        if (!cancelled) setData(body);
      } catch (e) {
        if (!cancelled) {
          setData(null);
          setError(e?.message || "Erreur de chargement");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [page, q, action, result]);

  const entries = Array.isArray(data?.entries) ? data.entries : [];
  const total = Number(data?.total || 0);
  const pageSize = Number(data?.pageSize || 20);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "1.35rem", color: "#0f172a" }}>Journal administratif</h1>
        <p style={{ margin: "0.35rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
          Consultation en lecture seule. Les entrées ne peuvent pas être modifiées ni supprimées.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
        }}
        style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}
      >
        <input
          value={q}
          onChange={(e) => {
            setPage(1);
            setQ(e.target.value);
          }}
          placeholder="Rechercher"
          aria-label="Rechercher dans le journal"
          style={{ ...fieldStyle, minWidth: "12rem", flex: "1 1 12rem" }}
        />
        <select
          value={action}
          onChange={(e) => {
            setPage(1);
            setAction(e.target.value);
          }}
          aria-label="Filtrer par action"
          style={fieldStyle}
        >
          <option value="">Toutes les actions</option>
          <option value="USER_ROLE_CHANGE">Changement de rôle</option>
          <option value="USER_PUBLIC_IDENTITY_RECTIFY">Rectification d’identité publique</option>
          <option value="EVENT_ARTICLE_LIMIT">Quota d’articles</option>
        </select>
        <select
          value={result}
          onChange={(e) => {
            setPage(1);
            setResult(e.target.value);
          }}
          aria-label="Filtrer par résultat"
          style={fieldStyle}
        >
          <option value="">Tous les résultats</option>
          <option value="SUCCESS">Succès</option>
          <option value="FAILURE">Échec</option>
        </select>
      </form>

      {error ? <p style={{ color: "#b91c1c", margin: 0 }}>{error}</p> : null}
      {loading ? <p style={{ margin: 0, color: "#64748b" }}>Chargement…</p> : null}

      {!loading && !error && entries.length === 0 ? (
        <TableWrap>
          <EmptyState text="Aucune intervention administrative n’a encore été enregistrée." />
        </TableWrap>
      ) : null}

      {!loading && entries.length > 0 ? (
        <TableWrap>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
            <thead>
              <tr style={{ textAlign: "left", color: "#64748b" }}>
                <th style={{ padding: "0.65rem 0.75rem" }}>Date</th>
                <th style={{ padding: "0.65rem 0.75rem" }}>Administrateur</th>
                <th style={{ padding: "0.65rem 0.75rem" }}>Action</th>
                <th style={{ padding: "0.65rem 0.75rem" }}>Cible</th>
                <th style={{ padding: "0.65rem 0.75rem" }}>Motif</th>
                <th style={{ padding: "0.65rem 0.75rem" }}>Résultat</th>
                <th style={{ padding: "0.65rem 0.75rem" }}>Détails</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id} style={{ borderTop: "1px solid #e2e8f0", verticalAlign: "top" }}>
                  <td style={{ padding: "0.65rem 0.75rem", whiteSpace: "nowrap" }}>{fmtDate(entry.createdAt)}</td>
                  <td style={{ padding: "0.65rem 0.75rem" }}>{entry.actorEmail || entry.actorUserId}</td>
                  <td style={{ padding: "0.65rem 0.75rem" }}>{entry.action}</td>
                  <td style={{ padding: "0.65rem 0.75rem" }}>
                    {entry.targetType}
                    {entry.targetId ? ` · ${entry.targetId}` : ""}
                  </td>
                  <td style={{ padding: "0.65rem 0.75rem" }}>{entry.reason || "—"}</td>
                  <td style={{ padding: "0.65rem 0.75rem" }}>{entry.result === "SUCCESS" ? "Succès" : "Échec"}</td>
                  <td style={{ padding: "0.65rem 0.75rem" }}>
                    <button
                      type="button"
                      onClick={() => setOpenId((id) => (id === entry.id ? null : entry.id))}
                      style={{
                        border: "1px solid #e2e8f0",
                        background: "#fff",
                        borderRadius: "8px",
                        padding: "0.25rem 0.5rem",
                        cursor: "pointer",
                        fontSize: "0.8rem",
                      }}
                    >
                      {openId === entry.id ? "Masquer" : "Voir"}
                    </button>
                    {openId === entry.id ? (
                      <div style={{ marginTop: "0.45rem", color: "#334155", fontSize: "0.8rem" }}>
                        <div>Ancienne valeur : {entry.previousValue || "—"}</div>
                        <div>Nouvelle valeur : {entry.newValue || "—"}</div>
                        <div>Référence : {entry.technicalRef || "—"}</div>
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      ) : null}

      {!loading && total > 0 ? (
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            style={fieldStyle}
          >
            Précédent
          </button>
          <span style={{ fontSize: "0.86rem", color: "#475569" }}>
            Page {page} / {pageCount} · {total} intervention{total > 1 ? "s" : ""}
          </span>
          <button
            type="button"
            disabled={page >= pageCount}
            onClick={() => setPage((p) => p + 1)}
            style={fieldStyle}
          >
            Suivant
          </button>
        </div>
      ) : null}
    </div>
  );
}
