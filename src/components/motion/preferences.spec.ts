import { expect, test } from '@playwright/test'
import projectConfig from '../../../playwright.config'

// Run against the built app: playwright test -c src/components/motion preferences.spec.ts
test.use({
  baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL ?? projectConfig.use?.baseURL,
  viewport: { width: 1440, height: 900 },
})

test('changing motion preferences while deep-linked rebuilds the home animations', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#timeline')
  const trace = page.locator('.home-trace')
  const root = page.locator('html')
  await expect(page.locator('#timeline-title')).toBeInViewport()
  await expect(trace).toBeHidden()
  await expect(root).not.toHaveClass(/\blenis\b/)

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(root).toHaveClass(/\blenis\b/)
  await expect(trace).toBeVisible()
  await expect(trace.locator('[data-trace-sector="timeline"]')).toHaveClass(
    /is-current/,
  )

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(trace).toBeHidden()
  await expect(root).not.toHaveClass(/\blenis\b/)
  await expect(page.locator('.home-board .home-media')).toBeVisible()
  expect(errors).toEqual([])
})
