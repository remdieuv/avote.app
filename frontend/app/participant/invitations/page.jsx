"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AccountShell,
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * Mes invitations — réutilise GET /me/invitations (accès souvenirs du compte).
 */
export default function ParticipantInvitationsPage() {
  const [rows, setRows] = useState(/** @type {Array<Record<string, any>>} */ ([]));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string|null} */ (null));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/me/invitations`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setRows([]);
        setError("Session expirée ou non connecté.");
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || `Erreur ${res.status}`);
      }
      setRows(Array.isArray(body.invitations) ? body.invitations : []);
    } catch (e) {
      setRows([]);
      setError(e?.message || "Impossible de charger les invitations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AccountShell>
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Mes invitations</h2>
        <p
          style={{
            margin: "0 0 0.85rem",
            color: "#64748b",
            fontSize: "0.82rem",
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          Événements privés auxquels votre compte a obtenu un accès souvenirs.
          Aucune notification automatique.
        </p>

        {error ? (
          <p
            role="alert"
            style={{
              margin: "0 0 1rem",
              padding: "0.7rem 0.95rem",
              borderRadius: 10,
              background: "#fff7ed",
              border: "1px solid #fed7aa",
              color: "#9a3412",
              fontWeight: 600,
            }}
          >
            {error}
          </p>
        ) : null}

        {loading ? (
          <p style={{ color: "#64748b", margin: 0 }}>Chargement…</p>
        ) : null}

        {!loading && rows.length === 0 ? (
          <div
            style={{
              padding: "1.5rem 1rem",
              borderRadius: 14,
              border: "1px dashed #cbd5e1",
              background: "#f8fafc",
              textAlign: "center",
            }}
          >
            <p style={{ margin: "0 0 0.4rem", fontWeight: 850, color: "#0f172a" }}>
              Aucune invitation pour le moment
            </p>
            <p style={{ margin: 0, color: "#64748b", lineHeight: 1.5 }}>
              Lorsqu’un organisateur vous partage un lien d’accès et un code,
              l’événement apparaîtra ici après validation.
            </p>
          </div>
        ) : null}

        {!loading && rows.length > 0 ? (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {rows.map((row) => {
              const ev = row.event || {};
              return (
                <li
                  key={row.eventId}
                  style={{
                    borderTop: "1px solid #e2e8f0",
                    padding: "0.95rem 0",
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <p style={{ margin: 0, fontWeight: 850 }}>
                      {ev.title || "Événement"}
                    </p>
                    <p
                      style={{
                        margin: "0.25rem 0 0",
                        color: "#64748b",
                        fontSize: "0.84rem",
                      }}
                    >
                      Accès souvenirs accordé
                      {row.grantedAt
                        ? ` · ${new Date(row.grantedAt).toLocaleString("fr-FR")}`
                        : ""}
                    </p>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                    {ev.landingPath ? (
                      <Link
                        href={ev.landingPath}
                        style={{
                          display: "inline-flex",
                          padding: "0.45rem 0.75rem",
                          borderRadius: 9,
                          background: "#1d4ed8",
                          color: "#fff",
                          fontWeight: 800,
                          fontSize: "0.82rem",
                          textDecoration: "none",
                        }}
                      >
                        Voir les souvenirs
                      </Link>
                    ) : ev.invitePath ? (
                      <Link
                        href={ev.invitePath}
                        style={{
                          display: "inline-flex",
                          padding: "0.45rem 0.75rem",
                          borderRadius: 9,
                          background: "#1d4ed8",
                          color: "#fff",
                          fontWeight: 800,
                          fontSize: "0.82rem",
                          textDecoration: "none",
                        }}
                      >
                        Ouvrir l’invitation
                      </Link>
                    ) : null}
                    {ev.joinPath ? (
                      <Link
                        href={ev.joinPath}
                        style={{
                          display: "inline-flex",
                          padding: "0.45rem 0.75rem",
                          borderRadius: 9,
                          border: "1px solid #bfdbfe",
                          background: "#fff",
                          color: "#1d4ed8",
                          fontWeight: 800,
                          fontSize: "0.82rem",
                          textDecoration: "none",
                        }}
                      >
                        Salle live
                      </Link>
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
