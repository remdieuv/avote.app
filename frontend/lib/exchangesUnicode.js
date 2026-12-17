/**
 * EE.3 — comptage Unicode grapheme-aware (aligné backend eventComments.unicodeLength).
 * @param {unknown} text
 * @returns {number}
 */
export function exchangesUnicodeLength(text) {
  const s = String(text ?? "");
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    try {
      const seg = new Intl.Segmenter("fr", { granularity: "grapheme" });
      let n = 0;
      for (const _ of seg.segment(s)) n += 1;
      return n;
    } catch {
      /* fallthrough */
    }
  }
  return Array.from(s).length;
}

export const EXCHANGES_BODY_MAX = 500;
