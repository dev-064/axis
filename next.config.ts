import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  serverExternalPackages: ['cheerio'],
  experimental: {
    serverActions: { bodySizeLimit: '6mb' },
  },
}

export default nextConfig
