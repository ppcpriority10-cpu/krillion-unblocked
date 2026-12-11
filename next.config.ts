import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  async headers() {
    return [
      {
        // Every route: HSTS + a short edge cache for HTML.
        // Baseline (Hostinger, 2026-12-10) served HTML with
        // `Cache-Control: s-maxage=31536000` (1 year) — far too long for
        // pages whose content changes daily at midnight. 1 hour on the
        // edge + 24h stale-while-revalidate keeps pages fresh without
        // hammering the origin. Live header re-check owed after deploy.
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        // Keep the framework's immutable cache for hashed build assets.
        // This entry comes last so it wins where both rules match.
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
