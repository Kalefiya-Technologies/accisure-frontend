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
        destination: "/guest-report",
        permanent: false,
      },
      {
        source: "/accidents/guest",
        destination: "/guest-report",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    const backend =
      (process.env.BACKEND_API_URL ?? "").replace(/\/$/, "") ||
      (process.env.VERCEL ? "https://accisure-backend.onrender.com" : "");
    if (!backend) {
      if (process.env.VERCEL) {
        console.warn(
          "BACKEND_API_URL is empty. Set it to the Render HTTPS URL so /api/v1 reaches Nest.",
        );
      }
      return [];
    }

    return {
      beforeFiles: [
        {
          source: "/api/v1/:path*",
          destination: `${backend}/api/v1/:path*`,
        },
      ],
    };
  },
  experimental: {
    agentFeedback: true,
    proxyTimeout: 120_000,
  },
  devIndicators: false,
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
