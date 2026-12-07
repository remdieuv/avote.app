/**
 * Libellés / formatage de l’historique temporel mini-site (Lot 5).
 */

/** @typedef {"10s" | "1m" | "5m" | "15m" | "1h" | "1d" | "hour" | "day"} HistoryGranularityLike */

/**
 * @param {unknown} raw
 * @returns {"10s" | "1m" | "5m" | "15m" | "1h" | "1d"}
 */
export function normalizeHistoryGranularity(raw) {
  const g = String(raw || "").trim();
  if (g === "hour") return "1h";
  if (g === "day") return "1d";
  if (
    g === "10s" ||
    g === "1m" ||
    g === "5m" ||
    g === "15m" ||
    g === "1h" ||
    g === "1d"
  ) {
    return g;
  }
  return "1m";
}

/**
 * @param {unknown} raw
 */
export function historyGranularityLabelFr(raw) {
  switch (normalizeHistoryGranularity(raw)) {
    case "10s":
      return "10 secondes";
    case "1m":
      return "1 minute";
    case "5m":
      return "5 minutes";
    case "15m":
      return "15 minutes";
    case "1h":
      return "1 heure";
    case "1d":
      return "1 jour";
    default:
      return "automatique";
  }
}

/**
 * @param {string | null | undefined} iso
 * @param {unknown} granularity
 */
export function formatHistoryBucketAxis(iso, granularity) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const g = normalizeHistoryGranularity(granularity);
  if (g === "1d") {
    return d.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
    });
  }
  const day = d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
  const timeOpts =
    g === "10s"
      ? { hour: "2-digit", minute: "2-digit", second: "2-digit" }
      : { hour: "2-digit", minute: "2-digit" };
  const time = d.toLocaleTimeString("fr-FR", timeOpts);
  return `${day} · ${time}`;
}

/**
 * @param {string | null | undefined} iso
 * @param {unknown} granularity
 */
export function formatHistoryBucketTooltip(iso, granularity) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const g = normalizeHistoryGranularity(granularity);
  if (g === "1d") {
    return d.toLocaleDateString("fr-FR", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  return d.toLocaleString("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...(g === "10s" ? { second: "2-digit" } : null),
  });
}
