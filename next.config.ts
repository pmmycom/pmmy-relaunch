import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['puppeteer-core', '@sparticuz/chromium'],
  experimental: {
    outputFileTracingIncludes: {
      '/api/coupon/render': ['./node_modules/@sparticuz/chromium/**/*'],
    },
  },
};

export default nextConfig;
