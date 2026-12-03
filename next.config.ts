import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [
      { source: "/", destination: "/admin", permanent: false },
      { source: "/console", destination: "/admin", permanent: false },
      { source: "/console/:path*", destination: "/admin/:path*", permanent: false },
      { source: "/pda", destination: "/staff", permanent: false },
      { source: "/pda/:path*", destination: "/staff/:path*", permanent: false },
    ];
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
