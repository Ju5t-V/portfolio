import { expect, test } from '@playwright/test'
import { isRebuilt } from '../src/lib/rebuild'

for (const path of [
  '/',
  '/about',
  '/work/coding-survival',
  '/work/pkr-uhf2w-radio',
  '/work/blender-product-video',
  '/work/mouse-shell',
  '/work/switch-audit-tool',
  '/work/prop-firm-research',
  '/work/cannon-critters',
  '/how-i-work',
  '/work/csv-import-engine',
  '/work/xauusd-breakout-systems',
  '/work/onebar-gold-ea',
  '/work/ag03mk2-deck-toggle',
  '/work/qqq-opening-range-breakout',
  '/work/fibonacci-bos-indicator',
  '/work/crypto-momentum',
]) {
  test(`no CSP violations on ${path}`, async ({ page }) => {
    const problems: string[] = []
    page.on('console', (msg) => {
      if (/content security policy|refused to/i.test(msg.text())) {
        problems.push(msg.text())
      }
    })
    page.on('pageerror', (err) => problems.push(err.message))
    // Catches violations raised before the console listener sees them.
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) =>
        console.error(
          `Content Security Policy: ${e.violatedDirective} ${e.blockedURI}`,
        ),
      )
    })
    const res = await page.goto(path)
    const csp = res?.headers()['content-security-policy']
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain(
      isRebuilt(path)
        ? "script-src 'self';"
        : "script-src 'self' 'unsafe-inline';",
    )
    expect(res?.headers()['cross-origin-opener-policy']).toBe('same-origin')
    expect(res?.headers()['permissions-policy']).not.toContain(
      'interest-cohort',
    )
    expect(res?.headers()).not.toHaveProperty('x-powered-by')
    await page.waitForLoadState('networkidle')
    expect(problems).toEqual([])
  })
}

for (const path of ['/', '/work/pkr-uhf2w-radio']) {
  test(`the radio embed on ${path} cannot navigate or open windows`, async ({
    page,
  }) => {
    await page.goto(path)
    await page.mouse.wheel(0, 200)
    await expect(page.locator('iframe').first()).toHaveAttribute(
      'sandbox',
      'allow-scripts allow-same-origin',
    )
  })
}
