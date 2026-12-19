"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AccountShell,
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  deleteExchangesComment,
  editExchangesComment,
} from "@/lib/exchangesApi";
import { exchangesErrorMessage } from "@/lib/exchangesErrors";
import {
  commentContextLabel,
  commentStatusLabel,
} from "@/lib/exchangesStatus";
import {
  EXCHANGES_BODY_MAX,
  exchangesUnicodeLength,
} from "@/lib/exchangesUnicode";
import {
  filterParticipantContributions,
  PARTICIPANT_CONTRIBUTION_STATUS_FILTERS,
} from "@/lib/participantContributions";

/**
 * Mes contributions — commentaires et réponses du compte, moteur EE.1.
 */
export default function ParticipantContributionsPage() {
  const [rows, setRows] = useState(/** @type {Array<Record<string, any>>} */ ([]));
  const [events, setEvents] = useState(
    /** @type {Array<{ id: string; title: string }>} */ ([]),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [eventId, setEventId] = useState("");
  const [status, setStatus] = useState("all");
  const [editingId, setEditingId] = useState(/** @type {string|null} */ (null));
  const [editBody, setEditBody] = useState("");
  const [busyId, setBusyId] = useState(/** @type {string|null} */ (null));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/me/contributions`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setRows([]);
        setEvents([]);
        setError("Session expirée ou non connecté.");
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || `Erreur ${res.status}`);
      }
      setRows(Array.isArray(body.contributions) ? body.contributions : []);
      setEvents(Array.isArray(body.events) ? body.events : []);
    } catch (e) {
      setRows([]);
      setEvents([]);
      setError(e?.message || "Impossible de charger les contributions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () => filterParticipantContributions(rows, { eventId, status }),
    [rows, eventId, status],
  );

  async function saveEdit(row) {
    const slug = String(row?.event?.slug || "");
    if (!slug) return;
    setBusyId(row.id);
    setError(null);
    try {
      const { res, body } = await editExchangesComment(slug, row.id, {
        body: editBody,
      });
      if (!res.ok) {
        setError(exchangesErrorMessage(body, "Modification impossible."));
        return;
      }
      setEditingId(null);
      await load();
    } catch {
      setError("Modification impossible. Vérifiez votre connexion.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeRow(row) {
    const slug = String(row?.event?.slug || "");
    if (!slug) return;
    const ok = window.confirm(
      "Voulez-vous supprimer ce commentaire ? Cette action est définitive.",
    );
    if (!ok) return;
    setBusyId(row.id);
    setError(null);
    try {
      const { res, body } = await deleteExchangesComment(slug, row.id);
      if (!res.ok) {
        setError(exchangesErrorMessage(body, "Suppression impossible."));
        return;
      }
      await load();
    } catch {
      setError("Suppression impossible. Vérifiez votre connexion.");
    } finally {
      setBusyId(null);
    }
  }

  const editLen = exchangesUnicodeLength(editBody);

  return (
    <AccountShell>
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Mes contributions</h2>
        <p
          style={{
            margin: "0 0 0.85rem",
            color: "#64748b",
            fontSize: "0.82rem",
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          Commentaires et réponses publiés avec votre compte. Vos choix de vote
          ne sont pas associés à ces contributions.
        </p>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.55rem",
            marginBottom: "0.75rem",
          }}
        >
          <label style={filterLabel}>
            Événement
            <select
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              style={filterSelect}
            >
              <option value="">Tous les événements</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title || "Événement"}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          role="tablist"
          aria-label="Filtrer par statut"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.4rem",
            marginBottom: "0.9rem",
          }}
        >
          {PARTICIPANT_CONTRIBUTION_STATUS_FILTERS.map((item) => {
            const active = status === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatus(item.id)}
                style={{
                  borderRadius: 999,
                  border: active ? "1px solid #c4b5fd" : "1px solid #e2e8f0",
                  background: active ? "#f5f3ff" : "#fff",
                  color: active ? "#5b21b6" : "#475569",
                  fontWeight: 750,
                  fontSize: "0.78rem",
                  padding: "0.38rem 0.7rem",
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {error ? (
          <p role="alert" style={alertStyle}>
            {error}
          </p>
        ) : null}

        {loading ? (
          <p style={{ color: "#64748b", margin: 0 }}>Chargement…</p>
        ) : null}

        {!loading && rows.length === 0 ? (
          <div style={emptyBox}>
            <p style={{ margin: "0 0 0.4rem", fontWeight: 850, color: "#0f172a" }}>
              Aucune contribution pour le moment
            </p>
            <p style={{ margin: "0 0 1rem", color: "#64748b", lineHeight: 1.5 }}>
              Vos commentaires et réponses apparaîtront ici.
            </p>
            <Link href="/discover" style={linkPrimary}>
              Découvrir les événements
            </Link>
          </div>
        ) : null}

        {!loading && rows.length > 0 && visible.length === 0 ? (
          <p style={{ margin: 0, color: "#64748b", fontWeight: 600 }}>
            Aucune contribution dans ce filtre.
          </p>
        ) : null}

        {!loading && visible.length > 0 ? (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {visible.map((row) => {
              const context = commentContextLabel(row.context);
              const extra =
                row.contextTitle && String(row.contextTitle).trim()
                  ? ` · ${row.contextTitle}`
                  : "";
              const content =
                typeof row.body === "string" && row.body
                  ? row.body
                  : row.placeholder || "—";
              return (
                <li
                  key={row.id}
                  style={{
                    borderTop: "1px solid #e2e8f0",
                    padding: "0.95rem 0",
                  }}
                >
                  <p style={{ margin: 0, fontWeight: 850 }}>
                    {row.event?.title || "Événement"}
                  </p>
                  <p
                    style={{
                      margin: "0.25rem 0 0",
                      color: "#64748b",
                      fontSize: "0.84rem",
                    }}
                  >
                    {row.kind === "REPLY" ? "Réponse" : "Commentaire"}
                    {` · ${context}${extra}`}
                    {row.createdAt
                      ? ` · ${new Date(row.createdAt).toLocaleString("fr-FR")}`
                      : ""}
                    {` · ${commentStatusLabel(row.status)}`}
                  </p>
                  {editingId === row.id ? (
                    <div style={{ marginTop: "0.65rem" }}>
                      <textarea
                        value={editBody}
                        onChange={(e) => setEditBody(e.target.value)}
                        rows={4}
                        style={textareaStyle}
                      />
                      <p
                        style={{
                          margin: "0.25rem 0 0.5rem",
                          color: "#64748b",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                        }}
                      >
                        {editLen} / {EXCHANGES_BODY_MAX}
                      </p>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                        <button
                          type="button"
                          disabled={
                            busyId === row.id ||
                            editLen === 0 ||
                            editLen > EXCHANGES_BODY_MAX
                          }
                          onClick={() => void saveEdit(row)}
                          style={btnPrimary}
                        >
                          Enregistrer
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          style={btnGhost}
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p
                      style={{
                        margin: "0.45rem 0 0",
                        whiteSpace: "pre-wrap",
                        color: "#0f172a",
                        fontSize: "0.9rem",
                        lineHeight: 1.45,
                      }}
                    >
                      {content}
                    </p>
                  )}
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.4rem",
                      marginTop: "0.65rem",
                    }}
                  >
                    {row.publicationPath ? (
                      <Link href={row.publicationPath} style={btnGhost}>
                        Voir la publication
                      </Link>
                    ) : null}
                    {row.canEdit && editingId !== row.id ? (
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        onClick={() => {
                          setEditingId(row.id);
                          setEditBody(typeof row.body === "string" ? row.body : "");
                        }}
                        style={btnGhost}
                      >
                        Modifier
                      </button>
                    ) : null}
                    {row.canDelete ? (
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        onClick={() => void removeRow(row)}
                        style={btnDanger}
                      >
                        Supprimer
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </article>
    </AccountShell>
  );
}

const filterLabel = {
  display: "grid",
  gap: "0.25rem",
  fontSize: "0.78rem",
  fontWeight: 750,
  color: "#475569",
};

const filterSelect = {
  minHeight: 36,
  padding: "0.35rem 0.55rem",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#fff",
  fontSize: "0.84rem",
};

const textareaStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "0.55rem 0.65rem",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  fontFamily: "inherit",
  fontSize: "0.88rem",
};

const alertStyle = {
  margin: "0 0 1rem",
  padding: "0.7rem 0.95rem",
  borderRadius: 10,
  background: "#fff7ed",
  border: "1px solid #fed7aa",
  color: "#9a3412",
  fontWeight: 600,
};

const emptyBox = {
  padding: "1.5rem 1rem",
  borderRadius: 14,
  border: "1px dashed #cbd5e1",
  background: "#f8fafc",
  textAlign: "center",
};

const linkPrimary = {
  display: "inline-flex",
  padding: "0.55rem 0.95rem",
  borderRadius: 10,
  background: "#1d4ed8",
  color: "#fff",
  fontWeight: 800,
  textDecoration: "none",
};

const btnPrimary = {
  display: "inline-flex",
  padding: "0.45rem 0.75rem",
  borderRadius: 9,
  background: "#1d4ed8",
  color: "#fff",
  fontWeight: 800,
  fontSize: "0.82rem",
  border: "none",
  cursor: "pointer",
  fontFamily: "inherit",
};

const btnGhost = {
  display: "inline-flex",
  padding: "0.45rem 0.75rem",
  borderRadius: 9,
  border: "1px solid #bfdbfe",
  background: "#fff",
  color: "#1d4ed8",
  fontWeight: 800,
  fontSize: "0.82rem",
  textDecoration: "none",
  cursor: "pointer",
  fontFamily: "inherit",
};

const btnDanger = {
  display: "inline-flex",
  padding: "0.45rem 0.75rem",
  borderRadius: 9,
  border: "1px solid #fecaca",
  background: "#fff",
  color: "#b91c1c",
  fontWeight: 800,
  fontSize: "0.82rem",
  cursor: "pointer",
  fontFamily: "inherit",
};
