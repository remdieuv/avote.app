"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { DiscoverEventCard } from "@/components/discover/DiscoverEventCard";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  DISCOVER_ACCENT,
  DISCOVER_CATEGORY_TABS,
  DISCOVER_CREATE_HREF,
  normalizeDiscoverTab,
  sortDiscoverEventsForAll,
} from "@/lib/discoverUi";
import {
  buildDiscoverSearchParams,
  discoverHrefFromParams,
  parseDiscoverSearchParams,
} from "@/lib/discoverUrlState";
import { marketingContentShellStyle } from "@/lib/marketingLayout";

const PAGE_SIZE = 12;
const LOGIN_NEXT = "/discover";

/**
 * Lot A — socle UI Découvrir (bandeau, thèmes, onglets Tous, cartes, live).
 * Sync URL existante conservée (Lot 5) ; reset global / lien retour = Lot B.
 */
function DiscoverPageClientInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initial = parseDiscoverSearchParams(searchParams);
  const [category, setCategory] = useState(
    /** @type {"all"|"upcoming"|"live"|"finished"} */ (initial.category),
  );
  const [q, setQ] = useState(initial.q);
  const [qDebounced, setQDebounced] = useState(initial.q);
  const [city, setCity] = useState(initial.city);
  const [cityDebounced, setCityDebounced] = useState(initial.city);
  const [theme, setTheme] = useState(initial.theme);
  const [themes, setThemes] = useState(
    /** @type {Array<{id:string,slug:string,label:string}>} */ ([]),
  );
  const [events, setEvents] = useState(
    /** @type {Array<Record<string, any>>} */ ([]),
  );
  const [liveNow, setLiveNow] = useState(
    /** @type {Array<Record<string, any>>} */ ([]),
  );
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(
    /** @type {number|null} */ (null),
  );
  const [allOffsets, setAllOffsets] = useState({
    upcoming: /** @type {number|null} */ (null),
    finished: /** @type {number|null} */ (null),
    upcomingHasMore: false,
    finishedHasMore: false,
  });
  const allOffsetsRef = useRef(allOffsets);
  allOffsetsRef.current = allOffsets;
  const [isAuthed, setIsAuthed] = useState(false);
  const [favoriteBusyId, setFavoriteBusyId] = useState(
    /** @type {string|null} */ (null),
  );
  const skipUrlWriteRef = useRef(true);
  const lastWrittenHrefRef = useRef(
    discoverHrefFromParams(
      buildDiscoverSearchParams({
        category: initial.category,
        q: initial.q,
        city: initial.city,
        theme: initial.theme,
      }),
    ),
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/auth/me`, {
          cache: "no-store",
        });
        if (!cancelled) setIsAuthed(res.ok);
      } catch {
        if (!cancelled) setIsAuthed(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQDebounced(q.trim()), 280);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const t = setTimeout(() => setCityDebounced(city.trim()), 280);
    return () => clearTimeout(t);
  }, [city]);

  useEffect(() => {
    if (skipUrlWriteRef.current) {
      skipUrlWriteRef.current = false;
      return;
    }
    const href = discoverHrefFromParams(
      buildDiscoverSearchParams({
        category,
        q: qDebounced,
        city: cityDebounced,
        theme,
      }),
    );
    if (href === lastWrittenHrefRef.current) return;
    lastWrittenHrefRef.current = href;
    router.replace(href, { scroll: false });
  }, [category, qDebounced, cityDebounced, theme, router]);

  useEffect(() => {
    const next = parseDiscoverSearchParams(searchParams);
    const href = discoverHrefFromParams(buildDiscoverSearchParams(next));
    if (href === lastWrittenHrefRef.current) return;
    lastWrittenHrefRef.current = href;
    setCategory(next.category);
    setQ(next.q);
    setQDebounced(next.q);
    setCity(next.city);
    setCityDebounced(next.city);
    setTheme(next.theme);
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/discover/themes`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && Array.isArray(body.themes)) {
          setThemes(body.themes);
        }
      } catch {
        /* catalogue optionnel */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const buildParams = useCallback(
    (cat, offset) => {
      const params = new URLSearchParams();
      if (cat && cat !== "all") params.set("category", cat);
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(offset));
      if (qDebounced) params.set("q", qDebounced);
      if (cityDebounced) params.set("city", cityDebounced);
      if (theme) params.set("theme", theme);
      return params;
    },
    [qDebounced, cityDebounced, theme],
  );

  const fetchCategoryPage = useCallback(
    async (cat, offset) => {
      const res = await adminFetch(
        `${apiBaseBrowser()}/discover/events?${buildParams(cat, offset).toString()}`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || `Erreur ${res.status}`);
      }
      return {
        events: Array.isArray(body.events) ? body.events : [],
        hasMore: Boolean(body?.pagination?.hasMore),
        nextOffset:
          typeof body?.pagination?.nextOffset === "number"
            ? body.pagination.nextOffset
            : null,
      };
    },
    [buildParams],
  );

  const fetchPage = useCallback(
    async ({ offset = 0, append = false } = {}) => {
      if (append) setLoadingMore(true);
      else {
        setLoading(true);
        setError(null);
      }
      try {
        if (category === "all") {
          if (!append) {
            const [liveRes, upRes, finRes] = await Promise.all([
              fetchCategoryPage("live", 0),
              fetchCategoryPage("upcoming", 0),
              fetchCategoryPage("finished", 0),
            ]);
            setLiveNow(liveRes.events);
            setEvents(
              sortDiscoverEventsForAll([...upRes.events, ...finRes.events]),
            );
            setAllOffsets({
              upcoming: upRes.nextOffset,
              finished: finRes.nextOffset,
              upcomingHasMore: upRes.hasMore,
              finishedHasMore: finRes.hasMore,
            });
            setHasMore(upRes.hasMore || finRes.hasMore);
            setNextOffset(null);
          } else {
            const current = allOffsetsRef.current;
            let upEvents = [];
            let finEvents = [];
            let nextAll = { ...current };
            if (current.upcomingHasMore && current.upcoming != null) {
              const upRes = await fetchCategoryPage(
                "upcoming",
                current.upcoming,
              );
              upEvents = upRes.events;
              nextAll = {
                ...nextAll,
                upcoming: upRes.nextOffset,
                upcomingHasMore: upRes.hasMore,
              };
            } else if (current.finishedHasMore && current.finished != null) {
              const finRes = await fetchCategoryPage(
                "finished",
                current.finished,
              );
              finEvents = finRes.events;
              nextAll = {
                ...nextAll,
                finished: finRes.nextOffset,
                finishedHasMore: finRes.hasMore,
              };
            }
            setAllOffsets(nextAll);
            setHasMore(nextAll.upcomingHasMore || nextAll.finishedHasMore);
            setEvents((prev) =>
              sortDiscoverEventsForAll([...prev, ...upEvents, ...finEvents]),
            );
          }
        } else {
          setLiveNow([]);
          const page = await fetchCategoryPage(category, offset);
          setEvents((prev) =>
            append ? [...prev, ...page.events] : page.events,
          );
          setHasMore(page.hasMore);
          setNextOffset(page.nextOffset);
        }
      } catch (e) {
        if (!append) {
          setEvents([]);
          setLiveNow([]);
          setHasMore(false);
          setNextOffset(null);
        }
        setError(e?.message || "Impossible de charger les événements.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [category, fetchCategoryPage],
  );

  useEffect(() => {
    void fetchPage({ offset: 0, append: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recharger sur filtres / onglet
  }, [category, qDebounced, cityDebounced, theme]);

  const patchFavoriteInList = (list, eventId, value) =>
    list.map((row) =>
      row.id === eventId ? { ...row, isFavorite: value } : row,
    );

  const toggleFavorite = useCallback(
    async (event) => {
      const eventId = typeof event?.id === "string" ? event.id : "";
      if (!eventId) return;
      if (!isAuthed) {
        router.push(`/login?next=${encodeURIComponent(LOGIN_NEXT)}`);
        return;
      }
      const currently = Boolean(event?.isFavorite || event?.favorited);
      setFavoriteBusyId(eventId);
      setEvents((prev) => patchFavoriteInList(prev, eventId, !currently));
      setLiveNow((prev) => patchFavoriteInList(prev, eventId, !currently));
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/favorite`,
          { method: currently ? "DELETE" : "POST" },
        );
        if (res.status === 401) {
          setIsAuthed(false);
          setEvents((prev) => patchFavoriteInList(prev, eventId, currently));
          setLiveNow((prev) => patchFavoriteInList(prev, eventId, currently));
          router.push(`/login?next=${encodeURIComponent(LOGIN_NEXT)}`);
          return;
        }
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body?.error || `Erreur ${res.status}`);
        }
        const nextFav = Boolean(body?.favorited);
        setEvents((prev) => patchFavoriteInList(prev, eventId, nextFav));
        setLiveNow((prev) => patchFavoriteInList(prev, eventId, nextFav));
      } catch (e) {
        setEvents((prev) => patchFavoriteInList(prev, eventId, currently));
        setLiveNow((prev) => patchFavoriteInList(prev, eventId, currently));
        setError(e?.message || "Impossible de mettre à jour le favori.");
      } finally {
        setFavoriteBusyId(null);
      }
    },
    [isAuthed, router],
  );

  const showLiveSection = category === "all" && liveNow.length > 0;
  const gridEvents = events;

  const emptyHint = (() => {
    if (qDebounced || cityDebounced || theme) {
      return "Aucun événement ne correspond à votre recherche. Essayez un autre thème, une autre ville, ou élargissez les mots-clés.";
    }
    if (category === "live") {
      return "Aucun événement en direct pour le moment. Revenez bientôt, ou explorez les événements à venir.";
    }
    if (category === "finished") {
      return "Pas encore de souvenirs publics. Les événements terminés avec une page de l’événement apparaîtront ici.";
    }
    if (category === "upcoming") {
      return "Aucun événement à venir pour l’instant. Les organisateurs AVOTE publieront bientôt leurs prochains rendez-vous.";
    }
    return "Aucun événement public pour l’instant. Les organisateurs AVOTE publieront bientôt leurs prochains rendez-vous.";
  })();

  const onLoadMore = () => {
    if (category === "all") {
      void fetchPage({ append: true });
      return;
    }
    if (nextOffset != null) {
      void fetchPage({ offset: nextOffset, append: true });
    }
  };

  return (
    <div className="av-discover-page">
      <LandingHeader />
      <main style={marketingContentShellStyle({ paddingTop: 0, paddingBottom: 0 })}>
        <section
          className="av-discover-bandeau"
          aria-labelledby="discover-title"
        >
          <p className="av-discover-kicker">AVOTE</p>
          <h1 id="discover-title" className="av-discover-h1">
            Découvrez les événements participatifs
          </h1>
          <p className="av-discover-lead">
            Votes, quiz et échanges en direct — partout où le public décide.
          </p>
          <form
            className="av-discover-search-row"
            onSubmit={(e) => e.preventDefault()}
          >
            <label className="av-discover-search">
              <span className="av-sr-only">Rechercher un événement</span>
              <span className="av-discover-search-icon" aria-hidden>
                <SearchIcon />
              </span>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Rechercher un événement, un lieu, un mot-clé…"
                aria-label="Rechercher un événement, un lieu, un mot-clé"
              />
            </label>
            <label className="av-discover-city">
              <span className="av-sr-only">Ville</span>
              <span className="av-discover-search-icon" aria-hidden>
                <PinIcon />
              </span>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ville"
                aria-label="Filtrer par ville"
              />
            </label>
            <Link href={DISCOVER_CREATE_HREF} className="av-discover-cta">
              Créer mon événement
            </Link>
          </form>
        </section>

        <div className="av-discover-themes-wrap">
          <p className="av-discover-themes-label">Thèmes</p>
          <div
            className="av-discover-themes"
            role="list"
            aria-label="Thèmes"
          >
            <button
              type="button"
              role="listitem"
              className={
                !theme
                  ? "av-discover-theme is-active"
                  : "av-discover-theme"
              }
              aria-pressed={!theme}
              onClick={() => setTheme("")}
            >
              Tous les thèmes
            </button>
            {themes.map((t) => {
              const value = t.slug || t.id;
              const active = theme === value;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="listitem"
                  className={
                    active ? "av-discover-theme is-active" : "av-discover-theme"
                  }
                  aria-pressed={active}
                  onClick={() => setTheme(active ? "" : value)}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="av-discover-tabs"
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
                aria-label={
                  tab.id === "finished"
                    ? "Terminés — souvenirs des événements publics clôturés"
                    : tab.label
                }
                className={
                  active ? "av-discover-tab is-active" : "av-discover-tab"
                }
                onClick={() =>
                  setCategory(
                    /** @type {"all"|"upcoming"|"live"|"finished"} */ (
                      normalizeDiscoverTab(tab.id)
                    ),
                  )
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {error ? (
          <p className="av-discover-error" role="alert">
            {error}
          </p>
        ) : null}

        {loading ? (
          <p className="av-discover-muted">Chargement des événements…</p>
        ) : null}

        {showLiveSection ? (
          <section
            className="av-discover-live-now"
            aria-labelledby="discover-live-now-title"
          >
            <h2 id="discover-live-now-title" className="av-discover-section-title">
              En direct maintenant
            </h2>
            <div className="av-discover-grid av-discover-grid--live">
              {liveNow.map((ev) => (
                <DiscoverEventCard
                  key={`live-${ev.id}`}
                  event={ev}
                  isFavorite={Boolean(ev.isFavorite)}
                  favoriteBusy={favoriteBusyId === ev.id}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          </section>
        ) : null}

        {!loading && !error && gridEvents.length === 0 && !showLiveSection ? (
          <div className="av-discover-empty">
            <p className="av-discover-empty-title">Rien à afficher ici</p>
            <p className="av-discover-empty-body">{emptyHint}</p>
          </div>
        ) : null}

        {!loading && gridEvents.length > 0 ? (
          <div className="av-discover-grid">
            {gridEvents.map((ev) => (
              <DiscoverEventCard
                key={ev.id}
                event={ev}
                isFavorite={Boolean(ev.isFavorite)}
                favoriteBusy={favoriteBusyId === ev.id}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        ) : null}

        {!loading &&
        hasMore &&
        (category === "all" || nextOffset != null) ? (
          <div className="av-discover-more">
            <button
              type="button"
              disabled={loadingMore}
              onClick={onLoadMore}
              className="av-discover-more-btn"
            >
              {loadingMore ? "Chargement…" : "Voir plus"}
            </button>
          </div>
        ) : null}

        <section className="av-discover-footer-cta">
          <p className="av-discover-footer-title">
            Organisez votre prochain événement participatif
          </p>
          <Link href={DISCOVER_CREATE_HREF} className="av-discover-cta">
            Créer mon événement
          </Link>
        </section>
      </main>

      <style>{discoverPageCss}</style>
    </div>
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

function DiscoverPageFallback() {
  return (
    <div className="av-discover-page">
      <LandingHeader />
      <main style={marketingContentShellStyle({ paddingTop: "1.75rem" })}>
        <p style={{ color: "#64748b", fontWeight: 600 }}>
          Chargement de l’annuaire…
        </p>
      </main>
      <style>{discoverPageCss}</style>
    </div>
  );
}

/**
 * Wrapper Suspense (useSearchParams).
 */
export function DiscoverPageClient() {
  return (
    <Suspense fallback={<DiscoverPageFallback />}>
      <DiscoverPageClientInner />
    </Suspense>
  );
}

const discoverPageCss = `
  .av-discover-page {
    min-height: 100vh;
    font-family: var(--font-geist-sans), "Segoe UI", ui-sans-serif, system-ui, sans-serif;
    color: #0f172a;
    background:
      radial-gradient(900px 420px at 8% -10%, color-mix(in srgb, ${DISCOVER_ACCENT} 16%, transparent), transparent 70%),
      linear-gradient(180deg, #f8fafc 0%, #ffffff 42%);
    overflow-x: hidden;
  }
  .av-sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0,0,0,0);
    white-space: nowrap;
    border: 0;
  }
  .av-discover-bandeau {
    padding: 1.35rem 0 1.1rem;
    width: 100%;
    max-width: none;
    min-height: 0;
  }
  @media (min-width: 900px) {
    .av-discover-bandeau {
      padding: 1.6rem 0 1.25rem;
      min-height: 220px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      box-sizing: border-box;
    }
  }
  .av-discover-kicker {
    margin: 0;
    font-size: 0.78rem;
    font-weight: 850;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${DISCOVER_ACCENT};
    max-width: 760px;
  }
  .av-discover-h1 {
    margin: 0.35rem 0 0.45rem;
    font-size: clamp(1.55rem, 4.2vw, 2.2rem);
    font-weight: 900;
    letter-spacing: -0.03em;
    line-height: 1.15;
    color: #0f172a;
    max-width: 760px;
  }
  .av-discover-lead {
    margin: 0 0 1rem;
    color: #64748b;
    font-size: 1rem;
    line-height: 1.55;
    max-width: 36rem;
  }
  .av-discover-search-row {
    display: grid;
    gap: 0.65rem;
    align-items: stretch;
    width: 100%;
  }
  @media (min-width: 800px) {
    .av-discover-search-row {
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
    }
    .av-discover-search-row > .av-discover-cta {
      width: 100%;
    }
  }
  .av-discover-search,
  .av-discover-city {
    position: relative;
    display: block;
    min-width: 0;
  }
  .av-discover-search input,
  .av-discover-city input {
    width: 100%;
    min-height: 46px;
    padding: 0.55rem 0.85rem 0.55rem 2.45rem;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, ${DISCOVER_ACCENT} 28%, #e2e8f0);
    background: #fff;
    font-size: 0.92rem;
    color: #0f172a;
    box-sizing: border-box;
    text-overflow: clip;
    overflow: visible;
  }
  .av-discover-search input::placeholder,
  .av-discover-city input::placeholder {
    text-overflow: clip;
    overflow: visible;
    white-space: nowrap;
  }
  .av-discover-search input:focus,
  .av-discover-city input:focus {
    outline: 2px solid color-mix(in srgb, ${DISCOVER_ACCENT} 45%, transparent);
    outline-offset: 1px;
  }
  .av-discover-search-icon {
    position: absolute;
    left: 0.85rem;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    display: inline-flex;
    pointer-events: none;
  }
  .av-discover-cta {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 46px;
    padding: 0.55rem 1.1rem;
    border-radius: 12px;
    background: ${DISCOVER_ACCENT};
    color: #fff;
    font-weight: 800;
    font-size: 0.92rem;
    text-decoration: none;
    border: 1px solid ${DISCOVER_ACCENT};
    white-space: nowrap;
    box-sizing: border-box;
  }
  .av-discover-themes-wrap {
    margin: 0.35rem 0 0.75rem;
    min-width: 0;
  }
  .av-discover-themes-label {
    margin: 0 0 0.45rem;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #94a3b8;
  }
  .av-discover-themes {
    display: flex;
    flex-wrap: nowrap;
    gap: 0.45rem;
    overflow-x: auto;
    overflow-y: hidden;
    padding-bottom: 0;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    -ms-overflow-style: none;
  }
  .av-discover-themes::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }
  @media (min-width: 800px) {
    .av-discover-themes {
      flex-wrap: wrap;
      overflow-x: visible;
      overflow-y: visible;
    }
  }
  .av-discover-theme {
    flex: 0 0 auto;
    padding: 0.42rem 0.8rem;
    border-radius: 999px;
    border: 1px solid #e2e8f0;
    background: #fff;
    color: #334155;
    font-weight: 750;
    font-size: 0.82rem;
    cursor: pointer;
  }
  .av-discover-theme.is-active {
    border-color: color-mix(in srgb, ${DISCOVER_ACCENT} 40%, #e2e8f0);
    background: color-mix(in srgb, ${DISCOVER_ACCENT} 12%, #fff);
    color: ${DISCOVER_ACCENT};
  }
  .av-discover-tabs {
    position: sticky;
    top: 0;
    z-index: 30;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0;
    margin: 0 0 1.1rem;
    padding: 0.15rem 0 0;
    background: color-mix(in srgb, #ffffff 92%, transparent);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid #e2e8f0;
  }
  .av-discover-tab {
    min-width: 0;
    padding: 0.7rem 0.25rem;
    border: none;
    background: transparent;
    color: #64748b;
    font-weight: 800;
    font-size: clamp(0.72rem, 2.8vw, 0.9rem);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
  }
  .av-discover-tab.is-active {
    color: ${DISCOVER_ACCENT};
    border-bottom-color: ${DISCOVER_ACCENT};
  }
  .av-discover-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1rem;
    margin-bottom: 1.25rem;
  }
  @media (min-width: 640px) {
    .av-discover-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (min-width: 1024px) {
    .av-discover-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  .av-discover-grid--live {
    margin-bottom: 0.35rem;
  }
  .av-discover-live-now {
    margin: 0 0 1.5rem;
    padding: 0.85rem 0.9rem 1rem;
    border-radius: 16px;
    background: color-mix(in srgb, ${DISCOVER_ACCENT} 6%, #fff);
    border: 1px solid color-mix(in srgb, ${DISCOVER_ACCENT} 18%, #e2e8f0);
  }
  .av-discover-section-title {
    margin: 0 0 0.85rem;
    font-size: 1.05rem;
    font-weight: 850;
    letter-spacing: -0.02em;
  }
  .av-discover-empty {
    border: 1px dashed #cbd5e1;
    border-radius: 14px;
    padding: 1.75rem 1.25rem;
    background: #f8fafc;
    text-align: center;
    margin-bottom: 1.5rem;
  }
  .av-discover-empty-title {
    margin: 0 0 0.35rem;
    font-weight: 850;
    font-size: 1.05rem;
  }
  .av-discover-empty-body {
    margin: 0 auto;
    color: #64748b;
    line-height: 1.5;
    max-width: 480px;
  }
  .av-discover-error {
    color: #b91c1c;
    font-weight: 700;
  }
  .av-discover-muted {
    color: #64748b;
  }
  .av-discover-more {
    display: flex;
    justify-content: center;
    margin: 0.5rem 0 1.75rem;
  }
  .av-discover-more-btn {
    padding: 0.6rem 1.1rem;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    background: #fff;
    color: #0f172a;
    font-weight: 800;
    font-size: 0.9rem;
    cursor: pointer;
  }
  .av-discover-more-btn:disabled {
    cursor: wait;
    opacity: 0.7;
  }
  .av-discover-footer-cta {
    margin: 0.5rem 0 2.5rem;
    padding: 1.35rem 1.1rem;
    border-radius: 16px;
    background: linear-gradient(135deg, color-mix(in srgb, ${DISCOVER_ACCENT} 10%, #fff), #fff);
    border: 1px solid color-mix(in srgb, ${DISCOVER_ACCENT} 18%, #e2e8f0);
    text-align: center;
    display: grid;
    gap: 0.85rem;
    justify-items: center;
  }
  .av-discover-footer-title {
    margin: 0;
    font-weight: 850;
    font-size: 1.05rem;
    letter-spacing: -0.02em;
  }
  @media (max-width: 430px) {
    .av-discover-lead {
      font-size: 0.95rem;
    }
    .av-discover-cta {
      width: 100%;
    }
  }
`;
