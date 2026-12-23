import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import fib from '../src/content/studies/fibonacci-bos-indicator.json'
import { readPixels, lowContrast } from './read-pixels'
import { setTextSize } from './read-scenes'

test.describe.configure({ mode: 'parallel' })

const URL = process.env.FIB_URL ?? '/work/fibonacci-bos-indicator'
const mdx = readFileSync(
  'src/content/work/fibonacci-bos-indicator.mdx',
  'utf8',
).replaceAll('\r\n', '\n')
const steps = [...mdx.matchAll(/^\s+'([^']+)',$/gm)].map((m) => m[1])
const PHONES = [
  [360, 640],
  [375, 667],
  [390, 664],
  [393, 659],
  [412, 730],
  [390, 844],
  [430, 932],
] as const
const CAVEAT = 'Backtests are not a promise of future results.'

const minus = (t: string) => t.replace(/-(?=\d)/g, '−')
const parts = (text: string) =>
  text
    .match(/^(\S+) \[(\S+), (\S+)\]/)!
    .slice(1)
    .map(minus)
const table = (start: string) =>
  fib.tables.find((t) => t.caption.startsWith(start))!
const closedTable = table('Mean R per trade after costs, by trade')
const openTable = table('Mean R per trade after costs without')
const zoneTable = table('Zone against a random walk')

type Expected = {
  tf: string
  how: string
  mid: string
  lo: string
  hi: string
  ticked: boolean
}
const cells: Expected[] = [
  ...closedTable.columns.slice(2).flatMap((how, k) =>
    closedTable.rows.map((r) => {
      const [mid, lo, hi] = parts(r[k + 2])
      return { tf: r[0], how, mid, lo, hi, ticked: r[k + 2].includes('✔') }
    }),
  ),
  ...openTable.rows.map((r) => {
    const [mid, lo, hi] = parts(r[2])
    return {
      tf: r[0],
      how: 'TP2 or stop, without the 21:55 close',
      mid,
      lo,
      hi,
      ticked: false,
    }
  }),
]

const settle = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready
    for (let last = -1, same = 0; same < 4;) {
      await new Promise(requestAnimationFrame)
      same = scrollY === last ? same + 1 : 0
      last = scrollY
    }
  })

async function open(page: Page, width = 1280, height = 800) {
  await page.setViewportSize({ width, height })
  await page.goto(URL)
  await settle(page)
}

async function inHold(page: Page, name: string, p: number) {
  await page.evaluate(
    ([n, at]) => {
      const hold = document.querySelector(`[data-hold="${n}"]`)!
      const stage = hold.querySelector<HTMLElement>('.stage')!
      const top = hold.getBoundingClientRect().top + scrollY
      scrollTo({
        top:
          top +
          (at as number) *
            ((hold as HTMLElement).offsetHeight - stage.offsetHeight),
        behavior: 'instant',
      })
    },
    [name, p] as const,
  )
  await page.waitForTimeout(60)
}

const middleOf = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect()
    scrollTo({
      top: scrollY + r.top + r.height / 2 - innerHeight / 2,
      behavior: 'instant',
    })
  }, selector)

const readOut = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>('[data-out]')].map((e) => [
        e.dataset.out,
        e.textContent!.trim(),
      ]),
    ),
  )

const says = (c: Expected) => {
  if (Number(c.hi.replace('−', '-')) >= 0) return 'Range includes zero'
  if (c.how.includes('without'))
    return 'Range below zero, before any correction'
  return c.ticked
    ? 'Below zero after a correction for 20 comparisons'
    : 'Range below zero, but not after a correction for 20 comparisons'
}

async function expectRead(page: Page, c: Expected, label: string) {
  const out = await readOut(page)
  expect(out, label).toMatchObject({ tf: c.tf, mid: c.mid, lo: c.lo, hi: c.hi })
  expect(out.how, label).toBe(c.how)
  expect(out.says, label).toBe(says(c))
  await expect(page.locator('[data-read]')).toBeVisible()
}

const cutText = (page: Page) =>
  page.evaluate(() => {
    const out = new Set<string>()
    const caveat = document
      .querySelector('.caveat')!
      .getBoundingClientRect().top
    for (const stage of document.querySelectorAll('.is-held .stage')) {
      const hold = stage.parentElement!.getBoundingClientRect()
      if (hold.top > 2 || hold.bottom < innerHeight - 2) continue
      const st = stage.getBoundingClientRect()
      if (st.top < -1 || st.bottom > innerHeight + 1) out.add('stage moves')
      const boxes = [
        ...stage.querySelectorAll(
          'h2,p,li,.pin b,.size b,.setup__names span,.rail,.duel__key span,.col__n',
        ),
      ]
        .filter(
          (e) =>
            getComputedStyle(e).visibility !== 'hidden' &&
            e.getClientRects().length &&
            !e.querySelector('.col__n'),
        )
        .map((e) => {
          const g = document.createRange()
          g.selectNodeContents(e)
          return [e, g.getBoundingClientRect()] as const
        })
        .filter(([, q]) => q.width)
      for (const [e, q] of boxes)
        if (
          q.left < 0 ||
          q.right > innerWidth ||
          q.top < 0 ||
          q.bottom > caveat + 1
        )
          out.add(`cut ${e.textContent!.trim().slice(0, 16)}`)
      for (let a = 0; a < boxes.length; a++)
        for (let c = a + 1; c < boxes.length; c++) {
          const [e, q] = boxes[a]
          const [f, r] = boxes[c]
          if (e.contains(f) || f.contains(e)) continue
          if (
            Math.min(q.right, r.right) - Math.max(q.left, r.left) > 1 &&
            Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 3
          )
            out.add(
              `clash ${e.textContent!.trim().slice(0, 12)} / ${f.textContent!.trim().slice(0, 12)}`,
            )
        }
    }
    return [...out]
  })

const heldNames = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-hold].is-held')].map(
      (h) => h.dataset.hold,
    ),
  )

async function sweepHolds(page: Page, expectHeld: boolean) {
  const names = await heldNames(page)
  if (expectHeld) expect(names).toEqual(['draws', 'toss'])
  const problems: string[] = []
  for (const name of names)
    for (let p = 0; p <= 1.0001; p += 0.05) {
      await inHold(page, name as string, p)
      problems.push(
        ...(await cutText(page)).map((t) => `${name} ${p.toFixed(2)} ${t}`),
      )
    }
  return problems
}

test.describe('the rebuilt page', () => {
  test('has its title, canonical and JSON-LD, one h1, and leads on to AG03MK2', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('h1')).toHaveText('Fibonacci BOS Fast')
    await expect(page).toHaveTitle(/^Fibonacci BOS Fast — /)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/work\/fibonacci-bos-indicator$/,
    )
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()
    expect(blocks.map((b) => JSON.parse(b)['@type'])).toContain('CreativeWork')
    await expect(
      page.getByRole('link', { name: /Selected work/ }),
    ).toHaveAttribute('href', '/#work')
    await expect(
      page.getByRole('link', { name: /AG03MK2 Deck Toggle/ }),
    ).toHaveAttribute('href', '/work/ag03mk2-deck-toggle')
    await expect(page.locator('a[href*="github.com"]')).toHaveCount(0)
  })

  test('lists the six steps of the MDX in order and names the run', async ({
    page,
  }) => {
    await page.goto(URL)
    expect(steps).toHaveLength(6)
    await expect(page.locator('[data-steps] li')).toHaveText(steps)
    await expect(page.locator('.run')).toHaveText(fib.run)
  })

  test('shows every figure of the data: tiles, five zone ranges, 25 results, alerts and the tables', async ({
    page,
  }) => {
    await page.goto(URL)
    for (const t of fib.tiles)
      await expect(
        page.locator('.tiles div').filter({ hasText: t.label }),
      ).toContainText(t.value)
    const cols = page.locator('.col')
    await expect(cols).toHaveCount(zoneTable.rows.length)
    for (const [i, [tf, setups, text]] of zoneTable.rows.entries()) {
      const [mid, lo, hi] = parts(text)
      await expect(cols.nth(i)).toContainText(tf)
      await expect(cols.nth(i).locator('strong')).toHaveText(mid)
      await expect(cols.nth(i).locator('.col__n > span')).toHaveText(
        `${lo} to ${hi}`,
      )
      await expect(cols.nth(i).locator('small')).toHaveText(`${setups} setups`)
    }
    const inputs = page.locator('.cell input')
    await expect(inputs).toHaveCount(25)
    for (const [i, c] of cells.entries()) {
      const d = await inputs
        .nth(i)
        .evaluate((e) => ({ ...(e as HTMLElement).dataset }))
      expect([d.tf, d.how, d.mid, d.lo, d.hi]).toEqual([
        c.tf,
        c.how,
        c.mid,
        c.lo,
        c.hi,
      ])
    }
    const alerts = fib.tables[0].rows.map((r) => r[1].replace(/\D+$/, ''))
    await expect(page.locator('.same__n').first()).toContainText(
      alerts[0].split(' ')[0],
    )
    const dots = (kind: string) =>
      page
        .locator(`.field--${kind} path`)
        .getAttribute('d')
        .then((d) =>
          [...d!.matchAll(/h(\d+)\.01/g)].reduce((n, m) => n + +m[1] + 1, 0),
        )
    expect(await dots('same')).toBe(Number(alerts[0].replace(/\D/g, '')))
    expect(await dots('extra')).toBe(121)
    await expect(page.locator('.extra .same__n')).toContainText('121 of 121')
    for (const t of fib.tables) {
      const body = page
        .locator('table')
        .filter({ has: page.locator('caption', { hasText: t.caption }) })
      await expect(body.locator('tbody tr')).toHaveCount(t.rows.length)
      await expect(body.locator('tbody tr').first()).toContainText(
        minus(t.rows[0][1]),
      )
    }
  })

  test('says "showed no edge", never "has no edge", and "every zone range includes zero" only about the zone test', async ({
    page,
  }) => {
    await page.goto(URL)
    await page
      .locator('details')
      .evaluate((d: HTMLDetailsElement) => (d.open = true))
    const text = (await page.locator('main').textContent())!
    expect(text).toContain('The tests showed no edge.')
    expect(text).not.toMatch(/has no edge/i)
    const every = [...text.matchAll(/every [\w ]*range includes zero/gi)].map(
      (m) => m[0].toLowerCase(),
    )
    expect(every).toEqual([
      'every zone range includes zero',
      'every zone range includes zero',
    ])
    for (const where of ['#s1', '#s2', '#s3', '#s5', '#s6', '#s7'])
      expect(await page.locator(where).innerText(), where).not.toMatch(
        /every [\w ]*range includes zero/i,
      )
    await expect(page.locator('#s4 .says [data-say="2"]')).toHaveText(
      'Every zone range includes zero.',
    )
  })

  test('puts the later check that counted the expiry and spread limit right after the sentence about them', async ({
    page,
  }) => {
    await page.goto(URL)
    const copy = page.locator('#s4 .copy p').first()
    await expect(copy).toContainText(
      'without the indicator’s setup expiry or spread limit. A later check that counted both scored the zone lower on all five timeframes. On M5 and H1 its whole range was below zero, before any correction for the number of comparisons.',
    )
  })

  for (const [width, height] of [
    [390, 664],
    [1280, 720],
  ] as const)
    test(`the first screen at ${width}x${height} shows No edge, "The tests showed no edge." right under it, and the credit to 523 - MDC v1.12`, async ({
      page,
    }) => {
      await open(page, width, height)
      const box = (s: string) => page.locator(s).first().boundingBox()
      const word = (await box('.verdict__word'))!
      const say = (await box('.verdict__say'))!
      const credit = (await box('.verdict__credit'))!
      const caveat = (await box('.caveat'))!.y
      await expect(page.locator('.verdict__word')).toHaveText(/No\s+edge/)
      await expect(page.locator('.verdict__say')).toHaveText(
        'The tests showed no edge.',
      )
      await expect(page.locator('.verdict__credit')).toContainText(
        '523 - MDC v1.12',
      )
      await expect(page.locator('.verdict__credit')).toContainText(
        'which I did not write',
      )
      expect(say.y).toBeGreaterThanOrEqual(word.y + word.height - 1)
      for (const b of [word, say, credit]) {
        expect(b.y).toBeGreaterThanOrEqual(0)
        expect(b.y + b.height).toBeLessThanOrEqual(caveat)
      }
    })
})

test.describe('the 25 results', () => {
  test('each cell is read out right by click, by tap and by the arrow keys', async ({
    page,
    browser,
    baseURL,
  }) => {
    test.slow()
    await open(page, 1280, 900)
    const toggle = page.getByRole('switch', {
      name: 'Close every trade at 21:55',
    })
    for (const [i, c] of cells.entries()) {
      if (i === 20) await toggle.click()
      await page.locator('.cell').nth(i).click()
      await expectRead(page, c, `click ${i}`)
    }
    await expect(page.locator('.cell input').nth(24)).toBeChecked()

    await page.reload()
    await settle(page)
    await page.locator('.cell input').first().focus()
    await expectRead(page, cells[0], 'key start')
    for (let i = 1; i < 20; i++) {
      await page.keyboard.press('ArrowRight')
      await expectRead(page, cells[i], `right ${i}`)
    }
    for (let i = 19; i >= 5; i -= 5) {
      await page.keyboard.press('ArrowUp')
      await expectRead(page, cells[i - 5], `up ${i}`)
    }
    for (const [i, from] of [10, 11, 12, 13, 14].entries()) {
      await page.locator('.cell input').nth(from).focus()
      await page.keyboard.press('ArrowDown')
      await expectRead(page, cells[from + 5], `down ${i}`)
    }
    await page.locator('.cell input').nth(19).focus()
    await page.keyboard.press('ArrowDown')
    await expectRead(page, cells[19], 'closed row has nothing below it')
    await toggle.focus()
    await page.keyboard.press('Space')
    await page.locator('.cell input').nth(15).focus()
    await page.keyboard.press('ArrowDown')
    await expectRead(page, cells[20], 'down into the 21:55-free row')
    for (let i = 21; i < 25; i++) {
      await page.keyboard.press('ArrowRight')
      await expectRead(page, cells[i], `open right ${i}`)
    }

    const touch = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      baseURL,
    })
    const phone = await touch.newPage()
    await phone.goto(URL)
    await settle(phone)
    for (const [i, c] of cells.entries()) {
      if (i === 20)
        await phone
          .getByRole('switch', { name: 'Close every trade at 21:55' })
          .tap()
      await phone.locator('.cell').nth(i).tap()
      await expectRead(phone, c, `tap ${i}`)
    }
    await touch.close()
  })

  test('the 21:55 switch works by keyboard and by touch, and M30 and H1 read as losses without it but not with it', async ({
    page,
    browser,
    baseURL,
  }) => {
    await open(page, 1280, 900)
    const open55 = page.locator('[data-open]')
    const sw = page.getByRole('switch', { name: 'Close every trade at 21:55' })
    await expect(sw).toBeChecked()
    await expect(open55).toBeHidden()
    for (const tf of ['M30', 'H1']) {
      const row = cells.filter(
        (c) => c.how !== 'TP2 or stop, without the 21:55 close' && c.tf === tf,
      )
      for (const c of row)
        expect(
          Number(c.hi.replace('−', '-')),
          `${tf} ${c.how} includes zero with the close`,
        ).toBeGreaterThanOrEqual(0)
    }
    await sw.focus()
    await page.keyboard.press('Space')
    await expect(sw).not.toBeChecked()
    await expect(open55).toBeVisible()
    await expectRead(
      page,
      cells.find((c) => c.tf === 'M30' && c.how.includes('without'))!,
      'M30 read-out',
    )
    for (const tf of ['M30', 'H1']) {
      const c = cells.find((x) => x.tf === tf && x.how.includes('without'))!
      expect(
        Number(c.hi.replace('−', '-')),
        `${tf} loses without the close`,
      ).toBeLessThan(0)
      await open55
        .locator('.cell')
        .nth(['M1', 'M5', 'M15', 'M30', 'H1'].indexOf(tf))
        .click()
      expect((await readOut(page)).says).toBe(
        'Range below zero, before any correction',
      )
    }
    await expect(open55.locator('.row__say')).toHaveText(
      'Without it, the same setups also lost on M30 and H1, before any correction for the number of comparisons.',
    )
    await page.keyboard.press('Tab')
    await sw.focus()
    await page.keyboard.press('Space')
    await expect(open55).toBeHidden()
    expect((await readOut(page)).how).not.toContain('without')

    const touch = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      baseURL,
    })
    const phone = await touch.newPage()
    await phone.goto(URL)
    await settle(phone)
    const psw = phone.getByRole('switch', {
      name: 'Close every trade at 21:55',
    })
    await psw.tap()
    await expect(phone.locator('[data-open]')).toBeVisible()
    expect((await readOut(phone)).tf).toBe('M30')
    await psw.tap()
    await expect(phone.locator('[data-open]')).toBeHidden()
    await touch.close()
  })

  test('without scripts all 25 cells and all five zone ranges are on the page with their figures', async ({
    browser,
    baseURL,
  }) => {
    const plain = await browser.newContext({
      javaScriptEnabled: false,
      baseURL,
    })
    const page = await plain.newPage()
    await page.goto(URL)
    await expect(page.locator('.cell')).toHaveCount(25)
    for (const [i, c] of cells.entries()) {
      const cell = page.locator('.cell').nth(i)
      await expect(cell).toBeVisible()
      await expect(cell).toContainText(
        `${c.tf}, ${c.how}: ${c.mid}, 95% range ${c.lo} to ${c.hi}`,
      )
    }
    const cols = page.locator('.col')
    await expect(cols).toHaveCount(5)
    for (const [i, [tf, , text]] of zoneTable.rows.entries()) {
      const [mid, lo, hi] = parts(text)
      await expect(cols.nth(i)).toBeVisible()
      const t = (await cols.nth(i).innerText()).replace(/\s+/g, ' ')
      expect(t).toContain(tf)
      expect(t).toContain(mid)
      expect(t).toContain(`${lo} to ${hi}`)
    }
    await expect(page.locator('[data-open]')).toBeVisible()
    await expect(page.locator('[data-read]')).toBeHidden()
    await expect(page.locator('[data-switch]')).toBeHidden()
    await expect(page.locator('.verdict__word')).toBeVisible()
    await expect(page.locator('.verdict__say')).toBeVisible()
    expect(
      await page.evaluate(
        () =>
          [...document.querySelectorAll('main *')].filter(
            (e) => getComputedStyle(e).visibility === 'hidden',
          ).length,
      ),
    ).toBe(0)
    await expect(page.locator('.is-held')).toHaveCount(0)
    await plain.close()
  })
})

test.describe('layout', () => {
  for (const [width, height] of [...PHONES, [1280, 720]] as const)
    test(`both held scenes hold at ${width}x${height} with nothing cut or covered`, async ({
      page,
    }) => {
      test.slow()
      await open(page, width, height)
      expect(await sweepHolds(page, true)).toEqual([])
    })

  for (const [width, height] of PHONES)
    test(`${width}x${height} with letter widths rounded to whole pixels: still held, nothing cut`, async ({
      page,
    }) => {
      test.slow()
      test.skip(
        process.platform === 'linux',
        'Linux rounds letter widths by itself',
      )
      await page.addInitScript(() => {
        const sheet = new CSSStyleSheet()
        sheet.replaceSync(
          '.stage :is(p, li, b, strong, h2, span) { letter-spacing: 0.4px !important }',
        )
        document.adoptedStyleSheets = [sheet]
      })
      await open(page, width, height)
      expect(await sweepHolds(page, true)).toEqual([])
    })

  test('no sideways scroll from 320 to 1920 wide, 540 included, at 100% and 150% text', async ({
    page,
  }) => {
    test.slow()
    await page.goto(URL)
    for (const rem of [100, 150])
      for (const w of [
        320, 360, 390, 540, 599, 600, 768, 899, 900, 1024, 1280, 1920,
      ]) {
        await page.setViewportSize({ width: w, height: 800 })
        await page.evaluate(
          (r) => (document.documentElement.style.fontSize = `${r}%`),
          rem,
        )
        await page.waitForTimeout(120)
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          `${rem}% at ${w}`,
        ).toBeLessThanOrEqual(0)
      }
  })

  for (const percent of [125, 150])
    test(`at ${percent}% browser text nothing runs off sideways and each held scene holds whole or lets go`, async ({
      page,
    }) => {
      test.slow()
      await setTextSize(page, percent)
      for (const [w, h] of [...PHONES, [1280, 720]] as const) {
        await open(page, w, h)
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          `${w}x${h}`,
        ).toBeLessThanOrEqual(0)
        expect(await sweepHolds(page, false), `${w}x${h}`).toEqual([])
        const freed = await page.evaluate(
          () =>
            [
              ...document.querySelectorAll(
                '[data-hold]:not(.is-held) .stage *',
              ),
            ].filter((e) => getComputedStyle(e).visibility === 'hidden').length,
        )
        expect(freed, `${w}x${h} released scenes show everything`).toBe(0)
      }
    })

  test('a reload in the middle of every scene comes back to the same place', async ({
    page,
  }) => {
    test.slow()
    await open(page, 390, 664)
    for (const id of ['s1', 's2', 's3', 's4', 's5', 's6', 's7']) {
      await middleOf(page, `#${id}`)
      await settle(page)
      const before = await page.evaluate(() => scrollY)
      await page.reload()
      await settle(page)
      expect(
        Math.abs((await page.evaluate(() => scrollY)) - before),
        id,
      ).toBeLessThanOrEqual(8)
    }
  })

  test('End, Home and the jumps to scene 4 and 5 land on finished scenes, and scrolling back gives the same frame', async ({
    page,
  }) => {
    test.slow()
    await open(page, 390, 664)
    const unfinished = () =>
      page.evaluate(
        () =>
          [
            ...document.querySelectorAll(
              '[data-part], [data-steps] li, .col, .col *',
            ),
          ].filter((e) => getComputedStyle(e).visibility === 'hidden').length,
      )
    await page.keyboard.press('End')
    await settle(page)
    expect(
      await page.evaluate(
        () =>
          scrollY + innerHeight >= document.documentElement.scrollHeight - 2,
      ),
    ).toBe(true)
    expect(await unfinished()).toBe(0)
    await expect(page.locator('.menu__row').last()).toBeInViewport()
    await page.keyboard.press('Home')
    await settle(page)
    expect(await page.evaluate(() => scrollY)).toBe(0)
    for (const id of ['s4', 's5']) {
      await page.evaluate((i) => (location.hash = i), id)
      await settle(page)
      const top = await page
        .locator(`#${id}`)
        .evaluate((e) => e.getBoundingClientRect().top)
      expect(Math.abs(top), id).toBeLessThanOrEqual(2)
    }
    for (const [name, p] of [
      ['toss', 0.33],
      ['toss', 0.7],
      ['draws', 0.5],
    ] as const) {
      await inHold(page, name, 0)
      await inHold(page, name, p)
      await page.waitForTimeout(150)
      const forward = await page.screenshot()
      await inHold(page, name, 1)
      await inHold(page, name, p)
      await page.waitForTimeout(150)
      expect(forward.equals(await page.screenshot()), `${name} ${p}`).toBe(true)
    }
  })

  test('a motion preference changed before, during and after a held scene leaves a true frame', async ({
    page,
  }) => {
    await open(page, 390, 664)
    await inHold(page, 'toss', 0.5)
    await expect(page.locator('[data-hold="toss"]')).toHaveClass(/is-held/)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('.is-held')).toHaveCount(0)
    expect(
      await page.evaluate(
        () =>
          [...document.querySelectorAll('.stage *')].filter(
            (e) => getComputedStyle(e).visibility === 'hidden',
          ).length,
      ),
    ).toBe(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(page.locator('.is-held')).toHaveCount(2)
    await inHold(page, 'toss', 1)
    for (const col of await page.locator('.col strong').all())
      await expect(col).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('.is-held')).toHaveCount(0)
    for (const col of await page.locator('.col strong').all())
      await expect(col).toBeVisible()
  })
})

test.describe('colour and access', () => {
  test('the caveat is in view with every figure, all the way down the page', async ({
    page,
  }) => {
    test.slow()
    for (const [w, h] of [
      [390, 664],
      [1280, 720],
    ] as const) {
      await open(page, w, h)
      const total = await page.evaluate(
        () => document.documentElement.scrollHeight,
      )
      for (let y = 0; y < total; y += Math.round(h / 3)) {
        await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y)
        const r = await page.locator('.caveat').evaluate((e) => {
          const b = e.getBoundingClientRect()
          return {
            top: b.top,
            bottom: b.bottom,
            text: e.textContent!.trim(),
            shown: getComputedStyle(e).visibility,
          }
        })
        expect(r.text).toBe(CAVEAT)
        expect(r.shown).toBe('visible')
        expect(r.top, `at ${y}`).toBeGreaterThanOrEqual(0)
        expect(r.bottom, `at ${y}`).toBeLessThanOrEqual(h + 1)
      }
    }
    await page
      .locator('details')
      .evaluate((d: HTMLDetailsElement) => (d.open = true))
    for (const caption of await page.locator('caption').allInnerTexts())
      expect(caption).toContain(CAVEAT)
  })

  test('axe finds nothing in the middle of any scene', async ({ page }) => {
    test.slow()
    await open(page, 390, 664)
    await page
      .locator('details')
      .evaluate((d: HTMLDetailsElement) => (d.open = true))
    for (const id of ['s1', 's2', 's3', 's4', 's5', 's6', 's7']) {
      await middleOf(page, `#${id}`)
      await page.waitForTimeout(400)
      const r = await new AxeBuilder({ page }).analyze()
      expect(
        r.violations.map((v) => `${id} ${v.id}`),
        id,
      ).toEqual([])
    }
    await inHold(page, 'toss', 0.6)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.getByRole('switch').uncheck()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  })

  for (const [width, height] of [
    [390, 664],
    [1280, 720],
  ] as const)
    test(`text is 4.5:1 and drawn lines are 3:1 against the pixels really around them at ${width}x${height}`, async ({
      page,
    }) => {
      test.setTimeout(180_000)
      await open(page, width, height)
      const low: string[] = []
      let read = { text: 0, lines: 0 }
      const positions: [string, () => Promise<void>][] = [
        ['first screen', () => page.evaluate(() => scrollTo(0, 0))],
        ...[0.1, 0.3, 0.5, 0.7, 0.95].map(
          (p): [string, () => Promise<void>] => [
            `scene 2 at ${p}`,
            () => inHold(page, 'draws', p),
          ],
        ),
        ['scene 3', () => middleOf(page, '#s3 .versions')],
        ...[0.1, 0.3, 0.45, 0.6, 0.8, 1].map(
          (p): [string, () => Promise<void>] => [
            `scene 4 at ${p}`,
            () => inHold(page, 'toss', p),
          ],
        ),
        ['scene 5', () => middleOf(page, '.board')],
        [
          'scene 5 without the close',
          async () => {
            await page.getByRole('switch').uncheck()
            await middleOf(page, '[data-open]')
          },
        ],
        ['scene 6', () => middleOf(page, '.fields')],
        ['scene 7', () => middleOf(page, '#s7 .bounds')],
      ]
      for (const [where, go] of positions) {
        await go()
        await page.waitForTimeout(where === 'first screen' ? 3200 : 1600)
        await readPixels(page, 'drawn')
        const glyphs = await page.addStyleTag({
          content:
            '* { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important }',
        })
        await readPixels(page, 'ground')
        await glyphs.evaluate((el) => (el as Element).remove())
        const found = await lowContrast(page)
        low.push(...found.low.map((l) => `${where}: ${l}`))
        read = { text: read.text + found.text, lines: read.lines + found.lines }
      }
      expect(read.text).toBeGreaterThan(100)
      expect(low).toEqual([])
    })

  test('focus never lands under the caveat or off the screen, tabbing through the whole page', async ({
    page,
  }) => {
    test.slow()
    await open(page, 390, 664)
    await page
      .locator('details')
      .evaluate((d: HTMLDetailsElement) => (d.open = true))
    const seen = new Set<string>()
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press('Tab')
      const hit = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement
        if (e === document.body) return null
        const q = e.getBoundingClientRect()
        const caveat = document
          .querySelector('.caveat')!
          .getBoundingClientRect()
        const box = e.closest('label') ?? e
        const b = box.getBoundingClientRect()
        return {
          id: `${e.tagName}${e.className}${e.textContent!.trim().slice(0, 12)}${q.top | 0}`,
          covered: b.bottom > caveat.top + 1 && b.top < caveat.bottom,
          off: b.top < 0 || b.bottom > innerHeight,
        }
      })
      if (!hit || seen.has(hit.id)) continue
      seen.add(hit.id)
      expect(hit.covered, hit.id).toBe(false)
      expect(hit.off, hit.id).toBe(false)
    }
    expect(seen.size).toBeGreaterThanOrEqual(10)
  })

  test('works in a browser with no 3D and makes no data request', async ({
    playwright,
    baseURL,
  }) => {
    const browser = await playwright.chromium.launch({
      args: ['--disable-3d-apis'],
    })
    const page = await browser.newPage({ baseURL })
    const errors: string[] = []
    const requests: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => requests.push(r.url()))
    await page.goto(URL)
    await settle(page)
    await inHold(page, 'toss', 1)
    await expect(page.locator('.col').first()).toBeVisible()
    await browser.close()
    expect(errors).toEqual([])
    expect(requests.filter((u) => /\.json(\?|$)/.test(u))).toEqual([])
  })
})

const readerAt = (page: Page) =>
  page.evaluate(() => {
    const mid = innerHeight / 2
    const s = [...document.querySelectorAll('main section')].findLast(
      (e) => e.getBoundingClientRect().top <= mid,
    )!
    const r = s.getBoundingClientRect()
    return { id: s.id, at: (mid - r.top) / r.height }
  })

const placeReader = (page: Page, id: string, at: number) =>
  page.evaluate(
    ([sid, f]) => {
      const r = document.querySelector(`#${sid}`)!.getBoundingClientRect()
      scrollTo({
        top: scrollY + r.top + (f as number) * r.height - innerHeight / 2,
        behavior: 'instant',
      })
    },
    [id, at] as const,
  )

const WHERE = [
  ['s1', 0.5],
  ['s2', 0.5],
  ['s3', 0.5],
  ['s4', 0.5],
  ['s5', 0.5],
  ['s7', 0.4],
] as const

test.describe('the reader keeps their place', () => {
  for (const [width, height] of [
    [390, 664],
    [1280, 800],
  ] as const)
    test(`a motion preference changed once, and twice, before, inside and after the held scenes at ${width}x${height}`, async ({
      page,
    }) => {
      test.slow()
      await open(page, width, height)
      for (const [id, at] of WHERE) {
        await placeReader(page, id, at)
        await settle(page)
        const before = await readerAt(page)
        for (const mode of ['reduce', 'no-preference'] as const) {
          await page.emulateMedia({ reducedMotion: mode })
          await page.waitForTimeout(400)
          await settle(page)
          const now = await readerAt(page)
          expect(now.id, `${id} ${mode}`).toBe(before.id)
          expect(Math.abs(now.at - before.at), `${id} ${mode}`).toBeLessThan(
            0.03,
          )
        }
      }
    })

  test('a width changed and changed back inside Limits and the other scenes puts the reader back', async ({
    page,
  }) => {
    test.slow()
    await open(page, 1280, 800)
    for (const [id, at] of WHERE) {
      await placeReader(page, id, at)
      await settle(page)
      const before = await readerAt(page)
      for (const w of [1000, 1280]) {
        await page.setViewportSize({ width: w, height: 800 })
        await page.waitForTimeout(400)
        await settle(page)
      }
      const now = await readerAt(page)
      expect(now.id, id).toBe(before.id)
      expect(Math.abs(now.at - before.at), id).toBeLessThan(0.03)
    }
  })

  test('a screen that gets shorter lets a scene go when its content no longer fits, and takes it back when it fits again', async ({
    page,
  }) => {
    test.slow()
    await open(page, 1280, 800)
    expect(await heldNames(page)).toEqual(['draws', 'toss'])
    await page.setViewportSize({ width: 1280, height: 480 })
    await page.waitForTimeout(500)
    expect(await sweepHolds(page, false)).toEqual([])
    expect(await heldNames(page)).toEqual([])
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.waitForTimeout(500)
    expect(await heldNames(page)).toEqual(['draws', 'toss'])
    expect(await sweepHolds(page, true)).toEqual([])
  })

  test('a phone whose address bar comes and goes (up to 120 px) keeps both holds and does not move the reader', async ({
    page,
  }) => {
    test.slow()
    await open(page, 390, 844)
    for (const [id, at] of WHERE) {
      await placeReader(page, id, at)
      await settle(page)
      const before = await readerAt(page)
      const y = await page.evaluate(() => scrollY)
      for (const h of [744, 844, 904, 844]) {
        await page.setViewportSize({ width: 390, height: h })
        await page.waitForTimeout(300)
        expect(await heldNames(page), `${id} at ${h}`).toEqual([
          'draws',
          'toss',
        ])
      }
      const now = await readerAt(page)
      expect(now.id, id).toBe(before.id)
      expect(
        Math.abs((await page.evaluate(() => scrollY)) - y),
        id,
      ).toBeLessThan(2)
      expect(Math.abs(now.at - before.at), id).toBeLessThan(0.01)
    }
  })
})

const misfits = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    const box = (e: Element) => {
      const g = document.createRange()
      g.selectNodeContents(e)
      return g.getBoundingClientRect()
    }
    const apart = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) <= 0.5 ||
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) <= 0.5
    for (const cell of document.querySelectorAll('.cell')) {
      if (!(cell as HTMLElement).offsetParent) continue
      const input = cell.querySelector('input')!
      const name = `${input.dataset.tf} ${input.dataset.how}`
      const c = cell.getBoundingClientRect()
      const t = box(cell.querySelector('b')!)
      const bar = cell.querySelector('.cell__bar')!.getBoundingClientRect()
      if (t.left < c.left - 0.5 || t.right > c.right + 0.5)
        out.push(`outside ${name}`)
      if (!apart(t, bar)) out.push(`covered ${name}`)
    }
    for (const col of document.querySelectorAll('.col')) {
      const c = col.getBoundingClientRect()
      for (const e of col.querySelectorAll(
        '.col__n b, .col__n strong, .col__n span, .col__n small',
      )) {
        if (e.querySelector('span, b')) continue
        const t = box(e)
        if (t.width && (t.left < c.left - 0.5 || t.right > c.right + 0.5))
          out.push(
            `zone ${col.querySelector('b')!.textContent} ${e.textContent}`,
          )
      }
    }
    return out
  })

test.describe('figures in the cells', () => {
  for (const percent of [100, 125, 150])
    test(`at ${percent}% text, and with letters 0.4 px and 0.7 px wider, no figure is covered by a bar or outside its cell from 320 to 1280 wide`, async ({
      page,
    }) => {
      test.slow()
      if (percent !== 100) await setTextSize(page, percent)
      await open(page, 1280, 900)
      await page.getByRole('switch').focus()
      await page.keyboard.press('Space')
      const bad: string[] = []
      for (const width of [320, 360, 390, 768, 1280])
        for (const spacing of [0, 0.4, 0.7]) {
          await page.setViewportSize({ width, height: 900 })
          const style = await page.addStyleTag({
            content: `.cell b, .col__n * { letter-spacing: ${spacing}px !important }`,
          })
          await page.waitForTimeout(150)
          bad.push(
            ...(await misfits(page)).map((m) => `${width} +${spacing}px: ${m}`),
          )
          await style.evaluate((e) => (e as Element).remove())
        }
      expect(bad).toEqual([])
    })
})
