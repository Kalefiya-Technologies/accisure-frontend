import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    if (process.env.NODE_ENV !== "development") return [];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, must-revalidate" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/report",
        destination: "/login",
        permanent: false,
      },
      {
        source: "/accidents/guest",
        destination: "/login",
        permanent: false,
      },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  // Client-heavy localStorage demo routes use useParams/useSearchParams extensively.
  // Keep Cache Components / partial prefetch off until those pages are Suspense-wrapped.
  cacheComponents: false,
  partialPrefetching: false,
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
