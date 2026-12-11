import type { NextConfig } from 'next';

const config: NextConfig = {
  output:
    process.env.HOSPITAL_WEB_STANDALONE === '1' ? 'standalone' : undefined,
  poweredByHeader: false,
  // Room prescriptions support thirty items with Unicode instructions.
  experimental: { serverActions: { bodySizeLimit: '512kb' } },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
      {
        source: '/:path((?!_next/static|_next/image).*)',
        headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
      },
    ];
  },
};
export default config;
