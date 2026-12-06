import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["@electric-sql/pglite", "@resvg/resvg-js", "sharp", "@gen8r/engines"],
  // Files read from disk at run time, which the build cannot find by itself.
  outputFileTracingIncludes: {
    "/*": ["./assets/fonts/**/*", "./public/samples/**/*", "./packages/engines/**/*"],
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
