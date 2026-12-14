/**
 * Hints de scroll horizontal (rail type Discover) — pur, testable sans DOM/React.
 * @param {{ scrollLeft: number; scrollWidth: number; clientWidth: number } | null | undefined} el
 * @returns {{ canScrollLeft: boolean; canScrollRight: boolean }}
 */
export function computeHorizontalScrollHints(el) {
  if (!el) return { canScrollLeft: false, canScrollRight: false };
  const maxScroll = el.scrollWidth - el.clientWidth;
  if (maxScroll <= 2) return { canScrollLeft: false, canScrollRight: false };
  return {
    canScrollLeft: el.scrollLeft > 2,
    canScrollRight: el.scrollLeft < maxScroll - 2,
  };
}
