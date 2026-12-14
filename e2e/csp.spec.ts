import { expect, test } from '@playwright/test'

for (const path of ['/', '/work/coding-survival', '/work/pkr-uhf2w-radio']) {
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
    expect(res?.headers()['content-security-policy']).toContain(
      "frame-ancestors 'none'",
    )
    expect(res?.headers()['cross-origin-opener-policy']).toBe('same-origin')
    await page.waitForLoadState('networkidle')
    expect(problems).toEqual([])
  })
}
