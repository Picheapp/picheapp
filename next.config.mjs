/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=(self), browsing-topics=()' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; upgrade-insecure-requests" },
];

const listingRedirects = [
  ['/negocio/rompeolasbarandgrill-aguadilla-14a7d6', '/negocio/rompeolas'],
  ['/negocio/playa-crashboat-2', '/negocio/playa-crashboat'],
  ['/negocio/crash-boat', '/negocio/playa-crashboat'],
  ['/negocio/playa-flamenco-culebra', '/negocio/playa-flamenco'],
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.picheapp.com' }],
        destination: 'https://picheapp.com/:path*',
        permanent: true,
      },
      ...listingRedirects.map(([source, destination]) => ({ source, destination, permanent: true })),
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  eslint: { ignoreDuringBuilds: true },
  experimental: { serverActions: { bodySizeLimit: '5mb' } },
  webpack(config) {
    config.module.rules.push({ test: /engine\.mjs$/, resourceQuery: /pichea-source/, type: 'asset/source' });
    return config;
  },
};

export default nextConfig;
