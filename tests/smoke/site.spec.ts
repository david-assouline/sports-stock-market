import { expect, test } from '@playwright/test'

// Only public reads and requests rejected before any mutation are used here.
for (const route of [
  '/',
  '/app',
  '/how-to-play',
  '/about',
  '/learn',
  '/glossary',
  '/privacy',
  '/terms',
  '/contact',
  '/delete-account',
  '/sign-in',
]) {
  test(`public route is healthy: ${route}`, async ({ request }) => {
    const response = await request.get(route)
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('text/html')
    expect(await response.text()).toContain('Sporty Stocks')
  })
}

test('store badges and crawler policy are served', async ({ request }) => {
  for (const asset of [
    '/assets/green-logo.svg',
    '/assets/stores/google-play.svg',
  ]) {
    const response = await request.get(asset)
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('image/svg+xml')
  }
  const robots = await request.get('/robots.txt')
  expect(robots.status()).toBe(200)
  const policy = await robots.text()
  expect(policy).toContain('Disallow: /admin')
  expect(policy).toContain('Sitemap: https://sportystocks.com/sitemap.xml')
})

for (const endpoint of [
  '/api/account/delete',
  '/api/feedback',
  '/api/report',
  '/api/invite/email',
]) {
  test(`mobile endpoint rejects anonymous writes: ${endpoint}`, async ({
    request,
  }) => {
    const response = await request.post(endpoint, { data: {} })
    expect(response.status()).toBe(401)
    expect(await response.json()).toEqual({ error: expect.any(String) })
  })
}

for (const endpoint of ['/api/feedback', '/api/report']) {
  test(`mobile endpoint rejects malformed input: ${endpoint}`, async ({
    request,
  }) => {
    const response = await request.post(endpoint, {
      headers: { authorization: 'Bearer e2e-invalid-token' },
      data: {},
    })
    expect(response.status()).toBe(400)
    expect(await response.json()).toEqual({ error: expect.any(String) })
  })
}

for (const endpoint of [
  '/api/cron/sync-games',
  '/api/cron/update-prices',
  '/api/cron/snapshot-portfolios',
]) {
  test(`cron refuses missing credentials: ${endpoint}`, async ({ request }) => {
    const response = await request.get(endpoint)
    expect(response.status()).toBe(401)
    expect(await response.json()).toEqual({ error: expect.any(String) })
  })
}
