import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { readScenes, setTextSize } from './read-scenes'

test('the about card shows the import results still, not No signal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about')
  await page
    .locator('.home-work-list a[href="/work/csv-import-engine"]')
    .hover()
  const image = page.locator(
    '.home-board .home-media img[src*="import-results"]',
  )
  await expect(image).toHaveCount(1)
  expect(((await image.getAttribute('alt')) ?? '').trim()).not.toBe('')
})

const mdx = readFileSync('src/content/work/csv-import-engine.mdx', 'utf8')

async function hold(page: Page, name: string, p: number) {
  await page.evaluate(
    ([n, at]) => {
      const el = document.querySelector(`[data-hold="${n}"]`)!
      const strip =
        document.querySelector<HTMLElement>('[data-strip]')!.offsetHeight
      const top = el.getBoundingClientRect().top + scrollY - strip
      scrollTo(0, top + (el.scrollHeight - (innerHeight - strip)) * Number(at))
    },
    [name, p],
  )
  await page.waitForTimeout(250)
}

const cells = (page: Page, grid: string, cls: string) =>
  page.locator(`[data-grid="${grid}"] i.${cls}`)

test.describe('case study (rebuilt page)', () => {
  test('has its title, canonical and JSON-LD', async ({ page }) => {
    await page.goto('/work/csv-import-engine')
    await expect(page.locator('h1')).toHaveText('CSV Import Engine')
    await expect(page).toHaveTitle(/^CSV Import Engine — /)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/work\/csv-import-engine$/,
    )
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()
    expect(blocks.map((b) => JSON.parse(b)['@type'])).toContain('CreativeWork')
  })

  test('leads on to the XAUUSD page', async ({ page }) => {
    await page.goto('/work/csv-import-engine')
    const row = page.locator('.menu__row--next')
    await expect(row).toHaveAttribute('href', '/work/xauusd-breakout-systems')
    await row.click()
    await expect(page).toHaveURL(/\/work\/xauusd-breakout-systems$/)
  })

  test('keeps every repo link of the MDX', async ({ page }) => {
    await page.goto('/work/csv-import-engine')
    const links = [...mdx.matchAll(/\]\((https:\/\/github\.com[^)]+)\)/g)].map(
      (m) => m[1],
    )
    expect(links.length).toBe(7)
    for (const href of links) {
      await expect(page.locator(`a[href="${href}"]`)).toHaveCount(1)
    }
    await expect(
      page.locator('a[href="https://github.com/Ju5t-V/laravel-csv-import"]'),
    ).toHaveCount(1)
  })

  test('reads fully without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/work/csv-import-engine')
    const scenes = await page.locator('[data-scene]').all()
    expect(scenes.length).toBe(10)
    for (const section of scenes) {
      const box = (await section.boundingBox())!
      expect(box.height).toBeGreaterThan(100)
    }
    await expect(page.locator('[data-totals]')).toContainText('97,011')
    await expect(page.locator('[data-again-totals] .t--upd dd')).toBeVisible()
    await expect(page.locator('[data-totals] .t--ins dd')).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(1280)
    await context.close()
  })

  test('the stream fills one chunk per scroll step and empties on the way back', async ({
    page,
  }) => {
    await page.goto('/work/csv-import-engine')
    const strip = page.locator('[data-strip]')
    await expect(strip).toHaveAttribute('data-state', 'pending')
    await hold(page, 'stream', 0.5)
    const mid = await cells(page, 'stream', 'is-done').count()
    expect(mid).toBeGreaterThan(30)
    expect(mid).toBeLessThan(70)
    await expect(page.locator('[data-readout]')).toHaveText(
      `Chunk ${mid} of 100 · ${(mid * 1000).toLocaleString('en-US')} rows read`,
    )
    await expect(strip).toHaveAttribute('data-state', 'processing')
    await expect(page.locator('[data-totals]')).toHaveCSS(
      'visibility',
      'hidden',
    )
    await hold(page, 'stream', 1)
    await expect(cells(page, 'stream', 'is-done')).toHaveCount(100)
    await expect(strip).toHaveAttribute('data-state', 'completed')
    await expect(page.locator('[data-totals]')).toHaveCSS(
      'visibility',
      'visible',
    )
    await hold(page, 'stream', 0.2)
    expect(await cells(page, 'stream', 'is-done').count()).toBeLessThan(mid)
    await hold(page, 'stream', 0)
    await expect(cells(page, 'stream', 'is-done')).toHaveCount(0)
    await expect(strip).toHaveAttribute('data-state', 'pending')
  })

  test('the crash breaks a chunk, keeps what was committed and resumes from it', async ({
    page,
  }) => {
    await page.goto('/work/csv-import-engine')
    await expect(page.locator('.tag')).toHaveText('Illustration')
    await hold(page, 'crash', 0.5)
    await expect(cells(page, 'crash', 'is-broke')).toHaveCount(1)
    await expect(cells(page, 'crash', 'is-done')).toHaveCount(40)
    await hold(page, 'crash', 0.66)
    await expect(cells(page, 'crash', 'is-check')).toHaveCount(1)
    await expect(cells(page, 'crash', 'is-done')).toHaveCount(40)
    await hold(page, 'crash', 1)
    await expect(cells(page, 'crash', 'is-done')).toHaveCount(40)
    expect(await cells(page, 'crash', 'is-resumed').count()).toBeGreaterThan(5)
    await expect(cells(page, 'crash', 'is-broke')).toHaveCount(0)
  })

  test('the bytes scene names the bytes and the repaired text', async ({
    page,
  }) => {
    await page.goto('/work/csv-import-engine')
    await expect(page.locator('[data-bytes] b')).toHaveText([
      '54',
      '65',
      '65',
      '20',
      'AE',
    ])
    await expect(page.locator('.byte--key i')).toHaveText('®')
    await expect(page.locator('.bytes .note')).toContainText('Tee ®')
  })

  test('the run again grid ends all updated with nothing inserted', async ({
    page,
  }) => {
    await page.goto('/work/csv-import-engine')
    await page.locator('[data-grid="again"]').scrollIntoViewIfNeeded()
    await expect(cells(page, 'again', 'is-upd')).toHaveCount(100, {
      timeout: 8000,
    })
    await expect(page.locator('[data-again-totals]')).toContainText('98,970')
    await expect(page.locator('[data-again-totals] .t--ins dd')).toHaveText('0')
  })

  test('the two app stills have alt text, a size and load', async ({
    page,
  }) => {
    await page.goto('/work/csv-import-engine')
    const images = await page.locator('main img[src*="import-"]').all()
    expect(images.length).toBe(2)
    for (const image of images) {
      await image.scrollIntoViewIfNeeded()
      expect(((await image.getAttribute('alt')) ?? '').trim()).not.toBe('')
      await expect(image).toHaveAttribute('width', /\d+/)
      await expect(image).toHaveAttribute('height', /\d+/)
      await expect
        .poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth))
        .toBeGreaterThan(0)
    }
  })

  test('has no axe violations and no sideways scroll at 360 wide', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/work/csv-import-engine')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations).toEqual([])
  })

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })
    test('shows the finished frames and holds nothing', async ({ page }) => {
      await page.goto('/work/csv-import-engine')
      await expect(page.locator('.is-held')).toHaveCount(0)
      await expect(page.locator('[data-grid="stream"]')).toHaveClass(
        /grid--done/,
      )
      await expect(page.locator('[data-totals]')).toHaveCSS(
        'visibility',
        'visible',
      )
      await expect(page.locator('[data-grid="crash"] .is-broke')).toHaveCount(1)
    })
  })
})

const URL = '/work/csv-import-engine'

const sizes = [
  [844, 390],
  [640, 360],
  [667, 375],
  [360, 640],
  [375, 667],
  [390, 844],
  [1280, 800],
  [1280, 720],
  [1280, 600],
] as const

test.describe('review round 1', () => {
  test('lists the eight import steps', async ({ page }) => {
    await page.goto(URL)
    await expect(page.locator('[data-steps] li')).toHaveCount(8)
    await expect(page.locator('[data-steps] li').nth(5)).toContainText(
      'One transaction: upsert + checkpoint',
    )
  })

  for (const hash of ['#s6', '#s8']) {
    test(`opening the page at ${hash} shows the re-run whole`, async ({
      page,
    }) => {
      await page.goto(URL + hash)
      await page.waitForTimeout(3500)
      const outlined = await page.evaluate(
        () =>
          [...document.querySelectorAll('[data-grid="again"] i')].filter(
            (c) => getComputedStyle(c).borderTopWidth === '2px',
          ).length,
      )
      expect(outlined).toBe(100)
      await expect(page.locator('[data-again-totals] dd').nth(1)).toBeVisible()
    })
  }

  for (const [width, height] of sizes) {
    test(`at ${width}x${height} no held scene hides any of its lines`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await page.waitForTimeout(400)
      const { cutWhileHeld, neverWhole } = await readScenes(page)
      expect(cutWhileHeld).toEqual([])
      expect(neverWhole).toEqual([])
    })
  }

  for (const path of [URL, '/work/blender-product-video']) {
    test(`${path}: switching to reduced motion leaves no number at zero`, async ({
      page,
    }) => {
      await page.goto(path)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.waitForTimeout(500)
      await expect(page.locator('.is-ticking')).toHaveCount(0)
      await expect(page.locator('.tick')).toHaveCount(0)
    })
  }

  test('the strip marks one step as current, with a real value', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('[data-strip] [aria-current]')).toHaveCount(1)
    await expect(page.locator('[data-strip] [aria-current]')).toHaveAttribute(
      'aria-current',
      'step',
    )
  })

  test('the strip agrees with the crash scene', async ({ page }) => {
    await page.goto(URL)
    const strip = page.locator('[data-strip]')
    await hold(page, 'crash', 0.1)
    await expect(strip).toHaveAttribute('data-state', 'processing')
    await hold(page, 'crash', 0.52)
    await expect(strip).toHaveAttribute('data-state', 'stalled')
    await hold(page, 'crash', 0.78)
    await expect(strip).toHaveAttribute('data-state', 'processing')
    await hold(page, 'crash', 1)
    await expect(strip).toHaveAttribute('data-state', 'completed')
  })

  test('the crash caption matches the drawing at every position', async ({
    page,
  }) => {
    await page.goto(URL)
    for (const p of [0, 0.1, 0.2, 0.4, 0.5, 0.66, 0.78, 0.9, 1]) {
      await hold(page, 'crash', p)
      const done = await cells(page, 'crash', 'is-done').count()
      const text = (await page.locator('[data-beat-now]').textContent()) ?? ''
      const label =
        (await page
          .locator('[data-grid="crash"]')
          .getAttribute('aria-label')) ?? ''
      if (p < 0.3) {
        expect(text, `p=${p}`).not.toMatch(/writing/i)
        expect(text, `p=${p}`).toContain(`${done} `)
      }
      if (p >= 0.3 && p < 0.45) expect(text).toMatch(/writing/i)
      expect(label, `p=${p}`).toContain(
        p < 0.3 ? `${done} ` : done === 40 ? '40' : '',
      )
    }
  })

  test('the stream label says how many chunks are drawn', async ({ page }) => {
    await page.goto(URL)
    await hold(page, 'stream', 0.5)
    const done = await cells(page, 'stream', 'is-done').count()
    await expect(page.locator('[data-grid="stream"]')).toHaveAttribute(
      'aria-label',
      new RegExp(`\\b${done}\\b`),
    )
  })

  test('UTF-8 and Windows-1252 never split across lines', async ({ page }) => {
    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(URL)
      const split = await page.evaluate(() =>
        [...document.querySelectorAll('main')]
          .flatMap((m) => [...m.querySelectorAll('*')])
          .filter((e) => /UTF-8|Windows-1252/.test(e.textContent ?? ''))
          .filter((e) => !e.querySelector('*') || e.classList.contains('nb'))
          .filter((e) => e.getClientRects().length > 1)
          .map((e) => e.textContent),
      )
      expect(split, `${width}`).toEqual([])
      expect(await page.locator('.nb').count()).toBeGreaterThan(2)
    }
  })

  test('each big figure stays on one line on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto(URL)
    for (const dd of await page.locator('.big dd').all()) {
      const { h, f } = await dd.evaluate((e) => ({
        h: e.getBoundingClientRect().height,
        f: parseFloat(getComputedStyle(e).fontSize),
      }))
      expect(h).toBeLessThan(f * 1.3)
    }
  })

  test('steps 07 and 08 keep their dot on the same row as the text', async ({
    page,
  }) => {
    await page.goto(URL)
    await hold(page, 'stream', 0.5)
    const heights = await page
      .locator('[data-steps] li')
      .evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height))
    expect(heights[6]).toBeLessThan(heights[0] * 1.3)
    expect(heights[7]).toBeLessThan(heights[0] * 1.3)
  })

  test('on a phone the app stills are crops of the real stills', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(URL)
    for (const img of await page.locator('.stills img').all()) {
      await img.scrollIntoViewIfNeeded()
      await expect
        .poll(() => img.evaluate((i: HTMLImageElement) => i.currentSrc))
        .toContain('-phone')
      expect(
        await img.evaluate((i: HTMLImageElement) => i.naturalWidth),
      ).toBeGreaterThan(0)
    }
  })

  for (const [width, height] of [
    [390, 844],
    [360, 640],
    [1280, 800],
  ] as const) {
    test(`at ${width}x${height} the re-run numbers show with the filling grid`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await page.goto(URL)
      await page.evaluate(() => {
        const g = document.querySelector('.again .board')!
        scrollTo(0, scrollY + g.getBoundingClientRect().top - 56)
      })
      await expect
        .poll(() => cells(page, 'again', 'is-upd').count(), { timeout: 8000 })
        .toBeGreaterThan(5)
      const view = await page.evaluate(() => {
        const inside = (e: Element) => {
          const r = e.getBoundingClientRect()
          return r.top >= 0 && r.bottom <= innerHeight
        }
        return {
          dd: [...document.querySelectorAll('[data-again-totals] dd')].map(
            (e) =>
              inside(e) &&
              getComputedStyle(e).visibility === 'visible' &&
              !!e.textContent?.trim(),
          ),
          grid: inside(document.querySelector('[data-grid="again"]')!),
        }
      })
      expect(view).toEqual({ dd: [true, true], grid: true })
    })
  }

  test('keyboard focus reaches the exit links and shows a ring', async ({
    page,
  }) => {
    await page.goto(URL)
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')
      seen.add(
        await page.evaluate(
          () => document.activeElement?.getAttribute('href') ?? '',
        ),
      )
    }
    expect(seen.has('/work/xauusd-breakout-systems')).toBe(true)
    expect(seen.has('/#work')).toBe(true)
  })

  test('the page stays whole when GSAP is blocked', async ({ page }) => {
    await page.route('**/gsap*.js', (r) => r.abort())
    await page.route('**/ScrollTrigger*.js', (r) => r.abort())
    await page.goto(URL)
    await expect(page.locator('.is-held')).toHaveCount(0)
    await expect(page.locator('[data-totals] dd').first()).toBeVisible()
    await expect(page.locator('[data-again-totals] dd').nth(1)).toBeVisible()
    await expect(cells(page, 'stream', 'is-done')).toHaveCount(0)
    await expect(page.locator('[data-grid="stream"]')).toHaveClass(/grid--done/)
  })

  test('End and anchor jumps leave the page in its finished state', async ({
    page,
  }) => {
    await page.goto(URL)
    await page.keyboard.press('End')
    await page.waitForTimeout(800)
    await expect(page.locator('[data-strip]')).toHaveAttribute(
      'data-state',
      'completed',
    )
    await page.goto(URL + '#s8')
    await page.waitForTimeout(800)
    await expect(page.locator('[data-strip]')).toHaveAttribute(
      'data-state',
      'completed',
    )
    await cells(page, 'stream', 'is-done')
      .first()
      .waitFor({ state: 'attached' })
    await expect(cells(page, 'stream', 'is-done')).toHaveCount(100)
  })

  test('resizing across 760px keeps the page sound', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(URL)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(600)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390)
    await page.setViewportSize({ width: 640, height: 360 })
    await page.waitForTimeout(600)
    await expect(page.locator('.is-held')).toHaveCount(0)
  })

  test('has no layout shift while scrolling the whole page', async ({
    page,
  }) => {
    await page.goto(URL)
    await page.evaluate(() => {
      ;(window as unknown as { cls: number }).cls = 0
      new PerformanceObserver((l) => {
        for (const e of l.getEntries() as unknown as {
          value: number
          hadRecentInput: boolean
        }[])
          if (!e.hadRecentInput)
            (window as unknown as { cls: number }).cls += e.value
      }).observe({ type: 'layout-shift', buffered: true })
    })
    const h = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < h; y += 400) {
      await page.evaluate((t) => scrollTo(0, t), y)
      await page.waitForTimeout(40)
    }
    expect(
      await page.evaluate(() => (window as unknown as { cls: number }).cls),
    ).toBeLessThan(0.01)
  })

  for (const [name, at] of [
    ['stream', 0.5],
    ['crash', 0.5],
  ] as const) {
    test(`axe is clean in the middle of ${name}`, async ({ page }) => {
      await page.goto(URL)
      await hold(page, name, at)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((v) => v.id)).toEqual([])
    })
  }

  test('axe is clean while the re-run fills', async ({ page }) => {
    await page.goto(URL)
    await page.evaluate(() => {
      const g = document.querySelector('[data-grid="again"]')!
      scrollTo(0, scrollY + g.getBoundingClientRect().top - 56)
    })
    await expect
      .poll(() => cells(page, 'again', 'is-upd').count())
      .toBeGreaterThan(20)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((v) => v.id)).toEqual([])
  })

  test('shows the full stack sentence beside the team text', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('.copy--team')).toContainText(
      'Laravel 13, SQLite in WAL mode, Redis and Horizon for the queue, Reverb and Echo for live updates, Blade with Alpine and Tailwind, and league/csv for parsing',
    )
  })
})

const none = { cutWhileHeld: [], neverWhole: [], sideways: 0 }

async function reading(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.goto(URL)
  const { cutWhileHeld, neverWhole, held, stripHeights } =
    await readScenes(page)
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  )
  return { held, stripHeights, text: { cutWhileHeld, neverWhole, sideways } }
}

const place = (page: Page) =>
  page.evaluate(() => ({
    page: document.documentElement.scrollHeight,
    scene: [...document.querySelectorAll('main > section')].findLast(
      (s) => s.getBoundingClientRect().top <= innerHeight / 2,
    )?.id,
    held: document.querySelectorAll('.is-held').length,
    filled: document.querySelectorAll('[data-grid="stream"] .is-done').length,
    beat: document.querySelector('[data-beat-now]')?.textContent,
  }))

const middleOf = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect()
    scrollTo({
      top: r.top + scrollY + r.height / 2 - innerHeight / 2,
      behavior: 'instant',
    })
  }, selector)

test.describe('review round 2', () => {
  for (const width of [
    320, 360, 375, 390, 412, 430, 540, 600, 760, 761, 820, 900, 1024, 1280,
    1440,
  ]) {
    test(`${width} wide: every line of the held scenes can be read`, async ({
      page,
    }) => {
      test.slow()
      for (const height of [360, 480, 600, 640, 680, 700, 720, 760, 800, 920]) {
        const { text, stripHeights } = await reading(page, width, height)
        expect(text, `${width}x${height}`).toEqual(none)
        expect(stripHeights, `${width}x${height}`).toHaveLength(1)
      }
    })
  }

  for (const percent of [125, 150]) {
    test(`with ${percent}% text every line of the held scenes can be read`, async ({
      page,
    }) => {
      test.slow()
      await setTextSize(page, percent)
      for (const width of [320, 390, 430, 761, 1024, 1280]) {
        for (const height of [640, 800, 960, 1120]) {
          const { text, stripHeights } = await reading(page, width, height)
          expect(text, `${width}x${height}`).toEqual(none)
          expect(stripHeights, `${width}x${height}`).toHaveLength(1)
        }
      }
    })
  }

  test('the common phones and laptops hold both scenes', async ({ page }) => {
    for (const [width, height] of [
      [360, 640],
      [360, 740],
      [360, 800],
      [375, 667],
      [375, 812],
      [390, 844],
      [412, 915],
      [430, 932],
      [820, 1180],
      [1280, 720],
      [1366, 768],
      [1440, 900],
    ]) {
      const { held, text } = await reading(page, width, height)
      expect(held, `${width}x${height}`).toEqual(['stream', 'crash'])
      expect(text, `${width}x${height}`).toEqual(none)
    }
  })

  for (const [width, from, to] of [
    [390, 745, 664],
    [390, 664, 745],
    [360, 740, 640],
    [844, 390, 330],
    [1280, 800, 700],
  ]) {
    for (const [scene, at] of [
      ['stream', 0.5],
      ['crash', 0.5],
      ['crash', 0.78],
    ] as const) {
      test(`${width}x${from} to ${to} in ${scene} at ${at}: a height change moves nothing`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: from })
        await page.goto(URL)
        await page.waitForTimeout(400)
        await hold(page, scene, at)
        const before = await place(page)
        await page.setViewportSize({ width, height: to })
        await page.waitForTimeout(600)
        expect(await place(page)).toEqual(before)
        await page.setViewportSize({ width, height: from })
        await page.waitForTimeout(600)
        expect(await place(page)).toEqual(before)
      })
    }
  }

  for (const [width, from, to] of [
    [390, 844, 560],
    [360, 640, 480],
    [1280, 800, 480],
  ]) {
    test(`${width}x${from} made ${to} tall: every line can still be read`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: from })
      await page.goto(URL)
      await page.waitForTimeout(400)
      await expect(page.locator('.is-held')).toHaveCount(2)
      await page.setViewportSize({ width, height: to })
      await page.waitForTimeout(600)
      expect((await readScenes(page)).neverWhole).toEqual([])
    })
  }

  for (const id of ['s3', 's4', 's5', 's6', 's7', 's8']) {
    test(`turning the phone keeps the reader in ${id}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(URL)
      await page.waitForTimeout(400)
      await middleOf(page, `#${id}`)
      await page.waitForTimeout(300)
      for (const [width, height] of [
        [844, 390],
        [390, 844],
      ]) {
        await page.setViewportSize({ width, height })
        await page.waitForTimeout(700)
        expect((await place(page)).scene, `${width}x${height}`).toBe(id)
      }
    })
  }

  for (const width of [390, 1280]) {
    for (const id of ['s3', 's4', 's6', 's8']) {
      test(`${width} wide: reloading in ${id} keeps the place and the re-run whole`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 844 })
        await page.goto(URL)
        await page.waitForTimeout(400)
        await middleOf(page, `#${id}`)
        await page.waitForTimeout(300)
        await page.reload()
        await page.waitForTimeout(1000)
        expect((await place(page)).scene).toBe(id)
        await middleOf(page, '#s6')
        await expect
          .poll(
            () =>
              page.evaluate(
                () =>
                  [
                    ...document.querySelectorAll('[data-grid="again"] i'),
                  ].filter((c) => getComputedStyle(c).borderTopWidth === '2px')
                    .length,
              ),
            { timeout: 8000 },
          )
          .toBe(100)
        for (const dd of await page.locator('[data-again-totals] dd').all())
          await expect(dd).toBeVisible()
      })
    }
  }

  test('the strip stays with the crash when the re-run finishes behind it', async ({
    page,
  }) => {
    await page.goto(URL)
    await middleOf(page, '[data-grid="again"]')
    await expect
      .poll(() => cells(page, 'again', 'is-upd').count())
      .toBeGreaterThan(5)
    await expect(page.locator('[data-strip]')).toHaveAttribute(
      'data-state',
      'processing',
    )
    await hold(page, 'crash', 0.52)
    await expect(cells(page, 'again', 'is-upd')).toHaveCount(100, {
      timeout: 8000,
    })
    await page.waitForTimeout(300)
    await expect(page.locator('[data-strip]')).toHaveAttribute(
      'data-state',
      'stalled',
    )
    await expect(page.locator('[data-strip-pos]')).toHaveText('worker stopped')
  })

  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`where nothing is held the strip follows the reader (${reducedMotion})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion })
      await page.setViewportSize({ width: 640, height: 360 })
      await page.goto(URL)
      await expect(page.locator('.is-held')).toHaveCount(0)
      const strip = page.locator('[data-strip]')
      await expect(strip).toHaveAttribute('data-state', 'pending')
      await middleOf(page, '[data-grid="stream"]')
      await expect(strip).toHaveAttribute('data-state', 'completed')
      await middleOf(page, '[data-grid="crash"]')
      await expect(strip).toHaveAttribute('data-state', 'stalled')
      await expect(page.locator('[data-beat-now]')).toHaveText(
        'Worker died mid-write',
      )
      await middleOf(page, '#s8')
      await expect(strip).toHaveAttribute('data-state', 'completed')
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
      await expect(strip).toHaveAttribute('data-state', 'pending')
    })
  }

  test('the text in the phone crops is at least 11 px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(URL)
    const smallest = { processing: 12, results: 15 }
    for (const [name, px] of Object.entries(smallest)) {
      const img = page.locator(`.stills img[src*="import-${name}"]`)
      await img.scrollIntoViewIfNeeded()
      await expect
        .poll(() => img.evaluate((i: HTMLImageElement) => i.currentSrc))
        .toContain(`import-${name}-phone`)
      const scale = await img.evaluate(
        (i: HTMLImageElement) => i.clientWidth / i.naturalWidth,
      )
      expect(px * scale, name).toBeGreaterThanOrEqual(11)
    }
  })
})
