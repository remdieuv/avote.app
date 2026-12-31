"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { EmptyState, TableWrap } from "@/components/internal-admin/InternalAdminUi";
import {
  fetchEventModerationContents,
  hideArticleAdmin,
  hideContributionAdmin,
  hideMessageAdmin,
  hidePhotoAdmin,
  hideWordTermAdmin,
  unpublishEventAdmin,
} from "@/lib/internalModerationApi";

function fmtDate(x) {
  try {
    return new Date(x).toLocaleString("fr-FR");
  } catch {
    return "-";
  }
}

export default function AdminInternalEventDetailsPage() {
  const params = useParams();
  const raw = params?.eventId;
  const eventId = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : null;
  const [eventData, setEventData] = useState(null);
  const [contents, setContents] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!eventId) {
      setError("Événement introuvable.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/internal/events/${encodeURIComponent(eventId)}`,
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
        if (!cancelled) setEventData(body?.event ?? null);
        const extra = await fetchEventModerationContents(eventId);
        if (!cancelled && extra.res.ok) setContents(extra.body);
      } catch (e) {
        if (!cancelled) setError(e?.message || "Erreur de chargement");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const polls = useMemo(
    () => (Array.isArray(eventData?.polls) ? eventData.polls : []),
    [eventData],
  );

  async function askReason(label) {
    const reason = window.prompt(`Motif — ${label}`);
    if (!reason || reason.trim().length < 3) return null;
    if (!window.confirm(`Confirmer : ${label} ?`)) return null;
    return reason.trim();
  }

  async function runAction(label, fn) {
    const reason = await askReason(label);
    if (!reason) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { res, body } = await fn(reason);
      if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`);
      setNotice(`${label} : action enregistrée.`);
      const refreshed = await adminFetch(
        `${apiBaseBrowser()}/internal/events/${encodeURIComponent(eventId)}`,
      );
      const refreshedBody = await refreshed.json().catch(() => ({}));
      if (refreshed.ok) setEventData(refreshedBody?.event ?? null);
      const extra = await fetchEventModerationContents(eventId);
      if (extra.res.ok) setContents(extra.body);
    } catch (e) {
      setError(e?.message || "Erreur");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
      <p style={{ margin: 0, fontSize: "0.88rem" }}>
        <Link href="/admin-internal/events" style={{ color: "#64748b", fontWeight: 600, textDecoration: "none" }}>
          ← Événements (globaux)
        </Link>
      </p>

      {error ? <p style={{ margin: 0, color: "#b91c1c" }}>{error}</p> : null}
      {notice ? <p style={{ margin: 0, color: "#065f46" }}>{notice}</p> : null}

      {loading ? (
        <EmptyState text="Chargement de l’événement…" />
      ) : eventData ? (
        <>
          <section
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "0.9rem 1rem",
              display: "grid",
              gap: "0.65rem",
            }}
          >
            <h1 style={{ margin: 0, fontSize: "1.35rem", color: "#0f172a" }}>
              {eventData.title || "Événement"}
            </h1>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "#64748b" }}>
              ID: <strong style={{ color: "#334155" }}>{eventData.id}</strong>
            </p>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "#64748b" }}>
              Propriétaire: <strong style={{ color: "#334155" }}>{eventData.ownerEmail}</strong>
            </p>
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                flexWrap: "wrap",
                fontSize: "0.8rem",
              }}
            >
              <Badge label={`Statut ${eventData.status || "-"}`} />
              <Badge label={`Live ${eventData.liveState || "-"}`} />
              <Badge label={`Vote ${eventData.voteState || "-"}`} />
              <Badge label={`Affichage ${eventData.displayState || "-"}`} />
              <Badge label={`${eventData.pollCount || 0} question(s)`} />
              <Badge label={`${eventData.leadCount || 0} lead(s)`} />
              <Badge label={`Visibilité ${eventData.visibility || contents?.event?.visibility || "-"}`} />
              <Badge
                label={
                  (eventData.landingEnabled ?? contents?.event?.landingEnabled)
                    ? "Mini-site actif"
                    : "Mini-site désactivé"
                }
              />
            </div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction("Dépublier l’événement", (reason) =>
                    unpublishEventAdmin(eventId, { reason }),
                  )
                }
                style={{
                  padding: "0.4rem 0.7rem",
                  borderRadius: "8px",
                  border: "1px solid #fecaca",
                  background: "#fff",
                  color: "#b91c1c",
                  cursor: "pointer",
                }}
              >
                Dépublier (privé + mini-site désactivé)
              </button>
              <Link
                href="/admin-internal/moderation/events"
                style={{ alignSelf: "center", color: "#6d28d9", fontSize: "0.85rem" }}
              >
                Restrictions d’échanges
              </Link>
            </div>
            <p style={{ margin: 0, fontSize: "0.8rem", color: "#64748b" }}>
              La dépublication coupe l’accès public sans supprimer les données, y compris pendant un live.
            </p>
            <p style={{ margin: 0, fontSize: "0.8rem", color: "#94a3b8" }}>
              Créé le {fmtDate(eventData.createdAt)} · Modifié le {fmtDate(eventData.updatedAt)}
            </p>
          </section>

          <TableWrap>
            {polls.length === 0 ? (
              <EmptyState text="Aucune question sur cet événement." />
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "760px" }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    {["#", "Question", "Statut", "Votes"].map((h) => (
                      <th
                        key={h}
                        style={{
                          textAlign: "left",
                          padding: "0.62rem",
                          borderBottom: "1px solid #e2e8f0",
                          fontSize: "0.78rem",
                          color: "#475569",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {polls.map((p, idx) => (
                    <tr key={p.id}>
                      <td style={tdStyle}>{typeof p.order === "number" ? p.order + 1 : idx + 1}</td>
                      <td style={{ ...tdStyle, maxWidth: "42rem" }}>{p.label}</td>
                      <td style={tdStyle}>{p.status || "-"}</td>
                      <td style={tdStyle}>{p.voteCount || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </TableWrap>

          {contents ? (
            <section style={{ display: "grid", gap: "0.75rem" }}>
              <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Contenus à modérer</h2>
              <ContentList
                title="Articles"
                rows={(contents.articles || []).map((a) => ({
                  id: a.id,
                  label: `${a.title || "Article"} — ${a.status}`,
                  hidden: a.status === "HIDDEN",
                  onHide: () =>
                    runAction("Masquer l’article", (reason) =>
                      hideArticleAdmin(a.id, { reason, eventId }),
                    ),
                }))}
                busy={busy}
              />
              <ContentList
                title="Messages"
                rows={(contents.messages || []).map((m) => ({
                  id: m.id,
                  label: `${m.title || m.body || "Message"}${m.hidden ? " — masqué" : ""}`,
                  hidden: m.hidden,
                  onHide: () =>
                    runAction("Masquer le message", (reason) =>
                      hideMessageAdmin(m.id, { reason, eventId }),
                    ),
                }))}
                busy={busy}
              />
              <ContentList
                title="Photos"
                rows={(contents.photos || []).map((p) => ({
                  id: p.id,
                  label: `${p.caption || p.id}${p.hidden ? " — masquée" : ""}`,
                  hidden: p.hidden,
                  onHide: () =>
                    runAction("Masquer la photo", (reason) =>
                      hidePhotoAdmin(p.id, { reason, eventId }),
                    ),
                }))}
                busy={busy}
              />
              <ContentList
                title="Contributions publiques"
                rows={(contents.contributions || []).map((c) => ({
                  id: c.id,
                  label: c.text,
                  hidden: c.status === "HIDDEN",
                  onHide: () =>
                    runAction("Masquer la contribution", (reason) =>
                      hideContributionAdmin(c.id, { reason }),
                    ),
                }))}
                busy={busy}
              />
              <ContentList
                title="Termes de nuage"
                rows={(contents.wordTerms || []).map((t) => ({
                  id: t.id,
                  label: t.displayText,
                  hidden: t.status === "HIDDEN",
                  onHide: () =>
                    runAction("Masquer le terme", (reason) =>
                      hideWordTermAdmin({
                        pollId: t.pollId,
                        term: t.normalizedTerm,
                        reason,
                      }),
                    ),
                }))}
                busy={busy}
              />
            </section>
          ) : null}
        </>
      ) : (
        <EmptyState text="Événement introuvable." />
      )}
    </div>
  );
}

function ContentList({ title, rows, busy }) {
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        padding: "0.75rem 0.9rem",
      }}
    >
      <p style={{ margin: "0 0 0.45rem", fontWeight: 700, fontSize: "0.9rem" }}>{title}</p>
      {rows.length === 0 ? (
        <p style={{ margin: 0, color: "#64748b", fontSize: "0.82rem" }}>Aucun élément.</p>
      ) : (
        <ul style={{ margin: 0, paddingLeft: "1.1rem", display: "grid", gap: "0.35rem" }}>
          {rows.map((row) => (
            <li key={row.id} style={{ fontSize: "0.84rem" }}>
              {row.label}{" "}
              {row.hidden ? null : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void row.onHide()}
                  style={{
                    marginLeft: "0.35rem",
                    padding: "0.15rem 0.45rem",
                    borderRadius: "6px",
                    border: "1px solid #e2e8f0",
                    background: "#fff",
                    cursor: "pointer",
                    fontSize: "0.75rem",
                  }}
                >
                  Masquer
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Badge({ label }) {
  return (
    <span
      style={{
        border: "1px solid #e2e8f0",
        background: "#f8fafc",
        borderRadius: "9999px",
        padding: "0.22rem 0.5rem",
        color: "#334155",
        fontWeight: 600,
      }}
    >
      {label}
    </span>
  );
}

const tdStyle = {
  padding: "0.62rem",
  borderBottom: "1px solid #f1f5f9",
  fontSize: "0.86rem",
  color: "#0f172a",
};
