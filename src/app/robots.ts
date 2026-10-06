import type { MetadataRoute } from 'next'

const disallow = ['/sign-in', '/auth/', '/api/', '/admin']

// AI search and assistant crawlers are welcome: being cited by ChatGPT,
// Perplexity, Claude, Gemini and friends is how people ask "what is a sports
// stock market game". Each is named explicitly because a crawler that matches
// its own group ignores the `*` rules.
const aiCrawlers = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'Google-Extended',
  'Applebot-Extended',
  'Meta-ExternalAgent',
  'Amazonbot',
  'DuckAssistBot',
  'MistralAI-User',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow },
      { userAgent: aiCrawlers, allow: '/', disallow },
    ],
    sitemap: 'https://sportystocks.com/sitemap.xml',
    host: 'https://sportystocks.com',
  }
}
