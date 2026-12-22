export const RATING_SCALE_OPTIONS = [
  { id: "1_5", label: "1 à 5", min: 1, max: 5 },
  { id: "1_10", label: "1 à 10", min: 1, max: 10 },
  { id: "0_10", label: "0 à 10", min: 0, max: 10 },
];

export function normalizeRatingScale(raw) {
  const key = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  if (key === "1_5") return "1_5";
  if (key === "1_10") return "1_10";
  if (key === "0_10") return "0_10";
  return "1_5";
}

export function inferRatingScaleFromLabels(labels) {
  const nums = (Array.isArray(labels) ? labels : [])
    .map((label) => String(label ?? "").trim())
    .filter(Boolean);
  for (const scale of RATING_SCALE_OPTIONS) {
    const expected = ratingScaleLabels(scale.id);
    if (
      nums.length === expected.length &&
      nums.every((label, i) => label === expected[i])
    ) {
      return scale.id;
    }
  }
  return "";
}

export function ratingScaleLabels(scale) {
  const found = RATING_SCALE_OPTIONS.find(
    (item) => item.id === normalizeRatingScale(scale),
  );
  const labels = [];
  for (let n = found.min; n <= found.max; n += 1) labels.push(String(n));
  return labels;
}

export function isRatingType(type) {
  return String(type || "").toUpperCase() === "RATING";
}

export function isRankingType(type) {
  return String(type || "").toUpperCase() === "RANKING";
}

export function stableShuffle(ids, seed) {
  const list = [...ids];
  let state = 2166136261;
  const text = String(seed || "");
  for (let i = 0; i < text.length; i += 1) {
    state ^= text.charCodeAt(i);
    state = Math.imul(state, 16777619);
  }
  for (let i = list.length - 1; i > 0; i -= 1) {
    state = Math.imul(state ^ (state >>> 13), 1274126177);
    const j = Math.abs(state) % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function formatStat(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  return Number(value).toLocaleString("fr-FR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}
