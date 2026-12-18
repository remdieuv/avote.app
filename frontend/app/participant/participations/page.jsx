"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AccountShell,
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

const FILTERS = [
  { id: "all", label: "Toutes" },
  { id: "ongoing", label: "En cours" },
  { id: "finished", label: "Terminées" },
];

/**
 * Mes participations — historique du fait d’avoir participé, sans votes.
 */
export default function ParticipantParticipationsPage() {
  const [rows, setRows] = useState(/** @type {Array<Record<string, any>>} */ ([]));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [filter, setFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/me/participations`, {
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
      setRows(Array.isArray(body.participations) ? body.participations : []);
    } catch (e) {
      setRows([]);
      setError(e?.message || "Impossible de charger les participations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    if (filter === "finished") {
      return rows.filter(
        (r) =>
          r?.event?.discoverCategory === "finished" ||
          r?.event?.statusLabel === "Terminée",
      );
    }
    if (filter === "ongoing") {
      return rows.filter(
        (r) =>
          r?.event?.discoverCategory !== "finished" &&
          r?.event?.statusLabel !== "Terminée",
      );
    }
    return rows;
  }, [rows, filter]);

  return (
    <AccountShell>
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Mes participations</h2>
        <p
          style={{
            margin: "0 0 0.85rem",
            color: "#64748b",
            fontSize: "0.82rem",
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          Événements auxquels vous avez participé en étant connecté. Vos réponses
          de vote ne sont pas associées à votre compte.
        </p>

        <div
          role="tablist"
          aria-label="Filtrer les participations"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.4rem",
            marginBottom: "0.9rem",
          }}
        >
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.id)}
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
              Aucune participation pour le moment
            </p>
            <p style={{ margin: "0 0 1rem", color: "#64748b", lineHeight: 1.5 }}>
              Connectez-vous puis participez à un événement pour le retrouver ici.
            </p>
            <Link href="/discover" style={linkPrimary}>
              Découvrir les événements
            </Link>
          </div>
        ) : null}

        {!loading && rows.length > 0 && visible.length === 0 ? (
          <p style={{ margin: 0, color: "#64748b", fontWeight: 600 }}>
            Aucune participation dans ce filtre.
          </p>
        ) : null}

        {!loading && visible.length > 0 ? (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {visible.map((row) => {
              const ev = row.event || {};
              const org = ev.organizer || {};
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
                      {org.displayName || "Organisateur"}
                      {row.participatedAt
                        ? ` · ${new Date(row.participatedAt).toLocaleString("fr-FR")}`
                        : ""}
                      {ev.statusLabel ? ` · ${ev.statusLabel}` : ""}
                    </p>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                    {ev.landingPath ? (
                      <Link href={ev.landingPath} style={btnPrimary}>
                        Mini-site
                      </Link>
                    ) : null}
                    {ev.joinPath ? (
                      <Link href={ev.joinPath} style={btnGhost}>
                        Participer
                      </Link>
                    ) : null}
                    {ev.resultsPath ? (
                      <Link href={ev.resultsPath} style={btnGhost}>
                        Résultats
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
  textDecoration: "none",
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
};
