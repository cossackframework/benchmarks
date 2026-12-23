import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // For server/dev.mjs: no developer tools in any app.
  devIndicators: false,
};

export default nextConfig;
