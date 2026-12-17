import { canonicalSiteOrigin } from "@/lib/siteSeo";

/**
 * Lot C bis SEO — robots.txt
 * Routes techniques : disallow (admin, api, live tooling).
 * Surfaces publiques exclues de l’index (/join, /invite, filtres Discover,
 * mini-sites noindex) restent crawlables pour que Google lise le noindex.
 */
export default function robots() {
  const origin = canonicalSiteOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin/",
          "/admin-internal/",
          "/api/",
          "/login",
          "/register",
          "/forgot-password",
          "/reset-password",
          "/p/",
          "/screen/",
          "/overlay/",
          "/report/",
          "/signaler-contenu-illicite",
        ],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin.replace(/^https?:\/\//, ""),
  };
}
