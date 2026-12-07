import type { NextConfig } from "next";

/**
 * Dev-only: Next blocks cross-origin requests for `/_next/*` dev assets.
 * A tunnel (Cloudflare quick tunnel, ngrok, LAN IP) is a different origin, so
 * without this the page HTML loads but the JS chunks fail and the app hangs on
 * the loading skeleton forever. Override with a comma-separated list in
 * `ALLOWED_DEV_ORIGINS` (hostnames only, no scheme or port).
 */
const allowedDevOrigins = (
  process.env.ALLOWED_DEV_ORIGINS ?? "*.trycloudflare.com"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins,
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
