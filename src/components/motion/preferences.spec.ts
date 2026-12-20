import { expect, test } from '@playwright/test'
import projectConfig from '../../../playwright.config'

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
  await page.goto('/about#timeline')
  const trace = page.locator('.home-trace')
  await expect(page.locator('#timeline-title')).toBeInViewport()
  await expect(trace).toBeHidden()

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(trace).toBeVisible()
  await expect(trace.locator('[data-trace-sector="timeline"]')).toHaveClass(
    /is-current/,
  )

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(trace).toBeHidden()
  await expect(page.locator('.home-board .home-media')).toBeVisible()
  expect(errors).toEqual([])
})
