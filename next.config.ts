import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  typescript: {
    // Show type errors during development and fail build on errors
    ignoreBuildErrors: false,
  },
  eslint: {
    // Also fail on ESLint errors during build
    ignoreDuringBuilds: false,
  },
}

export default nextConfig
