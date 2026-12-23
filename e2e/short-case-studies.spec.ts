import { expect, test } from '@playwright/test'

test('the radio page shows its push-to-talk path, live board and status', async ({
  page,
}) => {
  await page.goto('/work/pkr-uhf2w-radio')
  const path = page.getByRole('list', { name: 'PKR-UHF2W push-to-talk path' })
  for (const step of ['permit', 'Q3', 'H/L', 'Release']) {
    await expect(path).toContainText(step)
  }
  await expect(page.getByRole('link', { name: /Live site/ })).toHaveAttribute(
    'href',
    'https://pkr-uhf2w.vercel.app',
  )
  await expect(page.locator('main iframe[title*="3D model"]')).toHaveAttribute(
    'src',
    'https://pkr-uhf2w.vercel.app/?embed',
  )
  await expect(page.locator('main')).toContainText('no boards built yet')
})
