import { expect, test } from '@playwright/test'
import { groupDigits, money } from '../src/components/work/backtest-format'
import backtest from '../src/content/xauusd-backtest.json'

const url = '/work/xauusd-breakout-systems'
const last = backtest.curve.at(-1)!

test('the XAUUSD about card and hero show the backtest report still, not No signal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about')
  await page.locator(`.home-work-list a[href="${url}"]`).hover()
  const card = page.locator('.home-board .home-media img[src*="backtest-report"]')
  await expect(card).toHaveCount(1)
  await expect(card).toHaveAttribute('loading', 'lazy')
  await page.goto(url)
  const hero = page.locator('.work-media img')
  await expect(hero).toBeVisible()
  await expect(hero).toHaveAttribute('src', /backtest-report/)
  await expect(hero).toHaveAttribute('fetchpriority', 'high')
  await expect(hero).not.toHaveAttribute('loading', 'lazy')
  expect(((await hero.getAttribute('alt')) ?? '').trim()).not.toBe('')
})

test('the XAUUSD case study shows the Strategy Tester report figures from its data', async ({
  page,
}) => {
  await page.goto(url)
  const report = page.getByRole('region', { name: 'Strategy Tester report' })
  await expect(report).toContainText(backtest.quality)
  await expect(report).toContainText(backtest.server)
  for (const key of ['Total Net Profit', 'Profit Factor', 'Total Trades'] as const) {
    await expect(report.locator('.bt-tiles')).toContainText(
      groupDigits(backtest.figures[key]),
    )
  }
  const years = report.getByRole('table', { name: 'Results by year' })
  await expect(years.locator('tbody tr')).toHaveCount(backtest.years.length)
  await report.getByText('All report figures and inputs').click()
  await expect(report).toContainText('Recovery Factor')
  await expect(report).toContainText('InpEntryHour')
})

test('the balance chart reads out each week by keyboard and pointer', async ({
  page,
}) => {
  await page.goto(url)
  const chart = page.getByRole('slider', { name: /^Balance from USD 10,000\.00/ })
  const tip = page.locator('.bt-tip')
  await expect(tip).toContainText(money(last.b, backtest.currency))

  await chart.focus()
  await page.keyboard.press('Home')
  await expect(tip).toContainText('Deposit')
  await expect(chart).toHaveAttribute('aria-valuetext', /^USD 10,000\.00, Deposit/)
  await page.keyboard.press('ArrowRight')
  await expect(tip).toContainText(money(backtest.curve[1].b, backtest.currency))

  const box = (await chart.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.locator('.bt-cross')).toHaveCount(1)
  await expect(tip).toContainText('Week to')
})

test('on phones the report fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(url)
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBe(0)
  const chart = page.getByRole('slider')
  await chart.scrollIntoViewIfNeeded()
  const box = (await chart.boundingBox())!
  for (const at of [0.02, 0.49, 0.51, 0.98]) {
    await page.mouse.move(box.x + box.width * at, box.y + box.height / 2)
    const tip = (await page.locator('.bt-tip').boundingBox())!
    expect(tip.x, `tip at ${at}`).toBeGreaterThanOrEqual(0)
    expect(tip.x + tip.width, `tip at ${at}`).toBeLessThanOrEqual(375)
  }
})
