/**
 * Rail horizontal type Discover (chevrons + hints scroll).
 * Logique alignée sur DiscoverPageClient — sans coupler Discover.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { computeHorizontalScrollHints } from "@/lib/horizontalScrollHints";

/**
 * @param {{
 *   desktopMq?: string;
 *   activeKey?: string | number | null;
 *   itemCount?: number;
 * }} [opts]
 */
export function useHorizontalScrollRail(opts = {}) {
  const desktopMq = opts.desktopMq || "(min-width: 900px)";
  const activeKey = opts.activeKey;
  const itemCount = opts.itemCount ?? 0;
  const scrollRef = useRef(/** @type {HTMLElement | null} */ (null));
  const activeRef = useRef(/** @type {HTMLElement | null} */ (null));
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollHints = useCallback(() => {
    const el = scrollRef.current;
    if (!el || typeof window === "undefined") {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    if (window.matchMedia(desktopMq).matches) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const hints = computeHorizontalScrollHints(el);
    setCanScrollLeft(hints.canScrollLeft);
    setCanScrollRight(hints.canScrollRight);
  }, [desktopMq]);

  const scrollByDirection = useCallback(
    (direction) => {
      const el = scrollRef.current;
      if (!el) return;
      const delta = Math.max(120, Math.round(el.clientWidth * 0.65));
      el.scrollBy({ left: direction * delta, behavior: "smooth" });
      if (typeof window !== "undefined") {
        window.setTimeout(updateScrollHints, 220);
      }
    },
    [updateScrollHints],
  );

  useEffect(() => {
    const el = scrollRef.current;
    const activeEl = activeRef.current;
    if (!el || typeof window === "undefined") return undefined;

    const desktop = window.matchMedia(desktopMq);
    if (!desktop.matches && activeEl) {
      // Amène la rubrique active dans le viewport du rail — sans scroller la page.
      const target =
        activeEl.offsetLeft -
        Math.max(0, (el.clientWidth - activeEl.offsetWidth) / 2);
      el.scrollTo({
        left: Math.max(0, target),
        behavior: "smooth",
      });
    }

    const onScroll = () => updateScrollHints();
    const onResize = () => updateScrollHints();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updateScrollHints())
        : null;
    ro?.observe(el);

    const t = window.setTimeout(updateScrollHints, 80);
    const t2 = window.setTimeout(updateScrollHints, 320);

    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      window.clearTimeout(t);
      window.clearTimeout(t2);
    };
  }, [activeKey, itemCount, desktopMq, updateScrollHints]);

  return {
    scrollRef,
    activeRef,
    canScrollLeft,
    canScrollRight,
    scrollByDirection,
    updateScrollHints,
  };
}

export { computeHorizontalScrollHints } from "@/lib/horizontalScrollHints";
