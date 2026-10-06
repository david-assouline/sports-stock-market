import { expect, test } from '@playwright/test'

test('anonymous admin navigation returns the visitor to sign-in', async ({
  page,
}) => {
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/sign-in(?:\?.*)?$/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sign in' })
  ).toBeVisible()
  await expect(
    page.getByText('Players sign in inside the app.', { exact: false })
  ).toBeVisible()
})

test('missing OAuth callback code offers sign-in instead of entering admin', async ({
  page,
}) => {
  await page.goto('/auth/callback')
  await expect(page).toHaveURL(/\/sign-in\?error=auth_callback_error$/)
  await expect(
    page.getByRole('button', { name: 'Sign in', exact: true })
  ).toBeEnabled()
})

test('browser validation blocks empty and malformed sign-in attempts', async ({
  page,
}) => {
  const authRequests: string[] = []
  // Any regression that submits invalid input is captured without contacting Auth.
  await page.route('**/auth/v1/token**', async (route) => {
    authRequests.push(route.request().url())
    await route.abort()
  })
  await page.goto('/sign-in')
  const email = page.getByLabel('Email', { exact: true })
  const password = page.getByLabel('Password', { exact: true })
  const submit = page.getByRole('button', { name: 'Sign in', exact: true })
  await submit.click()
  await expect(email).toBeFocused()
  expect(
    await email.evaluate(
      (input: HTMLInputElement) => input.validity.valueMissing
    )
  ).toBe(true)
  await email.fill('invalid-email')
  await password.fill('example-password')
  await submit.click()
  await expect(email).toBeFocused()
  expect(
    await email.evaluate(
      (input: HTMLInputElement) => input.validity.typeMismatch
    )
  ).toBe(true)
  expect(authRequests).toEqual([])
})

test('an authentication error is displayed and leaves a retryable form', async ({
  page,
}) => {
  // Provider response is isolated: no real login, credential attempt or database write.
  await page.route('**/auth/v1/token**', async (route) => {
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 'invalid_credentials',
        message: 'Invalid login credentials',
      }),
    })
  })
  await page.goto('/sign-in')
  await page.getByLabel('Email', { exact: true }).fill('e2e@example.invalid')
  await page.getByLabel('Password', { exact: true }).fill('test-only-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Invalid login credentials'
  )
  await expect(
    page.getByRole('button', { name: 'Sign in', exact: true })
  ).toBeEnabled()
  await expect(page.getByLabel('Email', { exact: true })).toBeEnabled()
  await page.getByRole('link', { name: 'Get the app', exact: true }).click()
  await expect(page).toHaveURL(/\/app$/)
})
