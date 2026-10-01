import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/teams/',
          '/glossary/',
          '/compare/',
          '/app',
          '/delete-account',
        ],
        disallow: ['/sign-in', '/auth/', '/api/', '/admin'],
      },
    ],
    sitemap: 'https://sportystocks.com/sitemap.xml',
  }
}
