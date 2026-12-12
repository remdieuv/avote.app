import { API_URL } from "@/lib/config";
import { canonicalSiteOrigin } from "@/lib/siteSeo";

/**
 * Lot C SEO — sitemap.xml
 * Inclut /discover + mini-sites publics éligibles (terminés inclus).
 * Exclut privés, invitations, ?reh=, filtres Discover.
 */
export default async function sitemap() {
  const origin = canonicalSiteOrigin();
  /** @type {Array<{ url: string; lastModified?: string | Date; changeFrequency?: string; priority?: number }>} */
  const entries = [
    {
      url: `${origin}/discover`,
      changeFrequency: "hourly",
      priority: 0.9,
    },
  ];

  try {
    const base = String(API_URL).replace(/\/$/, "");
    const res = await fetch(`${base}/seo/sitemap-events`, {
      next: { revalidate: 300 },
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const body = await res.json().catch(() => ({}));
      const events = Array.isArray(body?.events) ? body.events : [];
      for (const ev of events) {
        const path =
          typeof ev?.path === "string" && ev.path.startsWith("/e/")
            ? ev.path.split("?")[0]
            : "";
        if (!path) continue;
        if (path.includes("reh=")) continue;
        /** @type {{ url: string; lastModified?: string; changeFrequency: string; priority: number }} */
        const row = {
          url: `${origin}${path}`,
          changeFrequency: "daily",
          priority: 0.7,
        };
        if (
          typeof ev.lastModified === "string" &&
          ev.lastModified.trim() &&
          !Number.isNaN(new Date(ev.lastModified).getTime())
        ) {
          row.lastModified = ev.lastModified;
        }
        entries.push(row);
      }
    }
  } catch {
    /* sitemap dégradé : au moins /discover */
  }

  return entries;
}
