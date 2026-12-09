import type { NextConfig } from "next";

const cacheComponentsEnabled =
  process.env.OPENNEXT_CLOUDFLARE_BUILD !== "true";

const nextConfig: NextConfig = {
  cacheComponents: cacheComponentsEnabled,
  partialPrefetching: cacheComponentsEnabled,
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
