# CR — Discover Lot C — SEO et référencement naturel

**Branche :** `cursor/discover-lot-c-seo-9015`  
**Base :** `main` @ `7faef157` (merge #190)  
**Prisma :** non

## État initial

| Surface | Avant |
|---|---|
| `/discover` | Title/description/OG statiques ; pas de canonical ; contenu 100 % client (`loading…` en HTML initial) ; filtres indexables comme le hub |
| `/e/[slug]` | Page `"use client"` ; robots/title via DOM post-fetch ; pas de meta description / OG / canonical / JSON-LD Event |
| Sitemap / robots | Absents |
| `?reh=` | Jamais dans Discover ; risque sitemap si mal construit |

## Corrections

1. **`/discover`** — `generateMetadata` (title optimisé, description, canonical `https://www.avote.app/discover`, OG/Twitter) ; `noindex` si filtres/recherche/favoris ; SSR hub (`ssrHub`) + JSON-LD `CollectionPage` + `ItemList`.
2. **Mini-sites** — wrapper serveur `generateMetadata` + JSON-LD `Event` (champs présents seulement) ; canonical `/e/{slug}` ; enrichissement landing API (`startsAt`, `city`, `organizer`, `format: null`) ; terminés PUBLIC+landing sans invite restent indexables.
3. **Sitemap / robots** — `app/sitemap.js` + `app/robots.js` ; API `GET /seo/sitemap-events` ; layouts `noindex` pour `/join` et `/invite` ; exclusion `?reh=`.
4. **Préservation** — pas de nouveau tracking ; règles visibilité / MODE TEST / publication intactes ; pas de design Lots A/B.

## Fichiers clés

- `frontend/app/discover/page.jsx`, `frontend/app/sitemap.js`, `frontend/app/robots.js`
- `frontend/app/e/[slug]/page.jsx` + `EventLandingPageClient.jsx`
- `frontend/lib/siteSeo.js`, `seoJsonLd.js`, `discoverSeoFetch.js`
- `backend/lib/seoSitemap.js`, `backend/server.js` (`/seo/sitemap-events` + landing SEO fields)
- Tests : `frontend/scripts/test-discover-lot-c-seo.mjs`, `backend/scripts/test-seo-sitemap.mjs`

## Tests exécutés

- `npm run test:discover-lot-c-seo` (frontend)
- `npm run test:discover-ui`
- `npm run test:mini-site-lot1`
- `npm run test:event-landing-nav`
- `npm run test:seo-sitemap` (backend)
- `npm run test:event-visibility`

## Limitations

- Champ produit `format` absent du modèle → jamais inventé dans JSON-LD (`eventAttendanceMode` seulement si format fourni).
- Sitemap plafonné à 5000 événements ; revalidate 300 s.
- Pas de pages SEO ville/thème (hors périmètre).
- Pas de Computer Use / smoke prod.

## Fusion

Aucune fusion sans GO explicite Rémi.
