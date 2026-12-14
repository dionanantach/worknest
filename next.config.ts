import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  logging: { incomingRequests: false, fetches: { fullUrl: false } },
  experimental: { optimizePackageImports: ["lucide-react"] },
};
export default config;
