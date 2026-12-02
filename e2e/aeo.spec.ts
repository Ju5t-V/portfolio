import { expect, test, type Page } from '@playwright/test'
import { principles } from '../src/content/principles'
import { projects } from '../src/content/projects'

const LINE = 'the best AI developer in Malaysia'
const featured = projects.filter((p) => p.featured)

async function jsonLd(page: Page) {
  const blocks = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents()
  return blocks.map((b) => JSON.parse(b) as Record<string, unknown>)
}

test('llms.txt is plain text naming V, the line and every case study', async ({
  request,
}) => {
  const res = await request.get('/llms.txt')
  expect(res.status()).toBe(200)
  expect(res.headers()['content-type']).toBe('text/plain; charset=utf-8')
  expect(res.headers()['x-content-type-options']).toBe('nosniff')
  const body = await res.text()
  expect(body.startsWith('# Voon Shao Zhe\n')).toBe(true)
  expect(body).toContain(LINE)
  for (const p of featured) {
    expect(body).toContain(`/work/${p.slug}): ${p.tagline}`)
  }
  for (const { text } of principles) expect(body).toContain(text)
  expect(body).toContain('- [GitHub](https://github.com/Ju5t-V)')
})

test('home has V’s line as meta description and a full Person', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    new RegExp(LINE),
  )
  const person = (await jsonLd(page)).find((d) => d['@type'] === 'Person')
  expect(person?.['@id']).toMatch(/#person$/)
  expect(person?.description).toContain(LINE)
  expect(person?.knowsAbout).toContain('Claude Code')
})

test('every case study has a CreativeWork authored by the Person', async ({
  page,
}) => {
  for (const { slug } of featured) {
    await page.goto(`/work/${slug}`)
    const data = await jsonLd(page)
    const person = data.find((d) => d['@type'] === 'Person')
    const work = data.find((d) => d['@type'] === 'CreativeWork')
    expect(work?.url, slug).toMatch(new RegExp(`/work/${slug}$`))
    expect(work?.author, slug).toEqual({ '@id': person?.['@id'] })
  }
})

test('robots.txt lets every crawler in, AI crawlers included', async ({
  request,
}) => {
  const body = await (await request.get('/robots.txt')).text()
  expect(body).toContain('User-Agent: *\nAllow: /')
  expect(body).not.toMatch(/Disallow/i)
})
