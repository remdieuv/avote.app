/**
 * Placement d’une aide contextuelle dans le viewport, sans débordement.
 */

/**
 * @param {{
 *   anchor: { top: number; left: number; right: number; bottom: number; width: number; height: number };
 *   tip: { width: number; height: number };
 *   viewport: { width: number; height: number };
 *   gap?: number;
 *   pad?: number;
 * }} input
 * @returns {{ top: number; left: number }}
 */
export function placeContextualHelp(input) {
  const anchor = input.anchor;
  const tip = input.tip;
  const viewport = input.viewport;
  const gap = Number.isFinite(input.gap) ? input.gap : 6;
  const pad = Number.isFinite(input.pad) ? input.pad : 8;
  const width = Math.max(0, Number(tip.width) || 0);
  const height = Math.max(0, Number(tip.height) || 0);
  const vw = Math.max(0, Number(viewport.width) || 0);
  const vh = Math.max(0, Number(viewport.height) || 0);

  let left = Number(anchor.left) || 0;
  if (left + width > vw - pad) {
    left = vw - pad - width;
  }
  if (left < pad) left = pad;

  let top = (Number(anchor.bottom) || 0) + gap;
  const above = (Number(anchor.top) || 0) - gap - height;
  const fitsBelow = top + height <= vh - pad;
  if (!fitsBelow && above >= pad) {
    top = above;
  } else if (!fitsBelow) {
    top = Math.max(pad, vh - pad - height);
  }
  if (top < pad) top = pad;

  return { top, left };
}
