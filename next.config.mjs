/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(process.env.PICHEA_WORKERS === '1' ? { output: 'standalone', images: { unoptimized: true } } : {}),
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  experimental: { cpus: 2, serverActions: { bodySizeLimit: '5mb' } },
};

export default nextConfig;
