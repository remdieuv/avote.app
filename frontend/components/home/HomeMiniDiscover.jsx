"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DiscoverEventCard } from "@/components/discover/DiscoverEventCard";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { DISCOVER_CATEGORY_TABS, sortDiscoverEventsForAll } from "@/lib/discoverUi";
import {
  HOME_DISCOVER_EMPTY,
  HOME_DISCOVER_EMPTY_FILTERED,
  HOME_DISCOVER_EMPTY_FILTERED_TITLE,
  HOME_DISCOVER_EMPTY_TITLE,
} from "@/lib/homePageContent";
import {
  HOME_MINI_DISCOVER_LIMIT,
  isDiscoverDemoEvent,
  selectHomeMiniDiscoverEvents,
} from "@/lib/homePublicEvents";

/**
 * @param {string} category
 * @param {string} q
 * @param {string} city
 */
async function fetchDiscoverCategory(category, q, city) {
  const params = new URLSearchParams();
  if (category && category !== "all") params.set("category", category);
  params.set("limit", String(HOME_MINI_DISCOVER_LIMIT));
  params.set("offset", "0");
  if (q) params.set("q", q);
  if (city) params.set("city", city);
  const res = await adminFetch(
    `${apiBaseBrowser()}/discover/events?${params.toString()}`,
    { cache: "no-store" },
  );
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error || `Erreur ${res.status}`);
  }
  return Array.isArray(body.events) ? body.events : [];
}

/**
 * Mini-annuaire d’accueil : recherche, filtres de statut, 3 cartes max.
 * @param {{
 *   hub?: {
 *     liveNow?: Array<Record<string, any>>;
 *     events?: Array<Record<string, any>>;
 *   };
 * }} props
 */
export function HomeMiniDiscover({ hub = { liveNow: [], events: [] } }) {
  const [category, setCategory] = useState(
    /** @type {"all"|"upcoming"|"live"|"finished"} */ ("all"),
  );
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [qDebounced, setQDebounced] = useState("");
  const [cityDebounced, setCityDebounced] = useState("");
  const [events, setEvents] = useState(() =>
    selectHomeMiniDiscoverEvents(hub, { category: "all" }),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(/** @type {string|null} */ (null));

  useEffect(() => {
    const t = setTimeout(() => setQDebounced(q.trim()), 280);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const t = setTimeout(() => setCityDebounced(city.trim()), 280);
    return () => clearTimeout(t);
  }, [city]);

  const filtersIdle = category === "all" && !qDebounced && !cityDebounced;

  useEffect(() => {
    if (filtersIdle) {
      setEvents(selectHomeMiniDiscoverEvents(hub, { category: "all" }));
      setError(null);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        if (category === "all") {
          const [live, upcoming, finished] = await Promise.all([
            fetchDiscoverCategory("live", qDebounced, cityDebounced),
            fetchDiscoverCategory("upcoming", qDebounced, cityDebounced),
            fetchDiscoverCategory("finished", qDebounced, cityDebounced),
          ]);
          if (cancelled) return;
          const merged = sortDiscoverEventsForAll([
            ...live,
            ...upcoming,
            ...finished,
          ]);
          setEvents(
            selectHomeMiniDiscoverEvents(
              { liveNow: live, events: merged },
              { category: "all" },
            ),
          );
        } else {
          const rows = await fetchDiscoverCategory(
            category,
            qDebounced,
            cityDebounced,
          );
          if (cancelled) return;
          setEvents(
            selectHomeMiniDiscoverEvents(
              {
                liveNow: category === "live" ? rows : [],
                events: rows,
              },
              { category },
            ),
          );
        }
      } catch (e) {
        if (!cancelled) {
          setEvents([]);
          setError(e?.message || "Impossible de charger les événements.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [category, qDebounced, cityDebounced, filtersIdle, hub]);

  const empty = !loading && !error && events.length === 0;
  const shown = useMemo(() => events.slice(0, HOME_MINI_DISCOVER_LIMIT), [events]);

  return (
    <section
      id="evenements"
      className="home-section"
      aria-labelledby="home-events-heading"
    >
      <div className="home-mini-discover">
        <div className="home-mini-discover-head">
          <p className="how-eyebrow">Événements publics</p>
          <h2 id="home-events-heading" className="home-mini-discover-title">
            À vous de participer !
          </h2>
          <p className="home-mini-discover-lead">
            Recherchez un événement public, filtrez par ville ou par statut,
            puis rejoignez la participation.
          </p>
        </div>

        <form
          className="home-mini-discover-search"
          onSubmit={(e) => e.preventDefault()}
        >
          <label>
            <span className="home-visually-hidden">
              Rechercher un événement ou un mot-clé
            </span>
            <span className="home-mini-discover-icon" aria-hidden>
              <SearchIcon />
            </span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Rechercher un événement ou un mot-clé"
              aria-label="Rechercher un événement ou un mot-clé"
            />
          </label>
          <label>
            <span className="home-visually-hidden">Ville</span>
            <span className="home-mini-discover-icon" aria-hidden>
              <PinIcon />
            </span>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ville"
              aria-label="Filtrer par ville"
            />
          </label>
        </form>

        <div
          className="home-mini-discover-tabs"
          role="tablist"
          aria-label="Statut des événements"
        >
          {DISCOVER_CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={
                  active
                    ? "home-mini-discover-tab is-active"
                    : "home-mini-discover-tab"
                }
                onClick={() =>
                  setCategory(
                    /** @type {"all"|"upcoming"|"live"|"finished"} */ (tab.id),
                  )
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {error ? (
          <p className="home-mini-discover-error" role="alert">
            {error}
          </p>
        ) : null}
        {loading ? (
          <p className="home-mini-discover-status">Chargement des événements…</p>
        ) : null}

        {empty ? (
          <div className="home-mini-discover-empty" role="status">
            <p className="home-mini-discover-empty-title">
              {filtersIdle
                ? HOME_DISCOVER_EMPTY_TITLE
                : HOME_DISCOVER_EMPTY_FILTERED_TITLE}
            </p>
            <p className="home-mini-discover-empty-body">
              {filtersIdle ? HOME_DISCOVER_EMPTY : HOME_DISCOVER_EMPTY_FILTERED}
            </p>
          </div>
        ) : null}

        {!loading && shown.length > 0 ? (
          <div className="home-mini-discover-grid">
            {shown.map((event) => (
              <div
                key={event.id || event.slug}
                className="home-mini-discover-card"
              >
                {isDiscoverDemoEvent(event) ? (
                  <p className="home-mini-discover-demo">
                    Événement de démonstration
                  </p>
                ) : null}
                <DiscoverEventCard event={event} compact />
              </div>
            ))}
          </div>
        ) : null}

        <div className="home-mini-discover-cta">
          <Link href="/discover" className="home-mini-discover-all">
            Voir tous les événements
          </Link>
        </div>
      </div>
    </section>
  );
}

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M16.5 16.5L20 20"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 21s6-5.2 6-10a6 6 0 10-12 0c0 4.8 6 10 6 10z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="11" r="2.2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
