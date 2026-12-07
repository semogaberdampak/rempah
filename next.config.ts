import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  experimental: {
    // Server actions only ever receive small JSON payloads in this app.
    serverActions: { bodySizeLimit: "256kb" },
  },
};

export default nextConfig;
