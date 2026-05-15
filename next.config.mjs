/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['puppeteer-core', '@sparticuz/chromium'],
  experimental: {
    outputFileTracingIncludes: {
      '/api/coupon/render': ['./node_modules/@sparticuz/chromium/**/*'],
    },
  },
};

export default nextConfig;
