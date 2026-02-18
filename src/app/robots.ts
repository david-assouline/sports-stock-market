import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/teams/', '/portfolio/', '/glossary/', '/compare/'],
        disallow: [
          '/sign-in',
          '/sign-up',
          '/dashboard',
          '/auth/',
          '/api/',
          '/onboarding',
          '/settings',
          '/account/',
        ],
      },
    ],
    sitemap: 'https://sportystocks.com/sitemap.xml',
  }
}
