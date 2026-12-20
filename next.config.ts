import type { NextConfig } from "next";
import { SITE_URL } from "./src/lib/site";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "buupassstatic.blob.core.windows.net",
        pathname: "/marketplace/assets/images/**",
      },
    ],
  },

  async redirects() {
    // One host only: buupass.site -> www.buupass.site (permanent), keeping the path and query.
    const canonicalHost = new URL(SITE_URL).hostname;
    if (!canonicalHost.startsWith("www.")) return [];
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: canonicalHost.replace(/^www\./, "") }],
        destination: `${SITE_URL}/:path*`,
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      {
        // A separate, unfinished static template (different branding): keep it out of Google.
        source: "/trainsfrontend/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        // API responses are data, not pages: keep them out of Google's index.
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },

  experimental: {
    // Bounded static-generation worker pool: on high-core machines Next spawns
    // one worker per CPU, which exhausts memory in constrained build sandboxes.
    cpus: 4,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;