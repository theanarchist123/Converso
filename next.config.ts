import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => ({
  // Keep a production build from replacing webpack chunks used by the dev server.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
  typescript: {
    ignoreBuildErrors: true
  },
  eslint: {
    ignoreDuringBuilds: true
  },
  images: {
    remotePatterns: [
      { hostname: 'img.clerk.com' },
      { hostname: 'images.unsplash.com' },
    ]
  },
  webpack: (config) => {
    config.ignoreWarnings = [/Failed to parse source map/];
    return config;
  }
});

export default nextConfig;
