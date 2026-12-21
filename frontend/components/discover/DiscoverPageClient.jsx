"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { PublicSiteFooter } from "@/components/landing/PublicSiteFooter";
import { DiscoverEventCard } from "@/components/discover/DiscoverEventCard";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  clearDiscoverReturnHref,
  rememberDiscoverReturnHref,
} from "@/lib/discoverReturn";
import {
  DISCOVER_ACCENT,
  DISCOVER_CATEGORY_TABS,
  DISCOVER_CREATE_HREF,
  DISCOVER_PARTICIPATION_TABS,
  normalizeDiscoverParticipation,
  normalizeDiscoverTab,
  sortDiscoverEventsForAll,
} from "@/lib/discoverUi";
import {
  buildDiscoverSearchParams,
  discoverHrefFromParams,
  hasActiveDiscoverFilters,
  parseDiscoverSearchParams,
} from "@/lib/discoverUrlState";
import { marketingContentShellStyle } from "@/lib/marketingLayout";

const PAGE_SIZE = 12;
const THEMES_MOBILE_MQ = "(max-width: 799px)";
const SEARCH_PLACEHOLDER_DESKTOP = "Rechercher un événement, un lieu, un mot-clé…";
const SEARCH_PLACEHOLDER_MOBILE = "Rechercher un événement…";

/**
 * Conserve un favori modifié localement si le rechargement SSR→client
 * est arrivé après un clic (course réseau).
 * @param {Array<Record<string, any>>} fetched
 * @param {Array<Record<string, any>>} previous
 */
function mergeDiscoverFavoriteFlags(fetched, previous) {
  const prevById = new Map(
    (Array.isArray(previous) ? previous : []).map((row) => [
      row.id,
      Boolean(row?.isFavorite || row?.favorited),
    ]),
  );
  return (Array.isArray(fetched) ? fetched : []).map((row) => {
    if (!prevById.has(row.id)) return row;
    return { ...row, isFavorite: prevById.get(row.id) };
  });
}

/**
 * Lot A socle + Lot B parcours/filtres (URL, reset, favoris, thèmes chevrons, retour).
 * Lot C SEO — bootstrap SSR optionnel (contenu HTML initial pour moteurs).
 * @param {{
 *   ssrHub?: {
 *     events?: Array<Record<string, any>>;
 *     liveNow?: Array<Record<string, any>>;
 *     allOffsets?: {
 *       upcoming: number | null;
 *       finished: number | null;
 *       upcomingHasMore: boolean;
 *       finishedHasMore: boolean;
 *     };
 *     hasMore?: boolean;
 *   } | null;
 * }} [props]
 */
function DiscoverPageClientInner({ ssrHub = null } = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initial = parseDiscoverSearchParams(searchParams);
  const filtersOnLoad = hasActiveDiscoverFilters(initial);
  const canUseSsr =
    Boolean(ssrHub) &&
    !filtersOnLoad &&
    initial.category === "all" &&
    initial.participation === "all";
  const [category, setCategory] = useState(
    /** @type {"all"|"upcoming"|"live"|"finished"} */ (initial.category),
  );
  const [q, setQ] = useState(initial.q);
  const [qDebounced, setQDebounced] = useState(initial.q);
  const [city, setCity] = useState(initial.city);
  const [cityDebounced, setCityDebounced] = useState(initial.city);
  const [theme, setTheme] = useState(initial.theme);
  const [participation, setParticipation] = useState(
    /** @type {"all"|"polls"|"quiz"|"contest"} */ (initial.participation),
  );
  const [favoritesOnly, setFavoritesOnly] = useState(initial.favorites);
  const [themes, setThemes] = useState(
    /** @type {Array<{id:string,slug:string,label:string}>} */ ([]),
  );
  const [events, setEvents] = useState(
    /** @type {Array<Record<string, any>>} */ (
      canUseSsr && Array.isArray(ssrHub?.events) ? ssrHub.events : []
    ),
  );
  const [liveNow, setLiveNow] = useState(
    /** @type {Array<Record<string, any>>} */ (
      canUseSsr && Array.isArray(ssrHub?.liveNow) ? ssrHub.liveNow : []
    ),
  );
  const [loading, setLoading] = useState(!canUseSsr);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [hasMore, setHasMore] = useState(
    canUseSsr ? Boolean(ssrHub?.hasMore) : false,
  );
  const [nextOffset, setNextOffset] = useState(
    /** @type {number|null} */ (null),
  );
  const [allOffsets, setAllOffsets] = useState(
    canUseSsr && ssrHub?.allOffsets
      ? ssrHub.allOffsets
      : {
          upcoming: /** @type {number|null} */ (null),
          finished: /** @type {number|null} */ (null),
          upcomingHasMore: false,
          finishedHasMore: false,
        },
  );
  const allOffsetsRef = useRef(allOffsets);
  allOffsetsRef.current = allOffsets;
  const skipSsrFetchRef = useRef(canUseSsr);
  const favoriteMutationGenRef = useRef(0);
  const [searchPlaceholder, setSearchPlaceholder] = useState(
    SEARCH_PLACEHOLDER_DESKTOP,
  );
  const [isAuthed, setIsAuthed] = useState(false);
  const [favoriteBusyId, setFavoriteBusyId] = useState(
    /** @type {string|null} */ (null),
  );
  const themesScrollRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const [themesCanScrollLeft, setThemesCanScrollLeft] = useState(false);
  const [themesCanScrollRight, setThemesCanScrollRight] = useState(false);
  const skipUrlWriteRef = useRef(true);
  const lastWrittenHrefRef = useRef(
    discoverHrefFromParams(
      buildDiscoverSearchParams({
        category: initial.category,
        q: initial.q,
        city: initial.city,
        theme: initial.theme,
        participation: initial.participation,
        favorites: initial.favorites,
      }),
    ),
  );
  const currentDiscoverHref = discoverHrefFromParams(
    buildDiscoverSearchParams({
      category,
      q: qDebounced,
      city: cityDebounced,
      theme,
      participation,
      favorites: favoritesOnly,
    }),
  );
  const loginNext = currentDiscoverHref;
  const filtersActive = hasActiveDiscoverFilters({
    category,
    q: qDebounced,
    city: cityDebounced,
    theme,
    participation,
    favorites: favoritesOnly,
  });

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
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia(THEMES_MOBILE_MQ);
    const apply = () => {
      setSearchPlaceholder(
        mq.matches ? SEARCH_PLACEHOLDER_MOBILE : SEARCH_PLACEHOLDER_DESKTOP,
      );
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQDebounced(q.trim()), 280);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const t = setTimeout(() => setCityDebounced(city.trim()), 280);
    return () => clearTimeout(t);
  }, [city]);

  // Lot B ter — mémorisation découplée de la sync URL (évite href obsolète).
  useLayoutEffect(() => {
    rememberDiscoverReturnHref(currentDiscoverHref);
  }, [currentDiscoverHref]);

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
        participation,
        favorites: favoritesOnly,
      }),
    );
    if (href === lastWrittenHrefRef.current) return;
    lastWrittenHrefRef.current = href;
    router.replace(href, { scroll: false });
  }, [category, qDebounced, cityDebounced, theme, participation, favoritesOnly, router]);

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
    setParticipation(next.participation);
    setFavoritesOnly(next.favorites);
  }, [searchParams]);

  /** Snapshot synchrone des filtres actifs juste avant d’ouvrir un mini-site. */
  const persistReturnHrefNow = useCallback(() => {
    const href = discoverHrefFromParams(
      buildDiscoverSearchParams({
        category,
        q: qDebounced,
        city: cityDebounced,
        theme,
        participation,
        favorites: favoritesOnly,
      }),
    );
    rememberDiscoverReturnHref(href);
  }, [category, qDebounced, cityDebounced, theme, participation, favoritesOnly]);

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
      if (participation && participation !== "all") {
        params.set("participation", participation);
      }
      if (favoritesOnly) params.set("favorites", "1");
      return params;
    },
    [qDebounced, cityDebounced, theme, participation, favoritesOnly],
  );

  const fetchCategoryPage = useCallback(
    async (cat, offset) => {
      const res = await adminFetch(
        `${apiBaseBrowser()}/discover/events?${buildParams(cat, offset).toString()}`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => ({}));
      if (res.status === 401 && favoritesOnly) {
        setIsAuthed(false);
        const nextHref = discoverHrefFromParams(
          buildDiscoverSearchParams({
            category,
            q: qDebounced,
            city: cityDebounced,
            theme,
            participation,
            favorites: true,
          }),
        );
        router.push(`/login?next=${encodeURIComponent(nextHref)}`);
        throw new Error("Connexion requise pour filtrer vos favoris.");
      }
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
    [
      buildParams,
      category,
      cityDebounced,
      favoritesOnly,
      participation,
      qDebounced,
      router,
      theme,
    ],
  );

  const fetchPage = useCallback(
    async ({ offset = 0, append = false, silent = false } = {}) => {
      const mutationGenAtStart = favoriteMutationGenRef.current;
      if (append) setLoadingMore(true);
      else if (!silent) {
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
            const preferLocalFavorites =
              silent && favoriteMutationGenRef.current !== mutationGenAtStart;
            const nextGrid = sortDiscoverEventsForAll([
              ...upRes.events,
              ...finRes.events,
            ]);
            if (preferLocalFavorites) {
              setLiveNow((prev) =>
                mergeDiscoverFavoriteFlags(liveRes.events, prev),
              );
              setEvents((prev) => mergeDiscoverFavoriteFlags(nextGrid, prev));
            } else {
              setLiveNow(liveRes.events);
              setEvents(nextGrid);
            }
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
          const preferLocalFavorites =
            silent &&
            !append &&
            favoriteMutationGenRef.current !== mutationGenAtStart;
          setEvents((prev) => {
            if (append) return [...prev, ...page.events];
            if (preferLocalFavorites) {
              return mergeDiscoverFavoriteFlags(page.events, prev);
            }
            return page.events;
          });
          setHasMore(page.hasMore);
          setNextOffset(page.nextOffset);
        }
      } catch (e) {
        if (!append && !silent) {
          setEvents([]);
          setLiveNow([]);
          setHasMore(false);
          setNextOffset(null);
        }
        if (!silent) {
          setError(e?.message || "Impossible de charger les événements.");
        }
      } finally {
        if (!silent) setLoading(false);
        setLoadingMore(false);
      }
    },
    [category, fetchCategoryPage],
  );

  useEffect(() => {
    if (skipSsrFetchRef.current) {
      skipSsrFetchRef.current = false;
      // Hub SSR anonyme (sans cookie) : recharger /discover/events avec la session
      // pour rétablir isFavorite après F5, sans masquer la liste déjà affichée.
      void fetchPage({ offset: 0, append: false, silent: true });
      return;
    }
    void fetchPage({ offset: 0, append: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recharger sur filtres / onglet
  }, [category, qDebounced, cityDebounced, theme, participation, favoritesOnly]);

  const updateThemesScrollHints = useCallback(() => {
    const el = themesScrollRef.current;
    if (!el || typeof window === "undefined") {
      setThemesCanScrollLeft(false);
      setThemesCanScrollRight(false);
      return;
    }
    if (!window.matchMedia(THEMES_MOBILE_MQ).matches) {
      setThemesCanScrollLeft(false);
      setThemesCanScrollRight(false);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 2) {
      setThemesCanScrollLeft(false);
      setThemesCanScrollRight(false);
      return;
    }
    setThemesCanScrollLeft(el.scrollLeft > 2);
    setThemesCanScrollRight(el.scrollLeft < maxScroll - 2);
  }, []);

  const scrollThemesBy = useCallback(
    (direction) => {
      const el = themesScrollRef.current;
      if (!el) return;
      const delta = Math.max(120, Math.round(el.clientWidth * 0.65));
      el.scrollBy({ left: direction * delta, behavior: "smooth" });
      window.setTimeout(updateThemesScrollHints, 220);
    },
    [updateThemesScrollHints],
  );

  useEffect(() => {
    const el = themesScrollRef.current;
    if (!el || typeof window === "undefined") return undefined;
    const onScroll = () => updateThemesScrollHints();
    const onResize = () => updateThemesScrollHints();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updateThemesScrollHints())
        : null;
    ro?.observe(el);
    const t = window.setTimeout(updateThemesScrollHints, 80);
    const t2 = window.setTimeout(updateThemesScrollHints, 320);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      window.clearTimeout(t);
      window.clearTimeout(t2);
    };
  }, [themes.length, updateThemesScrollHints]);

  const patchFavoriteInList = (list, eventId, value) =>
    list.map((row) =>
      row.id === eventId ? { ...row, isFavorite: value } : row,
    );

  const toggleFavorite = useCallback(
    async (event) => {
      const eventId = typeof event?.id === "string" ? event.id : "";
      if (!eventId) return;
      if (!isAuthed) {
        router.push(`/login?next=${encodeURIComponent(loginNext)}`);
        return;
      }
      const currently = Boolean(event?.isFavorite || event?.favorited);
      favoriteMutationGenRef.current += 1;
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
          router.push(`/login?next=${encodeURIComponent(loginNext)}`);
          return;
        }
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body?.error || `Erreur ${res.status}`);
        }
        const nextFav = Boolean(body?.favorited);
        setEvents((prev) => patchFavoriteInList(prev, eventId, nextFav));
        setLiveNow((prev) => patchFavoriteInList(prev, eventId, nextFav));
        if (favoritesOnly && !nextFav) {
          setEvents((prev) => prev.filter((row) => row.id !== eventId));
          setLiveNow((prev) => prev.filter((row) => row.id !== eventId));
        }
      } catch (e) {
        setEvents((prev) => patchFavoriteInList(prev, eventId, currently));
        setLiveNow((prev) => patchFavoriteInList(prev, eventId, currently));
        setError(e?.message || "Impossible de mettre à jour le favori.");
      } finally {
        setFavoriteBusyId(null);
      }
    },
    [favoritesOnly, isAuthed, loginNext, router],
  );

  const resetFilters = useCallback(() => {
    clearDiscoverReturnHref();
    rememberDiscoverReturnHref("/discover");
    setCategory("all");
    setQ("");
    setQDebounced("");
    setCity("");
    setCityDebounced("");
    setTheme("");
    setParticipation("all");
    setFavoritesOnly(false);
  }, []);

  const onToggleFavoritesOnly = useCallback(() => {
    if (!favoritesOnly && !isAuthed) {
      const nextHref = discoverHrefFromParams(
        buildDiscoverSearchParams({
          category,
          q: qDebounced,
          city: cityDebounced,
          theme,
          participation,
          favorites: true,
        }),
      );
      router.push(`/login?next=${encodeURIComponent(nextHref)}`);
      return;
    }
    setFavoritesOnly((v) => !v);
  }, [
    category,
    cityDebounced,
    favoritesOnly,
    isAuthed,
    participation,
    qDebounced,
    router,
    theme,
  ]);

  const showLiveSection = category === "all" && liveNow.length > 0;
  const gridEvents = events;

  const emptyHint = (() => {
    if (
      favoritesOnly &&
      (qDebounced ||
        cityDebounced ||
        theme ||
        participation !== "all" ||
        category !== "all")
    ) {
      return "Aucun favori ne correspond à ces filtres. Élargissez la recherche, changez de thème, de type de participation ou d’onglet, ou désactivez « Uniquement favoris ».";
    }
    if (favoritesOnly) {
      return "Vous n’avez pas encore de favoris publics. Parcourez l’annuaire et touchez le cœur sur une carte pour en ajouter.";
    }
    if (qDebounced || cityDebounced || theme || participation !== "all") {
      return "Aucun événement ne correspond à votre recherche. Essayez un autre thème, un autre type de participation, une autre ville, ou élargissez les mots-clés.";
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

  const emptyTitle = favoritesOnly
    ? "Aucun favori ici"
    : qDebounced || cityDebounced || theme || participation !== "all"
      ? "Aucun résultat"
      : "Rien à afficher ici";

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
                placeholder={searchPlaceholder}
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
          <div className="av-discover-themes-head">
            <p className="av-discover-themes-label">Thèmes</p>
            {filtersActive ? (
              <button
                type="button"
                className="av-discover-reset"
                onClick={resetFilters}
              >
                Réinitialiser les filtres
              </button>
            ) : null}
          </div>
          <div className="av-discover-themes-rail">
            {themesCanScrollLeft ? (
              <button
                type="button"
                className="av-discover-themes-chevron av-discover-themes-chevron--left"
                aria-label="Thèmes précédents"
                onClick={() => scrollThemesBy(-1)}
              >
                ‹
              </button>
            ) : null}
            <div
              ref={themesScrollRef}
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
                      active
                        ? "av-discover-theme is-active"
                        : "av-discover-theme"
                    }
                    aria-pressed={active}
                    onClick={() => setTheme(active ? "" : value)}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
            {themesCanScrollRight ? (
              <button
                type="button"
                className="av-discover-themes-chevron av-discover-themes-chevron--right"
                aria-label="Thèmes suivants"
                onClick={() => scrollThemesBy(1)}
              >
                ›
              </button>
            ) : null}
          </div>
        </div>

        <div className="av-discover-participation-wrap">
          <p className="av-discover-themes-label" id="discover-participation-label">
            Type de participation
          </p>
          <div
            className="av-discover-participation"
            role="list"
            aria-labelledby="discover-participation-label"
          >
            {DISCOVER_PARTICIPATION_TABS.map((tab) => {
              const active = participation === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="listitem"
                  className={
                    active
                      ? "av-discover-participation-btn is-active"
                      : "av-discover-participation-btn"
                  }
                  aria-pressed={active}
                  onClick={() =>
                    setParticipation(normalizeDiscoverParticipation(tab.id))
                  }
                >
                  <span className="av-discover-participation-icon" aria-hidden>
                    <DiscoverParticipationIcon name={tab.icon} />
                  </span>
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="av-discover-toolbar">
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
          <button
            type="button"
            className={
              favoritesOnly
                ? "av-discover-fav-filter is-active"
                : "av-discover-fav-filter"
            }
            aria-pressed={favoritesOnly}
            onClick={onToggleFavoritesOnly}
          >
            <span aria-hidden className="av-discover-fav-filter-icon">
              ♥
            </span>
            Uniquement favoris
          </button>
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
                  isFavorite={Boolean(ev.isFavorite || ev.favorited)}
                  favoriteBusy={favoriteBusyId === ev.id}
                  onToggleFavorite={toggleFavorite}
                  onNavigateToMiniSite={persistReturnHrefNow}
                />
              ))}
            </div>
          </section>
        ) : null}

        {!loading && !error && gridEvents.length === 0 && !showLiveSection ? (
          <div className="av-discover-empty">
            <p className="av-discover-empty-title">{emptyTitle}</p>
            <p className="av-discover-empty-body">{emptyHint}</p>
            {filtersActive ? (
              <button
                type="button"
                className="av-discover-reset av-discover-reset--empty"
                onClick={resetFilters}
              >
                Réinitialiser les filtres
              </button>
            ) : null}
          </div>
        ) : null}

        {!loading && gridEvents.length > 0 ? (
          <div className="av-discover-grid">
            {gridEvents.map((ev) => (
              <DiscoverEventCard
                key={ev.id}
                event={ev}
                isFavorite={Boolean(ev.isFavorite || ev.favorited)}
                favoriteBusy={favoriteBusyId === ev.id}
                onToggleFavorite={toggleFavorite}
                onNavigateToMiniSite={persistReturnHrefNow}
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

      <PublicSiteFooter />

      <style>{discoverPageCss}</style>
    </div>
  );
}

const participationIconStroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

/**
 * Icônes du filtre Type de participation (trait AVOTE, noms Lucide proposés).
 * @param {{ name?: string }} props
 */
function DiscoverParticipationIcon({ name }) {
  if (name === "Chart") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M4.5 19.2h15" {...participationIconStroke} />
        <path d="M8 16.4v-5.2" {...participationIconStroke} />
        <path d="M12 16.4V6.8" {...participationIconStroke} />
        <path d="M16 16.4v-3.6" {...participationIconStroke} />
      </svg>
    );
  }
  if (name === "CircleHelp") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
        <circle cx="12" cy="12" r="8.2" {...participationIconStroke} />
        <path
          d="M9.6 9.4a2.4 2.4 0 0 1 4.5.9c0 1.4-1.4 2-2.1 2.5"
          {...participationIconStroke}
        />
        <circle cx="12" cy="16.2" r="0.85" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === "Trophy") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M8 4.5h8v4.2a4 4 0 0 1-8 0V4.5Z"
          {...participationIconStroke}
        />
        <path
          d="M8 6.2H5.8A1.8 1.8 0 0 0 4 8v.4A3.2 3.2 0 0 0 7.2 11.6"
          {...participationIconStroke}
        />
        <path
          d="M16 6.2h2.2A1.8 1.8 0 0 1 20 8v.4a3.2 3.2 0 0 1-3.2 3.2"
          {...participationIconStroke}
        />
        <path d="M12 12.8v2.4" {...participationIconStroke} />
        <path d="M9.2 19.5h5.6" {...participationIconStroke} />
        <path d="M10 15.2h4v2.2a2 2 0 0 1-4 0v-2.2Z" {...participationIconStroke} />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4.2" y="4.2" width="6.4" height="6.4" rx="1.2" {...participationIconStroke} />
      <rect x="13.4" y="4.2" width="6.4" height="6.4" rx="1.2" {...participationIconStroke} />
      <rect x="4.2" y="13.4" width="6.4" height="6.4" rx="1.2" {...participationIconStroke} />
      <rect x="13.4" y="13.4" width="6.4" height="6.4" rx="1.2" {...participationIconStroke} />
    </svg>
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
 * @param {{
 *   ssrHub?: {
 *     events?: Array<Record<string, any>>;
 *     liveNow?: Array<Record<string, any>>;
 *     allOffsets?: {
 *       upcoming: number | null;
 *       finished: number | null;
 *       upcomingHasMore: boolean;
 *       finishedHasMore: boolean;
 *     };
 *     hasMore?: boolean;
 *   } | null;
 * }} [props]
 */
export function DiscoverPageClient({ ssrHub = null } = {}) {
  return (
    <Suspense fallback={<DiscoverPageFallback />}>
      <DiscoverPageClientInner ssrHub={ssrHub} />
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
  .av-discover-themes-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    margin: 0 0 0.45rem;
  }
  .av-discover-themes-label {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #94a3b8;
  }
  .av-discover-reset {
    border: none;
    background: transparent;
    color: ${DISCOVER_ACCENT};
    font-weight: 750;
    font-size: 0.78rem;
    cursor: pointer;
    padding: 0;
    text-decoration: underline;
    text-underline-offset: 2px;
    white-space: nowrap;
  }
  .av-discover-reset--empty {
    margin-top: 0.85rem;
  }
  .av-discover-themes-rail {
    display: flex;
    align-items: stretch;
    min-width: 0;
  }
  .av-discover-themes {
    display: flex;
    flex: 1 1 auto;
    flex-wrap: nowrap;
    gap: 0.45rem;
    min-width: 0;
    overflow-x: auto;
    overflow-y: hidden;
    padding-bottom: 0;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    -ms-overflow-style: none;
  }
  .av-discover-themes::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }
  .av-discover-themes-chevron {
    display: none;
    flex: 0 0 2.1rem;
    width: 2.1rem;
    align-items: center;
    justify-content: center;
    border: none;
    background: color-mix(in srgb, ${DISCOVER_ACCENT} 8%, #f8fafc);
    color: #334155;
    font-size: 1.25rem;
    line-height: 1;
    cursor: pointer;
    padding: 0;
  }
  .av-discover-themes-chevron--left {
    border-right: 1px solid #e2e8f0;
    border-radius: 10px 0 0 10px;
  }
  .av-discover-themes-chevron--right {
    border-left: 1px solid #e2e8f0;
    border-radius: 0 10px 10px 0;
  }
  @media (max-width: 799px) {
    .av-discover-themes-chevron {
      display: inline-flex;
    }
  }
  @media (min-width: 800px) {
    .av-discover-themes-rail {
      display: block;
    }
    .av-discover-themes {
      flex-wrap: wrap;
      overflow-x: visible;
      overflow-y: visible;
    }
    .av-discover-themes-chevron {
      display: none !important;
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
  .av-discover-participation-wrap {
    margin: 0 0 0.7rem;
    min-width: 0;
    max-width: 100%;
  }
  .av-discover-participation {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    max-width: 100%;
    overflow: visible;
  }
  @media (max-width: 799px) {
    .av-discover-participation {
      gap: 0.28rem;
    }
  }
  @media (min-width: 800px) {
    .av-discover-participation {
      flex-wrap: wrap;
      overflow-x: visible;
      overflow-y: visible;
    }
  }
  .av-discover-participation-btn {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.38rem 0.72rem;
    border-radius: 999px;
    border: 1px solid #e2e8f0;
    background: #fff;
    color: #334155;
    font-weight: 750;
    font-size: 0.8rem;
    cursor: pointer;
    white-space: nowrap;
    max-width: 100%;
  }
  @media (max-width: 799px) {
    .av-discover-participation-btn {
      padding: 0.36rem 0.5rem;
      font-size: 0.78rem;
      gap: 0.24rem;
    }
  }
  .av-discover-participation-icon {
    display: inline-flex;
    color: #64748b;
  }
  .av-discover-participation-btn.is-active {
    border-color: color-mix(in srgb, ${DISCOVER_ACCENT} 40%, #e2e8f0);
    background: color-mix(in srgb, ${DISCOVER_ACCENT} 12%, #fff);
    color: ${DISCOVER_ACCENT};
  }
  .av-discover-participation-btn.is-active .av-discover-participation-icon {
    color: ${DISCOVER_ACCENT};
  }
  .av-discover-toolbar {
    position: sticky;
    top: 0;
    z-index: 30;
    margin: 0 0 1.1rem;
    padding: 0.15rem 0 0;
    background: color-mix(in srgb, #ffffff 92%, transparent);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid #e2e8f0;
  }
  .av-discover-tabs {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0;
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
  .av-discover-fav-filter {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    width: 100%;
    margin: 0.15rem 0 0.35rem;
    padding: 0.45rem 0.75rem;
    border-radius: 999px;
    border: 1px solid #e2e8f0;
    background: #fff;
    color: #475569;
    font-weight: 750;
    font-size: 0.82rem;
    cursor: pointer;
  }
  .av-discover-fav-filter-icon {
    color: #94a3b8;
    font-size: 0.9rem;
  }
  .av-discover-fav-filter.is-active {
    border-color: color-mix(in srgb, ${DISCOVER_ACCENT} 45%, #e2e8f0);
    background: color-mix(in srgb, ${DISCOVER_ACCENT} 12%, #fff);
    color: ${DISCOVER_ACCENT};
  }
  .av-discover-fav-filter.is-active .av-discover-fav-filter-icon {
    color: ${DISCOVER_ACCENT};
  }
  @media (min-width: 800px) {
    .av-discover-toolbar {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .av-discover-tabs {
      flex: 1 1 auto;
    }
    .av-discover-fav-filter {
      width: auto;
      flex: 0 0 auto;
      margin: 0 0 0.15rem;
    }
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
