/**
 * Lot C SEO — fetch SSR annuaire Discover (HTML initial + JSON-LD).
 */

import { sortDiscoverEventsForAll } from "./discoverUi.js";
import { serverBackendOrigin } from "./siteSeo.js";

const PAGE_SIZE = 12;

/**
 * @param {string} category
 * @param {number} [offset]
 */
async function fetchCategory(category, offset = 0) {
  const params = new URLSearchParams();
  if (category && category !== "all") params.set("category", category);
  params.set("limit", String(PAGE_SIZE));
  params.set("offset", String(offset));
  const base = serverBackendOrigin();
  const res = await fetch(`${base}/discover/events?${params.toString()}`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    return { events: [], hasMore: false, nextOffset: null };
  }
  const body = await res.json().catch(() => ({}));
  return {
    events: Array.isArray(body.events) ? body.events : [],
    hasMore: Boolean(body?.pagination?.hasMore),
    nextOffset:
      typeof body?.pagination?.nextOffset === "number"
        ? body.pagination.nextOffset
        : null,
  };
}

/**
 * Charge la première page hub (live + upcoming + finished) pour SSR.
 * @returns {Promise<{
 *   events: Array<Record<string, unknown>>;
 *   liveNow: Array<Record<string, unknown>>;
 *   allOffsets: {
 *     upcoming: number | null;
 *     finished: number | null;
 *     upcomingHasMore: boolean;
 *     finishedHasMore: boolean;
 *   };
 *   hasMore: boolean;
 * }>}
 */
export async function fetchDiscoverHubForSeo() {
  try {
    const [liveRes, upRes, finRes] = await Promise.all([
      fetchCategory("live", 0),
      fetchCategory("upcoming", 0),
      fetchCategory("finished", 0),
    ]);
    return {
      liveNow: liveRes.events,
      events: sortDiscoverEventsForAll([...upRes.events, ...finRes.events]),
      allOffsets: {
        upcoming: upRes.nextOffset,
        finished: finRes.nextOffset,
        upcomingHasMore: upRes.hasMore,
        finishedHasMore: finRes.hasMore,
      },
      hasMore: upRes.hasMore || finRes.hasMore,
    };
  } catch {
    return {
      liveNow: [],
      events: [],
      allOffsets: {
        upcoming: null,
        finished: null,
        upcomingHasMore: false,
        finishedHasMore: false,
      },
      hasMore: false,
    };
  }
}

/**
 * @param {unknown} searchParams
 */
export function discoverSearchParamsFromNext(searchParams) {
  const sp = searchParams && typeof searchParams === "object" ? searchParams : {};
  const get = (k) => {
    const v = /** @type {Record<string, unknown>} */ (sp)[k];
    if (Array.isArray(v)) return String(v[0] ?? "");
    if (v == null) return "";
    return String(v);
  };
  return {
    get,
  };
}
