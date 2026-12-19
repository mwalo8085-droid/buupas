import type { NextConfig } from "next";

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

  async headers() {
    return [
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