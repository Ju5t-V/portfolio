import { expect, test, type Locator, type Page } from '@playwright/test'
import { profile } from '../src/content/profile'
import { projects } from '../src/content/projects'
import { generatedUrl, rebuiltFiles, rebuiltPages } from '../src/lib/rebuild'

const cards = [
  'pkr-uhf2w-radio',
  'coding-survival',
  'csv-import-engine',
  'xauusd-breakout-systems',
  'onebar-gold-ea',
  'crypto-momentum',
  'qqq-opening-range-breakout',
  'fibonacci-bos-indicator',
  'blender-product-video',
  'mouse-shell',
  'switch-audit-tool',
  'prop-firm-research',
  'cannon-critters',
]
const RADIO = 'https://pkr-uhf2w.vercel.app'

function titleOf(slug: string) {
  const project = projects.find((p) => p.slug === slug)
  if (!project) throw new Error(`Unknown project ${slug}`)
  return project.title
}

async function openHome(page: Page, url = '/') {
  await page.goto(url)
  await expect(page.locator('html')).toHaveClass(/is-live/)
  await expect(page.locator('.loader')).toHaveCount(0)
}

async function focusCard(page: Page, index: number) {
  await page.evaluate(
    ([i, total]) => {
      const run = document.querySelector('.work-run')!
      const { top, height } = run.getBoundingClientRect()
      scrollTo(0, scrollY + top + (i / (total - 1)) * (height - innerHeight))
    },
    [index, cards.length],
  )
  const card = page.locator('.card').nth(index)
  await expect(card).toHaveClass(/is-focus/)
  return card
}

async function hoverSettled(page: Page, media: Locator) {
  await media.evaluate(
    (el) =>
      new Promise<void>((resolve) => {
        let last = NaN
        let still = 0
        const check = () => {
          const { x } = el.getBoundingClientRect()
          still = Math.abs(x - last) < 0.5 ? still + 1 : 0
          last = x
          if (still >= 5) resolve()
          else requestAnimationFrame(check)
        }
        check()
      }),
  )
  const box = (await media.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
}

for (const path of Object.values(rebuiltPages)) {
  test(`${path} loads cleanly and asks only the radio site for anything else`, async ({
    page,
    baseURL,
  }) => {
    const problems: string[] = []
    const foreign = new Set<string>()
    page.on('console', (message) => {
      const from = message.location().url
      if (message.type() === 'error' && !from.startsWith(RADIO)) {
        problems.push(message.text())
      }
    })
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('requestfailed', (request) => {
      const droppedClip =
        request.url().endsWith('.mp4') &&
        request.failure()?.errorText === 'net::ERR_ABORTED'
      if (request.frame() === page.mainFrame() && !droppedClip) {
        problems.push(request.url())
      }
    })
    page.on('response', (response) => {
      if (response.url().startsWith(baseURL!) && response.status() >= 400) {
        problems.push(`${response.status()} ${response.url()}`)
      }
    })
    page.on('request', (request) => {
      const { origin, protocol } = new URL(request.url())
      const ours = request.frame() === page.mainFrame()
      if (
        protocol !== 'data:' &&
        origin !== baseURL &&
        (ours || request.isNavigationRequest())
      ) {
        foreign.add(origin)
      }
    })
    await page.goto(path)
    await page.waitForLoadState('load')
    const height = await page.evaluate(() => document.body.scrollHeight)
    for (let y = 0; y < height + 800; y += 700) {
      await page.evaluate((top) => scrollTo(0, top), y)
      await page.waitForTimeout(80)
    }
    await page.waitForTimeout(500)
    expect(problems).toEqual([])
    expect([...foreign].filter((origin) => origin !== RADIO)).toEqual([])
  })
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  for (const width of [375, 1440]) {
    test(`cards link to their case studies and nothing overflows at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/')
      for (const [index, slug] of cards.entries()) {
        const card = page.locator('.card').nth(index)
        await expect(card.locator('.card__title')).toHaveText(titleOf(slug))
        if (slug === 'coding-survival') continue
        await expect(card.locator('a.card__hit')).toHaveAttribute(
          'href',
          `/work/${slug}`,
        )
        await expect(card.locator('.card__act')).toHaveText('Open case study')
      }
      await expect(
        page.locator('.work__hint').getByRole('link', { name: 'case study' }),
      ).toHaveAttribute('href', '/work/coding-survival')
      const scrollWidth = await page
        .locator('html')
        .evaluate((root) => root.scrollWidth)
      expect(scrollWidth).toBeLessThanOrEqual(width)
    })
  }

  test('contact has the email, GitHub and the way to the about page', async ({
    page,
  }) => {
    await page.goto('/')
    const contact = page.locator('#contact')
    for (const { id, url } of profile.socials) {
      const link = contact.locator(`a[href="${url}"]`)
      await expect(link, id).toHaveCount(1)
    }
    await contact.getByRole('link', { name: 'About and timeline' }).click()
    await expect(page).toHaveURL(/\/about$/)
    for (const name of ['How I build with AI', 'Timeline']) {
      await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
    }
  })
})

test.describe('gallery', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  for (const [index, slug] of cards.entries()) {
    if (slug === 'coding-survival') continue
    test(`card ${index + 1} opens /work/${slug}`, async ({ page }) => {
      await openHome(page)
      const card = await focusCard(page, index)
      await card.locator('.card__media').click()
      await expect(page).toHaveURL(new RegExp(`/work/${slug}$`))
      await expect(page.locator('h1')).toHaveText(titleOf(slug))
    })
  }

  test('card 3 names its action in the HUD', async ({ page }) => {
    await openHome(page)
    const card = await focusCard(page, 2)
    await hoverSettled(page, card.locator('.card__media'))
    await expect(card.locator('.card__pop-act')).toBeVisible()
    await expect(card.locator('.card__pop-act')).toHaveText('Open case study →')
  })

  test('card 2 plays the demo and its overlay links to the case study', async ({
    page,
  }) => {
    await openHome(page)
    const card = await focusCard(page, 1)
    await card.locator('.card__media').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('link', { name: 'Read the case study' }).click()
    await expect(page).toHaveURL(/\/work\/coding-survival$/)
  })

  test('the Coding Survival page leads on to CSV Import Engine', async ({
    page,
  }) => {
    await page.goto('/work/coding-survival')
    await page.getByRole('link', { name: /CSV Import Engine/ }).click()
    await expect(page).toHaveURL(/\/work\/csv-import-engine$/)
  })
})

test.describe('gallery on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  for (const index of [2, 7, 8, 9, 10, 11, 12]) {
    test(`tapping card ${index + 1} opens its page`, async ({ page }) => {
      await openHome(page)
      const card = page.locator('.card').nth(index)
      await card.evaluate((node) => node.scrollIntoView())
      await expect(card).toHaveClass(/is-focus/)
      const box = await card.locator('.card__act').boundingBox()
      await page.touchscreen.tap(
        box!.x + box!.width / 2,
        box!.y + box!.height / 2,
      )
      await expect(page).toHaveURL(new RegExp(`/work/${cards[index]}$`))
    })
  }
})

async function plateContrast(page: Page, card: Locator) {
  const box = (await card.locator('.card__media').boundingBox())!
  const shot = await page.screenshot({
    clip: {
      x: box.x + box.width * 0.3,
      y: box.y + box.height * 0.3,
      width: box.width * 0.4,
      height: box.height * 0.4,
    },
  })
  return page.evaluate(async (png) => {
    const img = new Image()
    img.src = `data:image/png;base64,${png}`
    await img.decode()
    const g = new OffscreenCanvas(img.width, img.height).getContext('2d')!
    g.drawImage(img, 0, 0)
    const { data } = g.getImageData(0, 0, img.width, img.height)
    const greens = data.filter((_, i) => i % 4 === 1)
    return (
      greens.reduce((a, b) => Math.max(a, b)) -
      greens.reduce((a, b) => Math.min(a, b))
    )
  }, shot.toString('base64'))
}

for (const [name, viewport] of [
  ['desktop', { width: 1440, height: 900 }],
  ['a phone', { width: 390, height: 844 }],
] as const) {
  test.describe(`gallery pictures on ${name}`, () => {
    test.use({ viewport })

    for (const [index, slug] of [...cards.entries()].slice(1)) {
      test(`card ${index + 1} (${slug}) draws its picture`, async ({
        page,
      }) => {
        await openHome(page)
        const card =
          name === 'desktop'
            ? await focusCard(page, index)
            : page.locator('.card').nth(index)
        if (name === 'a phone') {
          await card.evaluate((node) => node.scrollIntoView())
          await expect(card).toHaveClass(/is-focus/)
        }
        await expect
          .poll(() => plateContrast(page, card), { timeout: 15_000 })
          .toBeGreaterThan(20)
      })
    }
  })
}

test.describe('old links', () => {
  for (const id of ['now', 'lab', 'ai', 'timeline']) {
    test(`/#${id} lands on the about page`, async ({ page }) => {
      await page.goto(`/?ref=x#${id}`)
      await expect(page).toHaveURL(new RegExp(`/about\\?ref=x#${id}$`))
      await expect(page.locator(`#${id}-title`)).toBeInViewport()
    })
  }

  for (const width of [390, 1440]) {
    for (const [id, heading] of [
      ['work', '#work-title'],
      ['contact', '.foot__title'],
    ]) {
      test(`/#${id} lands on the new section at ${width}px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 844 })
        await openHome(page, `/#${id}`)
        await expect(page.locator(heading)).toBeInViewport()
      })
    }
  }
})

test('the live radio board waits for the first scroll', async ({ page }) => {
  const radio: string[] = []
  page.on('request', (request) => {
    if (request.url().startsWith(RADIO)) radio.push(request.url())
  })
  await openHome(page)
  await page.evaluate(() => dispatchEvent(new Event('scroll')))
  expect(await page.locator('iframe').count()).toBe(0)
  await page.waitForLoadState('networkidle')
  expect(radio).toEqual([])
  await page.mouse.wheel(0, 200)
  await expect.poll(() => radio.length).toBeGreaterThan(0)
})

for (const path of ['/', '/work/pkr-uhf2w-radio']) {
  test(`${path} without 3D shows its title without moving the page`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = new Proxy(
        HTMLCanvasElement.prototype.getContext,
        {
          apply: (target, self, args) =>
            String(args[0]).startsWith('webgl')
              ? null
              : Reflect.apply(target, self, args),
        },
      )
      let shift = 0
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          shift += (entry as PerformanceEntry & { value: number }).value
        }
        document.documentElement.dataset.shift = String(shift)
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await page.goto(path)
    await expect(page.locator('.fallback-title')).toHaveCount(1)
    await expect(page.locator('.fallback-title')).toBeVisible()
    await expect(page.locator('h1')).toHaveCount(1)
    await page.waitForTimeout(1000)
    expect(
      Number((await page.locator('html').getAttribute('data-shift')) ?? 0),
    ).toBeLessThan(0.05)
  })
}

test('without 3D the name paints before the page code arrives', async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.route(/\.js$/, (route) =>
    route.request().url().endsWith('/no-3d.js')
      ? route.continue()
      : new Promise(() => {}),
  )
  await page.route(/old-links\.js$/, (route) => route.continue())
  await page.goto('/', { waitUntil: 'commit' })
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<string>((done) => {
            new PerformanceObserver((list) => {
              const last = list.getEntries().at(-1) as unknown as {
                element?: Element
              }
              done(last.element?.className ?? '')
            }).observe({ type: 'largest-contentful-paint', buffered: true })
            setTimeout(() => done('nothing painted'), 1000)
          }),
      ),
    )
    .toBe('fallback-title')
  await expect(page.locator('.fallback-title')).toBeVisible()
  await expect(page.locator('.loader')).toBeHidden()
})

test.describe('loader', () => {
  for (const [url, shown] of [
    ['/', true],
    ['/?skip', false],
    ['/?ref=cv', false],
    ['/?utm_source=mail', false],
    ['/#work', false],
  ] as const) {
    test(`${shown ? 'plays' : 'is skipped'} on ${url}`, async ({ page }) => {
      await page.addInitScript(() => {
        new MutationObserver(() => {
          const { dataset } = document.documentElement
          if (dataset.phase === 'loading') dataset.loaderPlayed = ''
        }).observe(document, { subtree: true, attributeFilter: ['data-phase'] })
      })
      await openHome(page, url)
      expect(
        await page.evaluate(
          () => 'loaderPlayed' in document.documentElement.dataset,
        ),
      ).toBe(shown)
    })
  }
})

test.describe('head and files', () => {
  for (const path of [...Object.values(rebuiltPages), '/about']) {
    test(`${path} has its own title, canonical and share image`, async ({
      page,
      request,
    }) => {
      await page.goto(path)
      const project = projects.find(({ slug }) => path === `/work/${slug}`)
      const title = project
        ? `${project.title} — Voon Shao Zhe`
        : {
            '/': 'Voon Shao Zhe — Pit Wall',
            '/about': 'About — Voon Shao Zhe',
            '/how-i-work': 'How I work with AI agents — Voon Shao Zhe',
          }[path]
      await expect(page).toHaveTitle(title!)
      const canonical = page.locator('link[rel="canonical"]')
      await expect(canonical).toHaveCount(1)
      const href = await canonical.getAttribute('href')
      expect(new URL(href!).pathname).toBe(path)
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
        'content',
        title!,
      )
      for (const selector of [
        'meta[property="og:image"]',
        'link[rel="icon"]',
      ]) {
        const tag = page.locator(selector)
        const url =
          (await tag.getAttribute('content')) ??
          (await tag.getAttribute('href'))
        const { pathname } = new URL(url!, 'http://x')
        const res = await request.get(pathname)
        expect(res.headers()['content-type'], selector).toMatch(/^image[/]/)
      }
    })
  }

  test('generated and oddly encoded URLs redirect to the clean ones', async ({
    request,
  }) => {
    const urls = [
      ...rebuiltFiles.map((file) => [generatedUrl(file), rebuiltPages[file]]),
      ['/work/coding%2Dsurvival', '/work/coding-survival'],
    ]
    for (const [from, to] of urls) {
      const res = await request.get(from, { maxRedirects: 0 })
      expect(res.status(), from).toBe(308)
      expect(new URL(res.headers().location, 'http://x').pathname).toBe(to)
    }
  })

  test('pages revalidate and their assets are cached by content hash', async ({
    page,
    request,
  }) => {
    const res = await page.goto('/')
    expect(res?.headers()['cache-control']).toContain('max-age=0')
    const assets = await page
      .locator('script[src], link[rel="stylesheet"]')
      .evaluateAll((nodes) =>
        nodes.map((n) => n.getAttribute('src') ?? n.getAttribute('href')),
      )
    expect(assets.length).toBeGreaterThan(5)
    for (const url of assets) {
      expect(url).toMatch(/^[/]rebuild[/][0-9a-f]{12}[/]/)
      const { status, headers } = await request
        .get(url!)
        .then((r) => ({ status: r.status(), headers: r.headers() }))
      expect(status, url!).toBe(200)
      expect(headers['cache-control']).toContain('immutable')
    }
  })

  test('the sitemap lists home, about, how I work and every case study once', async ({
    request,
  }) => {
    const xml = await (await request.get('/sitemap.xml')).text()
    const paths = Array.from(
      xml.matchAll(/<loc>([^<]+)/g),
      ([, loc]) => new URL(loc).pathname,
    )
    expect(paths.sort()).toEqual(
      [
        '/',
        '/about',
        '/how-i-work',
        ...projects.filter((p) => p.featured).map((p) => `/work/${p.slug}`),
      ].sort(),
    )
  })
})
