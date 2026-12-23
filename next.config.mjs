/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  experimental: { serverActions: { bodySizeLimit: '5mb' } },
  webpack(config) {
    config.module.rules.push({ test: /engine\.mjs$/, resourceQuery: /pichea-source/, type: 'asset/source' });
    return config;
  },
};

export default nextConfig;
