import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  typescript: {
    // Show type errors during development and fail build on errors
    ignoreBuildErrors: false,
  },
}

export default nextConfig
