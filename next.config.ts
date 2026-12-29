import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Nothing is cached unless we ask for it with "use cache", so personal data is
  // always fresh. Static parts of each screen are still prefetched, which is what
  // makes switching tabs feel instant on a phone.
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Stops other sites putting Seto in a frame and tricking you into clicks.
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
