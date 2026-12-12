import { canonicalSiteOrigin } from "@/lib/siteSeo";

/**
 * Lot C SEO — robots.txt.
 * Filtres Discover : noindex via metadata (query strings non listables ici).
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
          "/invite/",
          "/join/",
          "/p/",
          "/screen/",
          "/overlay/",
          "/report/",
        ],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin.replace(/^https?:\/\//, ""),
  };
}
