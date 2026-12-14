import type { NextConfig } from "next";

/**
 * OXP frontend config.
 * - Normal mode (`npm run dev` / `npm run build && npm start`): standard Next.js server.
 * - Static demo mode (`npm run export`): OXP_STATIC_EXPORT=1 emits a static site in ./out
 *   that runs fully on the mock adapter (used to publish a click-through demo).
 */
const isStaticExport = process.env.OXP_STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  output: isStaticExport ? "export" : undefined,
  trailingSlash: true,
  images: { unoptimized: true },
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
