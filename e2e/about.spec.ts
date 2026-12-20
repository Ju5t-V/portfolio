import { expect, test } from '@playwright/test'
import { lab } from '../src/content/lab'
import { profile } from '../src/content/profile'
import { projects } from '../src/content/projects'
import { timeline } from '../src/content/timeline'

test.use({ javaScriptEnabled: false })

for (const width of [375, 1440]) {
  test(`about content and navigation work without JavaScript at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/about')

    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { level: 1 })).toHaveText(
      profile.name,
    )
    for (const name of [
      'Now',
      'Selected work',
      'Lab',
      'How I build with AI',
      'Timeline',
      'Contact',
    ]) {
      await expect(
        main.getByRole('heading', { level: 2, name, exact: true }),
      ).toBeVisible()
    }

    const work = main.locator('section').filter({
      has: page.getByRole('heading', { name: 'Selected work', exact: true }),
    })
    await main.getByRole('link', { name: 'View work' }).click()
    await expect(page).toHaveURL(/#work$/)
    const featured = projects.filter((project) => project.featured)
    const rows = work.locator('ol > li')
    await expect(rows).toHaveCount(featured.length)
    for (const [index, project] of featured.entries()) {
      const link = rows.nth(index).getByRole('link')
      await expect(link).toHaveAttribute('href', `/work/${project.slug}`)
      await expect(link).not.toHaveAccessibleName('')
      await expect(link).toContainText(project.title)
      for (const technology of project.stack) {
        await expect(link.getByText(technology, { exact: true })).toBeVisible()
      }
      if (project.results.length) {
        const rowText = await link.innerText()
        expect(project.results.some((result) => rowText.includes(result))).toBe(
          true,
        )
      }
    }
    await expect(work.getByText('Personal best')).toBeVisible()
    const stillImage = work.locator('.home-media img')
    if (width === 1440) {
      await expect(stillImage).toBeVisible()
    } else {
      await expect(stillImage).toBeHidden()
    }

    for (const item of lab) {
      await expect(
        main.getByRole('heading', { name: item.title, exact: true }),
      ).toBeVisible()
    }
    const career = main.locator('section').filter({
      has: page.getByRole('heading', { name: 'Timeline', exact: true }),
    })
    for (const entry of timeline) {
      if (entry.detail) {
        await expect(
          career.getByText(entry.detail, { exact: true }),
        ).toBeVisible()
      }
    }

    const github = profile.socials.find(({ id }) => id === 'github')
    if (!github) throw new Error('Missing GitHub contact in the test fixture')
    await expect(
      main.getByRole('link', { name: github.label }),
    ).toHaveAttribute('href', github.url)
    const documentWidth = await page
      .locator('html')
      .evaluate((root) => root.scrollWidth)
    expect(documentWidth).toBeLessThanOrEqual(width)
  })
}

test.describe('contact and hero actions', () => {
  test('the hero offers no CV download', async ({ page }) => {
    await page.goto('/about')
    await expect(page.getByText('Download CV')).toHaveCount(0)
  })

  test('the email link uses the real address', async ({ page }) => {
    await page.goto('/about')
    const contact = page.locator('#contact')
    await expect(
      contact.getByRole('link', { name: 'jerry.voonsz@gmail.com' }),
    ).toHaveAttribute('href', 'mailto:jerry.voonsz@gmail.com')
  })
})

test.describe('copy email with JavaScript', () => {
  test.use({
    javaScriptEnabled: true,
    permissions: ['clipboard-read', 'clipboard-write'],
  })

  test('copies jerry.voonsz@gmail.com', async ({ page }) => {
    await page.goto('/about')
    const copy = page.getByRole('button', { name: 'Copy email' })
    await expect(copy).toBeEnabled()
    await copy.click()
    await expect(page.getByText('Copied ✓')).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'jerry.voonsz@gmail.com',
    )
  })
})
