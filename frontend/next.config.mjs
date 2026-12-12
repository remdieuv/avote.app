/** @type {import('next').NextConfig} */
const nextConfig = {
  /**
   * Pas de rewrites() vers Express.
   * - Prod : navigateur → `/api/backend` → Route Handler → Express
   * - Dev local : `NEXT_PUBLIC_API_BROWSER_BASE=http://localhost:4000`
   *   (navigateur → Express direct ; voir frontend/.env.example)
   */
  /**
   * Lot C ter — apex → www (301). Query string conservée par Next.
   * Compléter côté Vercel : domaine primaire = www.avote.app
   * (redirect plateforme avant l’app si les deux hosts pointent ici).
   */
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "avote.app" }],
        destination: "https://www.avote.app/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
