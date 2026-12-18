"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AccountShell,
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { DiscoverEventCard } from "@/components/discover/DiscoverEventCard";
import {
  PARTICIPANT_FAVORITE_FILTERS,
  filterParticipantFavorites,
} from "@/lib/participantFavorites";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * Mes favoris — même API et cartes que Discover / Mes événements.
 */
export default function ParticipantFavoritesPage() {
  const [favorites, setFavorites] = useState(
    /** @type {Array<Record<string, any>>} */ ([]),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [busyId, setBusyId] = useState(/** @type {string|null} */ (null));
  const [filter, setFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/me/favorites`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setFavorites([]);
        setError("Session expirée ou non connecté.");
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || `Erreur ${res.status}`);
      }
      const list = Array.isArray(body.favorites) ? body.favorites : [];
      setFavorites(
        list
          .map((row) => row?.event)
          .filter((ev) => ev && typeof ev.id === "string"),
      );
    } catch (e) {
      setFavorites([]);
      setError(e?.message || "Impossible de charger les favoris.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const removeFavorite = useCallback(
    async (event) => {
      const eventId = typeof event?.id === "string" ? event.id : "";
      if (!eventId) return;
      setBusyId(eventId);
      setError(null);
      const previous = favorites;
      setFavorites((prev) => prev.filter((ev) => ev.id !== eventId));
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/favorite`,
          { method: "DELETE" },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body?.error || `Erreur ${res.status}`);
        }
      } catch (e) {
        setFavorites(previous);
        setError(e?.message || "Impossible de retirer le favori.");
      } finally {
        setBusyId(null);
      }
    },
    [favorites],
  );

  const visible = useMemo(
    () => filterParticipantFavorites(favorites, filter),
    [favorites, filter],
  );

  return (
    <AccountShell>
      <article style={ACCOUNT_CARD}>
        <h2 style={ACCOUNT_CARD_TITLE}>Mes favoris</h2>
        <p
          style={{
            margin: "0 0 0.85rem",
            color: "#64748b",
            fontSize: "0.82rem",
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          Les mêmes événements que sur Découvrir. Vous pouvez les retirer ici.
        </p>

        <div
          role="tablist"
          aria-label="Filtrer les favoris"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.4rem",
            marginBottom: "0.9rem",
          }}
        >
          {PARTICIPANT_FAVORITE_FILTERS.map((item) => {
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
          <p style={{ color: "#64748b", margin: 0 }}>Chargement des favoris…</p>
        ) : null}

        {!loading && favorites.length === 0 ? (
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
              Aucun favori pour le moment
            </p>
            <p style={{ margin: "0 0 1rem", color: "#64748b", lineHeight: 1.5 }}>
              Parcourez les événements publics et utilisez le cœur pour les
              enregistrer.
            </p>
            <Link href="/discover" style={linkPrimary}>
              Découvrir les événements
            </Link>
          </div>
        ) : null}

        {!loading && favorites.length > 0 && visible.length === 0 ? (
          <p style={{ margin: 0, color: "#64748b", fontWeight: 600 }}>
            Aucun favori dans ce filtre.
          </p>
        ) : null}

        {!loading && visible.length > 0 ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
              gap: "1rem",
            }}
          >
            {visible.map((ev) => (
              <DiscoverEventCard
                key={ev.id}
                event={{ ...ev, isFavorite: true, favorited: true }}
                isFavorite
                favoriteBusy={busyId === ev.id}
                onToggleFavorite={removeFavorite}
              />
            ))}
          </div>
        ) : null}
      </article>
    </AccountShell>
  );
}

const linkPrimary = {
  display: "inline-flex",
  padding: "0.55rem 0.95rem",
  borderRadius: 10,
  background: "#1d4ed8",
  color: "#fff",
  fontWeight: 800,
  textDecoration: "none",
};
