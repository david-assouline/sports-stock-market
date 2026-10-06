import { expect, test } from '@playwright/test'

const playStore =
  'https://play.google.com/store/apps/details?id=com.sportystocks.twa'

test('a visitor learns how to play and reaches the Android download', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const mobile = (page.viewportSize()?.width ?? 1280) < 768
  if (mobile) await page.getByText('Menu', { exact: true }).click()
  await page
    .getByRole('navigation', { name: mobile ? 'Mobile' : 'Main', exact: true })
    .getByRole('link', { name: 'How to play', exact: true })
    .click()
  await expect(page).toHaveURL(/\/how-to-play$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'How to play'
  )
  await page
    .getByRole('banner')
    .getByRole('link', { name: 'Get app', exact: true })
    .click()
  await expect(page).toHaveURL(/\/app$/)
  const download = page.getByRole('main').getByRole('link', {
    name: 'Get Sporty Stocks on Google Play',
  })
  await expect(download).toBeVisible()
  await expect(download).toHaveAttribute('href', playStore)
  await expect(download.getByRole('img')).toBeVisible()
})

test('FAQ answers can be opened and closed', async ({ page }) => {
  await page.goto('/')
  const question = page.getByRole('button', {
    name: 'What happens if my team wins the championship?',
  })
  await question.click()
  await expect(question).toHaveAttribute('aria-expanded', 'true')
  await expect(
    page.getByText(
      'Each share pays 100 SC when your team wins the championship.',
      { exact: false }
    )
  ).toBeVisible()
  await question.click()
  await expect(question).toHaveAttribute('aria-expanded', 'false')
})

test('team browsing leads to a sport and its download path', async ({
  page,
}) => {
  await page.goto('/teams')
  await expect(
    page.getByRole('heading', { level: 1, name: 'All teams' })
  ).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Sports', exact: true })
    .getByRole('link', { name: 'Hockey', exact: true })
    .click()
  await expect(page).toHaveURL(/\/teams\/nhl$/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Hockey stocks' })
  ).toBeVisible()
  await expect(
    page
      .getByRole('main')
      .getByRole('link', { name: 'Get Sporty Stocks on Google Play' })
  ).toHaveAttribute('href', playStore)
})

test('mobile menu keeps learning and download paths reachable without overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByText('Menu', { exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Mobile', exact: true })
    .getByRole('link', { name: 'Learn', exact: true })
    .click()
  await expect(page).toHaveURL(/\/learn$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page
    .getByRole('banner')
    .getByRole('link', { name: 'Get app', exact: true })
    .click()
  await expect(
    page
      .getByRole('main')
      .getByRole('link', { name: 'Get Sporty Stocks on Google Play' })
  ).toBeVisible()
  const layout = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }))
  expect(layout.content).toBeLessThanOrEqual(layout.viewport)
})

test('account deletion help gives both in-app and support paths without requiring login', async ({
  page,
}) => {
  await page.goto('/delete-account')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Delete your account' })
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Delete it in the app' })
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'What gets deleted' })
  ).toBeVisible()
  await expect(
    page
      .getByRole('link', { name: 'support@sportystocks.com', exact: true })
      .first()
  ).toHaveAttribute('href', /^mailto:support@sportystocks\.com\?subject=/)
})

for (const route of [
  '/',
  '/app',
  '/how-to-play',
  '/learn',
  '/delete-account',
]) {
  test(`search metadata identifies the public page ${route}`, async ({
    page,
  }) => {
    await page.goto(route)
    await expect(page).toHaveTitle(/Sports? Stock Market/)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      /\S.{30,}/
    )
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://sportystocks.com${route === '/' ? '' : route}`
    )
  })
}
