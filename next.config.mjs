/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  serverExternalPackages: ['puppeteer-core', '@sparticuz/chromium'],
  experimental: {
    outputFileTracingIncludes: {
      '/api/coupon/render': [
        './node_modules/@sparticuz/chromium/bin/**',
        './node_modules/@sparticuz/chromium/build/**',
      ],
    },
  },
};

export default nextConfig;
