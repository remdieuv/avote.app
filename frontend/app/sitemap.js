import {
  canonicalSiteOrigin,
  serverBackendOrigin,
} from "@/lib/siteSeo";

/**
 * Lot C bis SEO — sitemap.xml
 * Statiques : /, /pricing, /discover, /aide, documents légaux
 * + mini-sites publics éligibles (terminés inclus), auto via API.
 * Exclut privés, invitations, ?reh=, filtres Discover.
 * Erreur backend → throw (pas de sitemap tronqué silencieux).
 */
export default async function sitemap() {
  const origin = canonicalSiteOrigin();
  /** @type {Array<{ url: string; lastModified?: string | Date; changeFrequency?: string; priority?: number }>} */
  const entries = [
    {
      url: `${origin}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${origin}/pricing`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${origin}/discover`,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${origin}/aide`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${origin}/mentions-legales`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${origin}/politique-de-confidentialite`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${origin}/cgu`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${origin}/cgv`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const base = serverBackendOrigin();
  const res = await fetch(`${base}/seo/sitemap-events`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `Sitemap : backend /seo/sitemap-events a répondu ${res.status}${
        detail ? ` — ${detail.slice(0, 200)}` : ""
      }`,
    );
  }
  const body = await res.json().catch(() => null);
  if (!body || typeof body !== "object") {
    throw new Error("Sitemap : réponse JSON invalide depuis /seo/sitemap-events");
  }
  const events = Array.isArray(body.events) ? body.events : [];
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

  return entries;
}
