const path = require('path')

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  turbopack: {
    root: path.resolve(__dirname, '../..'),
  },
  experimental: {
    optimizePackageImports: ['iconsax-react'],
  },
  // Suppress middleware deprecation warning (middleware.ts is still the standard approach)
  onDemandEntries: {
    maxInactiveAge: 25 * 1000,
    pagesBufferLength: 2,
  },
  async redirects() {
    return [
      { source: '/dashboard/branches', destination: '/dashboard/clinic?tab=branches', permanent: true },
      { source: '/dashboard/categories', destination: '/dashboard/clinic?tab=categories', permanent: true },
      { source: '/dashboard/services', destination: '/dashboard/clinic?tab=services', permanent: true },
      { source: '/dashboard/clinic-info', destination: '/dashboard/clinic?tab=info', permanent: true },
      { source: '/dashboard/doctors', destination: '/dashboard/accounts?tab=doctors', permanent: true },
      { source: '/dashboard/owners', destination: '/dashboard/accounts?tab=admins', permanent: true },
      { source: '/dashboard/plan', destination: '/dashboard/clinic?tab=plan', permanent: true },
      { source: '/dashboard/stats', destination: '/dashboard/analytics?tab=stats', permanent: true },
      { source: '/dashboard/ranking-rating', destination: '/dashboard/analytics?tab=ranking', permanent: true },
    ]
  },
}

module.exports = nextConfig

