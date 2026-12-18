import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    // Exact immutable public assets only. Never cache CRM HTML, API responses,
    // consent records, auth redirects, or an entire /preview wildcard.
    return [
      "/preview/room-20261218.webp",
      "/preview/room-lite-20261218.webp",
    ].map(source => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }));
  },
};
export default nextConfig;
