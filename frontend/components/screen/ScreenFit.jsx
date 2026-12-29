"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

/** Aucun mot n’est coupé tant que le contenu tient à ce facteur ou plus. */
const NO_WORD_BREAK_SCALE = 0.7;
const SEARCH_STEPS = 9;

/**
 * Zone de scène qui ajuste la taille du texte pour occuper la place disponible
 * sans jamais déborder. Le contenu doit être dimensionné en `em` ; les textes
 * longs portent `data-fit-text` et `overflowWrap: SCREEN_FIT_WRAP`.
 *
 * @param {{
 *   children: import("react").ReactNode;
 *   min?: number;
 *   max?: number;
 *   style?: import("react").CSSProperties;
 *   contentStyle?: import("react").CSSProperties;
 * }} props
 */
export function ScreenFit({ children, min = 0.3, max = 1.5, style, contentStyle }) {
  const areaRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const contentRef = useRef(/** @type {HTMLDivElement | null} */ (null));

  const fit = useCallback(() => {
    const area = areaRef.current;
    const content = contentRef.current;
    if (!area || !content || !area.clientHeight) return;

    const fits = (scale, strict) => {
      content.style.setProperty("--fit-wrap", strict ? "normal" : "anywhere");
      content.style.fontSize = `${scale}em`;
      if (content.offsetHeight > area.clientHeight + 1) return false;
      if (content.scrollWidth > content.clientWidth + 1) return false;
      if (!strict) return true;
      return Array.from(content.querySelectorAll("[data-fit-text]")).every(
        (el) => el.scrollWidth <= el.clientWidth + 1,
      );
    };

    const largest = (floor, strict) => {
      if (fits(max, strict)) return max;
      let low = floor;
      let high = max;
      for (let i = 0; i < SEARCH_STEPS; i += 1) {
        const mid = (low + high) / 2;
        if (fits(mid, strict)) low = mid;
        else high = mid;
      }
      return low;
    };

    const strict = fits(Math.min(max, NO_WORD_BREAK_SCALE), true);
    const best = largest(strict ? Math.min(max, NO_WORD_BREAK_SCALE) : min, strict);
    fits(best, strict);
  }, [min, max]);

  useLayoutEffect(() => {
    fit();
  });

  useEffect(() => {
    const area = areaRef.current;
    if (!area || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => fit());
    observer.observe(area);
    return () => observer.disconnect();
  }, [fit]);

  return (
    <div
      ref={areaRef}
      data-testid="screen-fit"
      style={{
        flex: "1 1 0",
        minHeight: 0,
        minWidth: 0,
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "safe center",
        overflow: "hidden",
        ...style,
      }}
    >
      <div
        ref={contentRef}
        style={{
          width: "100%",
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          gap: "1em",
          ...contentStyle,
        }}
      >
        {children}
      </div>
    </div>
  );
}

export const SCREEN_FIT_WRAP = "var(--fit-wrap, anywhere)";
