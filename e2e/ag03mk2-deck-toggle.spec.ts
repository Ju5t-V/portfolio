import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import pinned from '../scripts/fixtures/ag03mk2-9641ad5.json'
import { lowContrast, readPixels } from './read-pixels'
import { setTextSize } from './read-scenes'

test.describe.configure({ mode: 'parallel' })

const URL = '/work/ag03mk2-deck-toggle'
const SHA = pinned.commit
const mdx = readFileSync('src/content/work/ag03mk2-deck-toggle.mdx', 'utf8')
const steps = [...mdx.matchAll(/^\s+'([^']+)',\s*$/gm)].map((m) => m[1])
const smalls = [
  '',
  '',
  '',
  'From your PC to the mixer, channel 1: Mute and Reverb.',
  'Status? Mute is off.',
  'On.',
  'Received. It is on.',
  'CH1 Mute ON confirmed.',
]
const scenes = ['press', 'any', 'trip', 'twice', 'frames', 'get', 'stops']
const phones = [
  [360, 640],
  [375, 667],
  [390, 664],
  [393, 659],
  [412, 730],
  [390, 844],
  [430, 932],
  [1280, 720],
] as const

const pin = (file: string, line: number) =>
  pinned.lines.find((l) => l.file === file && l.line === line)!.text
const hex = (text: string) => text.match(/(?:[0-9a-f]{2} ){14}[0-9a-f]{2}/)![0]
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

async function load(page: Page) {
  await page.goto(URL)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(150)
}

const inTrip = (page: Page, p: number) =>
  page.evaluate((at) => {
    const hold = document.querySelector<HTMLElement>('[data-hold]')!
    const run =
      hold.offsetHeight -
      hold.querySelector<HTMLElement>('[data-stage]')!.offsetHeight
    scrollTo({
      top: hold.getBoundingClientRect().top + scrollY + run * at,
      behavior: 'instant',
    })
  }, p)

const middleOf = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect()
    scrollTo({
      top: r.top + scrollY + r.height / 2 - innerHeight / 2,
      behavior: 'instant',
    })
  }, selector)

const frame = (page: Page) =>
  page.evaluate(() => new Promise(requestAnimationFrame))

const heroState = async (page: Page) => ({
  on: await page.locator('[data-hero]').isChecked(),
  says: await page
    .locator('.well--big .cap__state b:visible')
    .allTextContents(),
})

test.describe('the rebuilt page', () => {
  test('has its title, canonical and JSON-LD', async ({ page }) => {
    await page.goto(URL)
    await expect(page.locator('h1')).toHaveText('AG03MK2 Deck Toggle')
    await expect(page).toHaveTitle(/^AG03MK2 Deck Toggle — /)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/work\/ag03mk2-deck-toggle$/,
    )
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()
    expect(blocks.map((b) => JSON.parse(b)['@type'])).toContain('CreativeWork')
  })

  test('leads on to the radio page and back to the work list', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(
      page.getByRole('link', { name: '← All work' }),
    ).toHaveAttribute('href', '/#work')
    await expect(
      page.getByRole('link', { name: /^Selected work/ }),
    ).toHaveAttribute('href', '/#work')
    await expect(page.locator('.menu__row--next')).toHaveAttribute(
      'href',
      '/work/pkr-uhf2w-radio',
    )
    await page.getByRole('link', { name: '← All work' }).click()
    await expect(page).toHaveURL(/\/#work$/)
  })

  test('every repo link is the repo or a file pinned to the commit, and the MDX link is kept', async ({
    page,
  }) => {
    await page.goto(URL)
    const hrefs = await page
      .locator('main a[href^="https://github.com"]')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href')!))
    for (const href of hrefs)
      expect(href).toMatch(
        new RegExp(
          `^https://github.com/Ju5t-V/ag03mk2-deck-toggle(/blob/${SHA}/src/[\\w.]+(#L\\d+-L\\d+)?)?$`,
        ),
      )
    const kept = [...mdx.matchAll(/\]\((https:\/\/github\.com[^)]+)\)/g)].map(
      (m) => m[1],
    )
    expect(kept).toHaveLength(1)
    expect(hrefs).toContain(kept[0])
    expect(hrefs).toContain('https://github.com/Ju5t-V/ag03mk2-deck-toggle')
  })

  test('names the toggle path and lists its eight steps', async ({ page }) => {
    await page.goto(URL)
    await expect(
      page.getByRole('img', { name: /AG03MK2 toggle path/i }),
    ).toBeVisible()
    const list = page.getByRole('list', { name: 'AG03MK2 toggle path' })
    expect(steps).toHaveLength(8)
    await expect(list.locator('li')).toHaveText(
      steps.map((s) => new RegExp(`^${escape(s)}`)),
    )
    for (const word of ['AG03Toggle.exe', 'mutex', 'SysEx', 'acknowledg'])
      await expect(list).toContainText(word)
  })

  test('has the seven scenes in order, each with its heading', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('main > section[data-scene]')).toHaveCount(7)
    expect(
      await page
        .locator('main > section[data-scene]')
        .evaluateAll((all) => all.map((s) => (s as HTMLElement).dataset.scene)),
    ).toEqual(scenes)
    await expect(page.locator('main h2:not(.sr-only)')).toHaveText([
      'Any key will do',
      'The trip',
      'Press it twice',
      'Two frames',
      'What you download',
      'Where it stops',
    ])
  })

  test('says it is a demo, names Yamaha as not a partner and shows no logo', async ({
    page,
  }) => {
    await page.goto(URL)
    await expect(page.locator('.demo').first()).toHaveText(
      'A demo key. It controls nothing.',
    )
    const line = pin('README.md', 31).split('. Use')[0] + '.'
    const unaffiliated = page.getByText(line, { exact: true })
    await expect(unaffiliated).toHaveCount(1)
    await expect(unaffiliated).toBeVisible()
    expect(await page.locator('main img').count()).toBe(1)
    await expect(page.locator('main img')).toHaveAttribute('alt', '')
  })

  test('reads fully without JavaScript', async ({ browser }) => {
    const page = await (
      await browser.newContext({ javaScriptEnabled: false })
    ).newPage()
    await page.goto(URL)
    for (const text of [
      'AG03MK2 Deck Toggle',
      'Any key will do',
      'Press it twice',
      'Hardware-tested',
      'Learned once',
      'INPUT MIX',
      'DRY CH 1-2G',
      'Unofficial, not affiliated with Yamaha.',
    ])
      await expect(page.getByText(text).first()).toBeVisible()
    await expect(page.locator('.is-held')).toHaveCount(0)
    await expect(page.locator('.lane .is-todo')).toHaveCount(0)
    await expect(page.locator('[data-out]').first()).toHaveText(
      'CH1 Mute ON confirmed.',
    )
    await expect(page.locator('[data-picks]')).toBeHidden()
    await expect(page.locator('.deck').first()).toBeDisabled()
    await page.locator('[data-hero]').check()
    await expect(page.locator('[data-hero]')).toBeChecked()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBe(0)
  })

  test('the page stays whole and the key works when GSAP is blocked', async ({
    page,
  }) => {
    await page.route('**/gsap*.js', (r) => r.abort())
    await page.route('**/ScrollTrigger*.js', (r) => r.abort())
    await page.goto(URL)
    await expect(page.locator('.is-held')).toHaveCount(0)
    await expect(page.locator('.lane .is-todo')).toHaveCount(0)
    await page.locator('[data-hero]').press('Space')
    await expect(page.locator('[data-hero]')).toBeChecked()
  })

  test('runs without errors through the whole page and every control', async ({
    page,
  }) => {
    const problems: string[] = []
    page.on('pageerror', (e) => problems.push(e.message))
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
    await load(page)
    await page.keyboard.press('End')
    await page.keyboard.press('Home')
    for (const s of scenes) await middleOf(page, `[data-scene="${s}"]`)
    await page.locator('.deck').first().click()
    await page.locator('[data-twice]').dblclick()
    await page.locator('[data-mode-key]').click()
    await page.waitForTimeout(500)
    expect(problems).toEqual([])
  })
})

test.describe('the lines taken from the pinned commit', () => {
  test('the two byte rows are the saved lines, with the one byte that differs marked', async ({
    page,
  }) => {
    await page.goto(URL)
    const mute = hex(pin('src/ag_mute.py', 11)).split(' ')
    const reverb = hex(pin('src/ag_reverb_capture.json', 5)).split(' ')
    const own = mute.findIndex((b, i) => b !== reverb[i])
    expect(mute.filter((b, i) => b !== reverb[i])).toHaveLength(1)
    const rows = page.locator('.bytes')
    await expect(rows).toHaveCount(2)
    for (const [i, row] of [mute, reverb].entries()) {
      await expect(rows.nth(i).locator('li')).toHaveText(row)
      await expect(rows.nth(i).locator('.is-own')).toHaveCount(1)
      await expect(rows.nth(i).locator('li').nth(own)).toHaveClass(/is-own/)
    }
    await expect(page.locator('.frame .tag').first()).toHaveText(
      'Hardware-tested',
    )
    await expect(page.locator('.frame .tag').nth(1)).toHaveText('Learned once')
  })

  test('the app prints the saved line when it is done', async ({ page }) => {
    await page.goto(URL)
    const code = pin('src/ag_reverb.py', 304)
    expect(code).toContain('confirmed.')
    const printed = code
      .match(/print\(f"([^"]+)"\)/)![1]
      .replace('{control}', 'Mute')
      .replace('{state.upper()}', 'on'.toUpperCase())
    expect(printed).toBe('CH1 Mute ON confirmed.')
    await inTrip(page, 1)
    await frame(page)
    for (const out of await page.locator('[data-out]').all())
      await expect(out).toHaveText(printed)
  })

  test('the control window carries the labels of the app', async ({ page }) => {
    await page.goto(URL)
    const quoted = (file: string, line: number) =>
      pin(file, line)
        .match(/"([^"]+)"/g)!
        .map((q) => q.slice(1, -1))
    const [title] = quoted('src/ag03_app.py', 14)
    const [heading] = quoted('src/ag03_app.py', 50)
    const [, mute] = quoted('src/ag03_app.py', 16)
    const [, reverb] = quoted('src/ag03_app.py', 17)
    const [on, off] = quoted('src/ag03_app.py', 68)
    expect(pin('src/ag03_app.py', 90)).toContain('f"Toggle {label.lower()}"')
    const win = page.locator('.win__box')
    await expect(win.locator('.win__bar')).toHaveText(title)
    await expect(win.locator('.win__in > p')).toHaveText(
      heading.replace(/\s+/g, ' '),
    )
    const rows = win.locator('.win__in > div')
    await expect(rows.nth(0).locator('b')).toHaveText(mute)
    await expect(rows.nth(1).locator('b')).toHaveText(reverb)
    await expect(rows.nth(0).locator('strong')).toHaveText(on)
    await expect(rows.nth(1).locator('strong')).toHaveText(off)
    await expect(rows.nth(0).locator('i')).toHaveText(
      `Toggle ${mute.toLowerCase()}`,
    )
    await expect(rows.nth(1).locator('i')).toHaveText(
      `Toggle ${reverb.toLowerCase()}`,
    )
  })

  test('the limit names the two mixer modes as the README does', async ({
    page,
  }) => {
    await page.goto(URL)
    const readme = pin('README.md', 17).replace(/\*\*/g, '')
    for (const mode of ['INPUT MIX', 'DRY CH 1-2G']) {
      expect(readme).toContain(mode)
      await expect(page.locator('.mode h3', { hasText: mode })).toHaveCount(1)
    }
    await expect(page.locator('.stops .lead')).toHaveText(
      readme.replace(/^> /, '').replace('In DRY', 'In DRY'),
    )
  })
})

test.describe('the keys', () => {
  test('the Mute key turns on and off by Space, Enter, click and tap, and reads out its state', async ({
    page,
  }) => {
    await load(page)
    const key = page.getByRole('switch', { name: /Mute/ }).first()
    await expect(key).toHaveAccessibleDescription(
      'A demo key. It controls nothing.',
    )
    expect(await heroState(page)).toEqual({ on: false, says: ['Off'] })
    await key.focus()
    await page.keyboard.press('Space')
    expect(await heroState(page)).toEqual({ on: true, says: ['On'] })
    await page.keyboard.press('Enter')
    expect(await heroState(page)).toEqual({ on: false, says: ['Off'] })
    await page.keyboard.down('Enter')
    await page.keyboard.down('Enter')
    await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    expect(await heroState(page), 'a held Enter presses once').toEqual({
      on: true,
      says: ['On'],
    })
    await page.locator('[data-hero]').click()
    expect(await heroState(page)).toEqual({ on: false, says: ['Off'] })
  })

  test('a tap on the Mute key turns it on and off', async ({ browser }) => {
    const page = await (
      await browser.newContext({
        hasTouch: true,
        viewport: { width: 390, height: 664 },
      })
    ).newPage()
    await load(page)
    await page.locator('[data-hero]').tap()
    expect(await heroState(page)).toEqual({ on: true, says: ['On'] })
    await page.locator('[data-hero]').tap()
    expect(await heroState(page)).toEqual({ on: false, says: ['Off'] })
    await middleOf(page, '.modes')
    const mode = page.locator('[data-mode-key]')
    await mode.tap()
    await expect(mode).not.toBeChecked()
    await mode.tap()
    await expect(mode).toBeChecked()
  })

  test('a fast double press ends where two presses should, a triple where three should', async ({
    page,
  }) => {
    await load(page)
    const key = page.locator('[data-hero]')
    await key.dblclick({ delay: 10 })
    expect(await heroState(page)).toEqual({ on: false, says: ['Off'] })
    await key.click({ clickCount: 3, delay: 10 })
    expect(await heroState(page)).toEqual({ on: true, says: ['On'] })
    await key.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    expect(await heroState(page)).toEqual({ on: true, says: ['On'] })
    await page.keyboard.press('Space')
    await page.keyboard.press('Space')
    expect(await heroState(page)).toEqual({ on: true, says: ['On'] })
  })

  test('each of the four decks answers click, Enter and tap with the command it runs', async ({
    browser,
  }) => {
    const page = await (
      await browser.newContext({
        hasTouch: true,
        viewport: { width: 390, height: 844 },
      })
    ).newPage()
    await load(page)
    const decks = page.locator('.deck')
    const says = page.locator('[data-join-says]')
    const names = ['Stream Deck', 'Ulanzi', 'Macro pad', 'Hotkey']
    await expect(decks).toHaveText(names)
    for (const [i, name] of names.entries()) {
      for (const how of ['click', 'Enter', 'tap'] as const) {
        const deck = decks.nth(i)
        await deck.scrollIntoViewIfNeeded()
        if (how === 'click') await deck.click()
        if (how === 'tap') await deck.tap()
        if (how === 'Enter') {
          await deck.focus()
          await page.keyboard.press('Enter')
        }
        await expect(says, `${name} by ${how}`).toHaveText(
          `${name} runs AG03Toggle.exe mute toggle`,
        )
      }
    }
    await decks.nth(1).dblclick({ delay: 10 })
    await expect(says).toHaveText('Ulanzi runs AG03Toggle.exe mute toggle')
    await expect(page.locator('[data-dot]')).toBeHidden()
  })

  test('with Mute on the line stops at the key in INPUT MIX and goes round it in DRY CH 1-2G, with Mute off it passes in INPUT MIX only', async ({
    page,
  }) => {
    await load(page)
    await middleOf(page, '.modes')
    await page.waitForTimeout(2300)
    const watch = (ms: number) =>
      page.evaluate(
        (span) =>
          new Promise<
            { mix: [number, number, string]; dry: [number, number, string] }[]
          >((done) => {
            const [mix, dry] = [
              ...document.querySelectorAll<SVGCircleElement>(
                '[data-mode-bead]',
              ),
            ]
            const read = (b: SVGCircleElement): [number, number, string] => [
              Number(b.getAttribute('cx')),
              Number(b.getAttribute('cy')),
              b.style.visibility,
            ]
            const seen: {
              mix: [number, number, string]
              dry: [number, number, string]
            }[] = []
            const start = performance.now()
            const tick = () => {
              seen.push({ mix: read(mix), dry: read(dry) })
              if (performance.now() - start < span) requestAnimationFrame(tick)
              else done(seen)
            }
            tick()
          }),
        ms,
      )
    const key = page.locator('[data-mode-key]')
    const shown = (selector: string) =>
      page
        .locator(selector)
        .evaluate((el) => getComputedStyle(el).display !== 'none')
    const texts = async () => ({
      on: await shown('.when-on'),
      off: await shown('.when-off'),
      cut: await shown('.cable--cut'),
      rest: await shown('.cable--rest'),
    })
    const KEY = [216, 384]
    const dryClear = (run: Awaited<ReturnType<typeof watch>>) => {
      const inside = run.filter(
        ({ dry }) => dry[2] === 'visible' && dry[0] > KEY[0] && dry[0] < KEY[1],
      )
      expect(inside.length).toBeGreaterThan(3)
      for (const { dry } of inside) expect(dry[1]).toBeLessThan(26 - 13 + 1)
      expect(Math.max(...run.map(({ dry }) => dry[0]))).toBeGreaterThan(560)
    }

    await expect(key).toBeChecked()
    expect(await texts()).toEqual({
      on: true,
      off: false,
      cut: true,
      rest: false,
    })
    await key.press('Space')
    await key.press('Enter')
    await expect(key).toBeChecked()
    await key.click()
    await expect(key).not.toBeChecked()
    await key.click()
    await expect(key).toBeChecked()
    await key.click()
    await expect(key).not.toBeChecked()
    const off = await watch(2300)
    expect(await texts()).toEqual({
      on: false,
      off: true,
      cut: false,
      rest: true,
    })
    expect(Math.max(...off.map(({ mix }) => mix[0]))).toBeGreaterThan(420)
    expect(off.at(-1)!.mix[2], 'the line has gone on to the PC').toBe('hidden')
    dryClear(off)

    const watching = watch(2300)
    await key.click()
    const on = await watching
    expect(await texts()).toEqual({
      on: true,
      off: false,
      cut: true,
      rest: false,
    })
    expect(
      Math.max(
        ...on
          .filter(({ mix }) => mix[2] === 'visible')
          .map(({ mix }) => mix[0]),
      ),
      'it never gets past the key',
    ).toBeLessThanOrEqual(216)
    expect(on.at(-1)!.mix[2], 'it stays at the key').toBe('visible')
    dryClear(on)
    await expect(page.locator('.mode--dry .mode__says')).toHaveText(
      'On or off, Mute is bypassed.',
    )
  })
})

test.describe('press it twice (scene 4)', () => {
  async function ready(page: Page) {
    await load(page)
    await middleOf(page, '.queue')
    await expect(page.locator('[data-twice-says]')).toHaveText(
      /second press waited/,
      { timeout: 10_000 },
    )
    await page.waitForTimeout(300)
  }
  const wait = (page: Page) => page.locator('.lane--b .wait')

  test('one press shows the second lane waiting, then says no second press came', async ({
    page,
  }) => {
    await ready(page)
    await page.locator('[data-twice]').click()
    await expect(wait(page)).toBeVisible()
    await expect(wait(page)).toHaveText('Waiting for a second press')
    await expect(page.locator('.lane--b li:visible')).toHaveCount(1)
    await expect(page.locator('.lane:not(.lane--b) li.is-lit')).toBeVisible()
    await expect(wait(page)).toHaveText('No second press came', {
      timeout: 5000,
    })
    await expect(page.locator('[data-twice-says]')).toHaveText(
      'The first press read off and sent on. Mute is on.',
    )
  })

  test('a fast double press ends with both lanes whole and the second reading the first', async ({
    page,
  }) => {
    await ready(page)
    const bad = page.evaluate(
      () =>
        new Promise<string[]>((done) => {
          const [one, two] = [...document.querySelectorAll('[data-lane]')].map(
            (ol) => [...ol.querySelectorAll('li')],
          )
          const shown = (li: Element) => !li.classList.contains('is-todo')
          const out = new Set<string>()
          const start = performance.now()
          const tick = () => {
            for (const lane of [one, two])
              lane.forEach((li, i) => {
                if (shown(li) && i > 0 && !shown(lane[i - 1]))
                  out.add(`step ${i} before step ${i - 1}`)
              })
            if (shown(two[1]) && !shown(one[2]))
              out.add('the second read before the first was done')
            if (performance.now() - start < 5200) requestAnimationFrame(tick)
            else done([...out])
          }
          tick()
        }),
    )
    await page.locator('[data-twice]').dblclick({ delay: 10 })
    await expect(page.locator('[data-twice-says]')).toHaveText(
      'The second press waited, then read on and sent off. Mute is off.',
      { timeout: 6000 },
    )
    expect(await bad).toEqual([])
    await expect(page.locator('.lane li.is-todo')).toHaveCount(0)
    await expect(wait(page)).toHaveText('Waits its turn')
    await expect(page.locator('.lane--b li').last()).toHaveText('Mute is off')
    await page.locator('[data-twice]').click({ clickCount: 3, delay: 10 })
    await expect(page.locator('[data-twice-says]')).toHaveText(
      'The second press waited, then read on and sent off. Mute is off.',
      { timeout: 6000 },
    )
  })

  test('Space and Enter on the key press it, and a tap does too', async ({
    browser,
  }) => {
    const page = await (
      await browser.newContext({
        hasTouch: true,
        viewport: { width: 390, height: 844 },
      })
    ).newPage()
    await ready(page)
    const key = page.locator('[data-twice]')
    for (const how of ['Space', 'Enter', 'tap'] as const) {
      await page.waitForTimeout(2500)
      if (how === 'tap') await key.tap()
      else {
        await key.focus()
        await page.keyboard.press(how)
      }
      await expect(wait(page), how).toHaveText('Waiting for a second press')
    }
  })

  test('switching to reduced motion after one press leaves both lanes whole and the second press working', async ({
    page,
  }) => {
    await ready(page)
    await page.locator('[data-twice]').click()
    await expect(wait(page)).toHaveText('Waiting for a second press')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('.lane li.is-todo')).toHaveCount(0)
    await expect(wait(page)).toHaveText('Waits its turn')
    await page.locator('[data-twice]').click()
    await expect(page.locator('[data-twice-says]')).toHaveText(
      'A second press waits its turn, then reads on and sends off.',
    )
    await expect(page.locator('.lane li.is-todo')).toHaveCount(0)
    await expect(wait(page)).toHaveText('Waits its turn')
  })

  test('switching to reduced motion in the middle of one press stops the run with both lanes whole', async ({
    page,
  }) => {
    await ready(page)
    await page.locator('[data-twice]').click()
    await page.waitForTimeout(800)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(4500)
    await expect(page.locator('.lane li.is-todo')).toHaveCount(0)
    await expect(wait(page)).toHaveText('Waits its turn')
    await expect(page.locator('.lane--b li')).toHaveCount(4)
    await expect(page.locator('.lane--b li:visible')).toHaveCount(4)
  })

  test('with reduced motion both lanes stay whole and the key says what a second press does', async ({
    browser,
  }) => {
    const page = await (
      await browser.newContext({ reducedMotion: 'reduce' })
    ).newPage()
    await load(page)
    await page.locator('[data-twice]').click()
    await expect(page.locator('[data-twice-says]')).toHaveText(
      'A second press waits its turn, then reads on and sends off.',
    )
    await expect(page.locator('.lane li.is-todo')).toHaveCount(0)
    await expect(wait(page)).toHaveText('Waits its turn')
  })
})

test.describe('the trip (scene 3)', () => {
  test('success shows only after the answer is back, forward and backward', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await load(page)
    const read = () =>
      page.evaluate(() => {
        const on = [...document.querySelectorAll('[data-steps] li')].findIndex(
          (li) => li.classList.contains('is-on'),
        )
        const out = document.querySelector('[data-out]')!.textContent!
        const tags = [...document.querySelectorAll('[data-map="land"] .v-tag')]
          .filter((t) => getComputedStyle(t).visibility === 'visible')
          .map((t) => t.getAttribute('data-tag'))
        const key = document.querySelector('[data-map="land"] [data-key]')!
        return { on, out, tags, dark: key.classList.contains('is-dark') }
      })
    const seen: string[] = []
    const order = Array.from({ length: 51 }, (_, i) => i / 50)
    for (const p of [...order, ...order.toReversed()]) {
      await inTrip(page, p)
      await frame(page)
      const r = await read()
      if (r.out.includes('confirmed') && (r.tags.length || r.dark || r.on < 7))
        seen.push(`success at ${p}: ${JSON.stringify(r)}`)
      if (r.tags.includes('Received. It is on') && r.out)
        seen.push(`success next to the answer at ${p}`)
      if (!r.dark && !r.out.includes('confirmed'))
        seen.push(`first key red without the printed success at ${p}`)
    }
    expect(seen).toEqual([])
    await inTrip(page, 0)
    await frame(page)
    expect((await read()).out).toBe('')
    await inTrip(page, 1)
    await frame(page)
    expect((await read()).out).toBe('CH1 Mute ON confirmed.')
  })

  test('the app screen is only ever empty or the pinned success line', async ({
    page,
  }) => {
    const line = pin('src/ag_reverb.py', 304).includes('confirmed.')
      ? 'CH1 Mute ON confirmed.'
      : ''
    expect(line).not.toBe('')
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 800 })
      await load(page)
      const seen = new Set<string>()
      for (let i = 0; i <= 100; i++) {
        await inTrip(page, i / 100)
        await frame(page)
        for (const t of await page.locator('[data-out]').allTextContents())
          seen.add(t)
      }
      expect([...seen].sort(), `${width} wide`).toEqual(['', line])
    }
  })

  test('the readout names the step that is lit and the list agrees at every point', async ({
    page,
  }) => {
    await load(page)
    for (let i = 0; i <= 40; i++) {
      await inTrip(page, i / 40)
      await frame(page)
      const r = await page.evaluate(() => {
        const lis = [...document.querySelectorAll('[data-steps] li')]
        const on = lis.filter((l) => l.classList.contains('is-on'))
        return {
          on: on.length,
          done: lis.filter((l) => l.classList.contains('is-done')).length,
          at: lis.indexOf(on[0]),
          now: document.querySelector('.now')!.textContent,
        }
      })
      expect(r.on).toBe(1)
      expect(r.done).toBe(r.at)
      expect(r.now).toBe(
        smalls[r.at] ? `${steps[r.at]}: ${smalls[r.at]}` : steps[r.at],
      )
    }
  })

  test('scrolling back gives the same picture as going forward', async ({
    page,
  }) => {
    await load(page)
    const shoot = async (at: number, name: string) => {
      await inTrip(page, at)
      await page.waitForTimeout(400)
      await readPixels(page, name)
    }
    const changed = (name: string) =>
      page.evaluate((key) => {
        const { shots } = window as unknown as {
          shots: Record<string, ImageData>
        }
        const forward = shots.forward.data
        const edgeSmoothing = 40
        return shots[key].data.filter(
          (v, k) => Math.abs(v - forward[k]) > edgeSmoothing,
        ).length
      }, name)
    await inTrip(page, 0.02)
    await shoot(0.55, 'forward')
    await shoot(0.56, 'a little further')
    expect(await changed('a little further')).toBeGreaterThan(0)
    await inTrip(page, 1)
    await shoot(0.55, 'back')
    expect(await changed('back')).toBe(0)
  })

  test('every label of the drawing fits inside its box, also with rounded letter widths', async ({
    page,
  }) => {
    for (const [width, spacing] of [
      [1280, '0px'],
      [1280, '0.7px'],
      [390, '0px'],
      [390, '0.7px'],
    ] as const) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(URL)
      await page.addStyleTag({
        content: `[data-map] .v-mono { letter-spacing: ${spacing} }`,
      })
      const { wrong, checked } = await page.evaluate(() => {
        const out: string[] = []
        let n = 0
        const svg = [
          ...document.querySelectorAll<SVGSVGElement>('[data-map]'),
        ].find((e) => e.getClientRects().length)!
        for (const g of svg.querySelectorAll('.v-tag')) {
          n++
          const text = g.querySelector('text')!
          const rect = g.querySelector('rect')!
          if (text.getComputedTextLength() + 16 > rect.width.baseVal.value)
            out.push(text.textContent!)
        }
        const box = svg
          .querySelector<SVGGraphicsElement>('[data-exe] rect')!
          .getBBox()
        const printed = svg.querySelector('[data-out]')!
        const kept = printed.textContent
        printed.textContent = 'CH1 Mute ON confirmed.'
        for (const t of svg.querySelectorAll<SVGTextElement>(
          '[data-exe] text',
        )) {
          n++
          const end = t.getEndPositionOfChar(t.getNumberOfChars() - 1).x
          if (end + 8 > box.x + box.width) out.push(`${t.textContent}`)
        }
        printed.textContent = kept
        return { wrong: out, checked: n }
      })
      expect(checked, `${width} wide, ${spacing}`).toBe(7)
      expect(wrong, `${width} wide, ${spacing}`).toEqual([])
    }
  })

  test('every phrase of the drawing is also in the steps list, which grows with the text', async ({
    browser,
  }) => {
    const page = await (
      await browser.newContext({ javaScriptEnabled: false })
    ).newPage()
    await page.goto(URL)
    const r = await page.evaluate(() => {
      const list = document
        .querySelector('[data-steps]')!
        .textContent!.replace(/\s+/g, ' ')
        .toLowerCase()
      const said = new Set<string>()
      for (const e of document.querySelectorAll('[data-steps] small')) {
        const text = e.textContent!.replace(/\s+/g, ' ').trim().toLowerCase()
        said.add(text.replace(/[.?]$/, ''))
        for (const part of text.split(/(?<=[.?])\s+/))
          said.add(part.replace(/[.?]$/, ''))
      }
      const whole = (text: string, p: string) =>
        new RegExp(
          `(^|[^a-z0-9])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`,
        ).test(text)
      const phrases = new Set<string>()
      const tags = new Set<string>()
      for (const t of document.querySelectorAll('[data-map] text'))
        for (const p of t.textContent!.split(/[,?]/)) {
          const phrase = p.trim().replace(/\.$/, '').toLowerCase()
          phrases.add(phrase)
          if (t.closest('.v-tag')) tags.add(phrase)
        }
      phrases.delete('')
      tags.delete('')
      return {
        missing: [
          ...[...phrases].filter((p) => !whole(list, p)),
          ...[...tags].filter((p) => !said.has(p)).map((p) => `tag ${p}`),
        ],
        n: phrases.size,
      }
    })
    expect(r.n).toBeGreaterThan(10)
    expect(r.missing).toEqual([])
  })
})

test.describe('sizes and text', () => {
  const problems = (page: Page) =>
    page.evaluate(async () => {
      const hold = document.querySelector<HTMLElement>('[data-hold]')!
      const stage = document.querySelector<HTMLElement>('[data-stage]')!
      if (!hold.classList.contains('is-held')) return ['not held']
      const top = hold.getBoundingClientRect().top + scrollY
      const run = hold.offsetHeight - stage.offsetHeight
      const out = new Set<string>()
      const svg = [
        ...document.querySelectorAll<SVGSVGElement>('[data-map]'),
      ].find((e) => e.getClientRects().length)!
      for (let i = 0; i <= 25; i++) {
        scrollTo({ top: top + (run * i) / 25, behavior: 'instant' })
        await new Promise(requestAnimationFrame)
        const s = stage.getBoundingClientRect()
        if (s.bottom > innerHeight + 1 || Math.abs(s.top) > 1)
          out.add('stage moved')
        const list = document.querySelector('.steps')!.getBoundingClientRect()
        const words = document.querySelector('.now')!.getBoundingClientRect()
        if (list.bottom > innerHeight) out.add('steps cut')
        for (const t of svg.querySelectorAll('text, .v-tag rect')) {
          if (
            getComputedStyle(t).visibility === 'hidden' ||
            !(t as SVGGraphicsElement).getBBox().width
          )
            continue
          const q = t.getBoundingClientRect()
          if (
            q.left < 0 ||
            q.right > innerWidth ||
            q.bottom > list.top ||
            q.top < words.bottom - 1
          )
            out.add(`label ${t.textContent}`)
        }
      }
      return [...out]
    })

  const smallest = (page: Page) =>
    page.evaluate(() => {
      const svg = [
        ...document.querySelectorAll<SVGSVGElement>('[data-map]'),
      ].find((e) => e.getClientRects().length)!
      return Math.min(
        ...[...svg.querySelectorAll('text')].map(
          (t) =>
            parseFloat(getComputedStyle(t).fontSize) * svg.getScreenCTM()!.a,
        ),
      )
    })

  for (const [width, height] of phones) {
    test(`${width}x${height}: the trip is held, every label stays in view and none is under 13 px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height })
      await load(page)
      expect(await problems(page)).toEqual([])
      expect(await smallest(page)).toBeGreaterThanOrEqual(13)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBe(0)
    })
  }

  test('the drawing labels are at least 13 px at every width from 360 up', async ({
    page,
  }) => {
    await load(page)
    for (const width of [
      360, 375, 390, 430, 540, 768, 1024, 1100, 1101, 1280, 1600, 1920,
    ]) {
      await page.setViewportSize({ width, height: 800 })
      await frame(page)
      expect(await smallest(page), `${width} wide`).toBeGreaterThanOrEqual(13)
    }
  })

  test('there is no sideways scroll from 320 to 1920 wide, at normal, 125% and 150% text', async ({
    browser,
  }) => {
    for (const text of [100, 125, 150]) {
      const page = await (await browser.newContext()).newPage()
      await setTextSize(page, text)
      await load(page)
      for (const width of [
        320, 360, 375, 390, 412, 540, 640, 768, 900, 1024, 1100, 1101, 1280,
        1600, 1920,
      ]) {
        await page.setViewportSize({ width, height: 800 })
        await frame(page)
        const wide = await page.evaluate(() => {
          const spill: string[] = []
          for (const el of document.querySelectorAll(
            'main :is(h1,h2,h3,p,li,a,button,dd,dt,legend,code)',
          )) {
            if (el.closest('.sr-only,[aria-hidden="true"]')) continue
            const r = el.getBoundingClientRect()
            if (r.width && (r.right > innerWidth + 1 || r.left < -1))
              spill.push(
                `${el.className || el.tagName} ${el.textContent!.slice(0, 20)}`,
              )
          }
          return {
            over: document.documentElement.scrollWidth - innerWidth,
            spill,
          }
        })
        expect(wide, `${text}% at ${width}`).toEqual({ over: 0, spill: [] })
      }
      await page.context().close()
    }
  })

  for (const text of [125, 150]) {
    test(`at ${text}% text the steps list grows, the trip still fits or is let go whole`, async ({
      browser,
    }) => {
      const page = await (
        await browser.newContext({ viewport: { width: 1280, height: 720 } })
      ).newPage()
      await load(page)
      const before = await page.evaluate(() =>
        parseFloat(
          getComputedStyle(document.querySelector('.steps li')!).fontSize,
        ),
      )
      await page.close()
      const big = await (
        await browser.newContext({ viewport: { width: 390, height: 844 } })
      ).newPage()
      await setTextSize(big, text)
      await load(big)
      const after = await big.evaluate(() =>
        parseFloat(
          getComputedStyle(document.querySelector('.steps li')!).fontSize,
        ),
      )
      expect(after / before).toBeCloseTo(text / 100, 1)
      const held = await big.locator('.is-held').count()
      if (held) expect(await problems(big)).toEqual([])
      else {
        const cut = await big.evaluate(
          () =>
            [...document.querySelectorAll('.steps li, .now, .lane li')].filter(
              (e) => e.scrollWidth > e.clientWidth + 1,
            ).length,
        )
        expect(cut).toBe(0)
        await expect(big.locator('.steps li').first()).toBeVisible()
      }
    })
  }

  for (const [width, height] of [
    [360, 640],
    [390, 664],
    [430, 932],
    [1280, 720],
  ] as const) {
    test(`${width}x${height}, rounded letter widths: the trip and the words around it still fit`, async ({
      page,
    }) => {
      test.skip(
        process.platform === 'linux',
        'Linux rounds letter widths by itself',
      )
      await page.addInitScript(() => {
        const sheet = new CSSStyleSheet()
        sheet.replaceSync(
          'main :is(h1, h2, h3, p, li, span, b, i, a, button, dd, dt, legend) { letter-spacing: 0.4px !important }',
        )
        document.adoptedStyleSheets = [sheet]
      })
      await page.setViewportSize({ width, height })
      await load(page)
      expect(await problems(page)).toEqual([])
      const cut = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            'main :is(li, p, a, button, dd, dt, legend, h1, h2, h3)',
          ),
        ]
          .filter((e) => !e.closest('.sr-only,[aria-hidden="true"]'))
          .filter(
            (e) =>
              e.scrollWidth > e.clientWidth + 1 &&
              getComputedStyle(e).display !== 'inline',
          )
          .map((e) => e.textContent!.trim().slice(0, 24)),
      )
      expect(cut).toEqual([])
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBe(0)
    })
  }

  test('the seven progress dots stay whole at 150% text and 320 and 390 wide', async ({
    browser,
  }) => {
    for (const text of [100, 150])
      for (const width of [320, 390]) {
        const page = await (await browser.newContext()).newPage()
        await setTextSize(page, text)
        await page.setViewportSize({ width, height: 800 })
        await load(page)
        const widths = await page
          .locator('.line__bar')
          .evaluateAll((all) => all.map((b) => b.getBoundingClientRect().width))
        expect(widths, `${text}% at ${width}`).toEqual(Array(7).fill(98))
        await page.context().close()
      }
  })

  test('the title and the Mute key are on the first screen of a phone and a laptop', async ({
    page,
  }) => {
    for (const [width, height] of [
      [390, 664],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width, height })
      await load(page)
      for (const target of ['h1', '[data-hero] + .cap']) {
        const box = (await page.locator(target).boundingBox())!
        expect(box.y + box.height, `${target} at ${width}`).toBeLessThanOrEqual(
          height,
        )
      }
    }
  })
})

test.describe('around the page', () => {
  test.use({ viewport: { width: 390, height: 664 } })

  for (const scene of scenes) {
    test(`reloading in the middle of ${scene} keeps the reader in ${scene}`, async ({
      page,
    }) => {
      await load(page)
      const target = scene === 'trip' ? 0.5 : 0
      if (scene === 'trip') await inTrip(page, target)
      else await middleOf(page, `[data-scene="${scene}"]`)
      await page.waitForTimeout(300)
      const before = await page.evaluate(() => scrollY)
      await page.reload()
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(500)
      const now = await page.evaluate((name) => {
        const r = document
          .querySelector(`[data-scene="${name}"]`)!
          .getBoundingClientRect()
        const mid = innerHeight / 2
        return { inside: r.top <= mid && r.bottom >= mid, y: scrollY }
      }, scene)
      expect(now.inside).toBe(true)
      expect(Math.abs(now.y - before)).toBeLessThanOrEqual(8)
    })
  }

  test('End, Home, the heading anchors and going back all land where they say', async ({
    page,
  }) => {
    await load(page)
    await page.keyboard.press('End')
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            innerHeight + scrollY >= document.documentElement.scrollHeight - 2,
        ),
      )
      .toBe(true)
    await expect(page.locator('.menu__row--next')).toBeInViewport()
    await page.keyboard.press('Home')
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
    for (const id of [
      'hero-title',
      'any-title',
      'trip-title',
      'twice-title',
      'frames-title',
      'get-title',
      'stops-title',
    ]) {
      await page.goto(`${URL}#${id}`)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(300)
      const heading = page.locator(`#${id}`)
      await expect(heading, id).toBeInViewport()
      const covered = await heading.evaluate((h) => {
        const r = h.getBoundingClientRect()
        const top = document.elementFromPoint(r.left + 4, r.top + r.height / 2)
        return !(top && (h.contains(top) || top.contains(h)))
      })
      expect(covered, `${id} is under something`).toBe(false)
    }
    await load(page)
    const total = await page.evaluate(
      () => document.documentElement.scrollHeight,
    )
    for (let y = total; y > -700; y -= 700) {
      await page.evaluate(
        (to) => scrollTo({ top: Math.max(to, 0), behavior: 'instant' }),
        y,
      )
      await frame(page)
    }
    await expect(page.locator('h1')).toBeInViewport()
  })

  test('switching the motion preference in the middle of the trip lets it go whole and takes it back', async ({
    page,
  }) => {
    await load(page)
    await inTrip(page, 0.6)
    await page.waitForTimeout(200)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(400)
    const calm = await page.evaluate(() => ({
      held: document.querySelectorAll('.is-held').length,
      lit: document.querySelectorAll('.steps li.is-on, .steps li.is-done')
        .length,
      styles: document.querySelectorAll('[data-map] [style]').length,
      out: [...document.querySelectorAll('[data-out]')].map(
        (o) => o.textContent,
      ),
      todo: document.querySelectorAll('.lane li.is-todo').length,
      over: document.documentElement.scrollWidth - innerWidth,
    }))
    expect(calm).toEqual({
      held: 0,
      lit: 0,
      styles: 0,
      out: ['CH1 Mute ON confirmed.', 'CH1 Mute ON confirmed.'],
      todo: 0,
      over: 0,
    })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(400)
    await expect(page.locator('[data-hold]')).toHaveClass(/is-held/)
    await inTrip(page, 0.3)
    await frame(page)
    await expect(page.locator('.steps li.is-on')).toHaveCount(1)
  })

  test('the cable and the keys keep working after the preference changes', async ({
    page,
  }) => {
    await load(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('[data-hero]').click()
    await expect(page.locator('[data-hero]')).toBeChecked()
    await expect(page.locator('[data-bead]').first()).toBeHidden()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.locator('[data-hero]').click()
    await expect(page.locator('[data-hero]')).not.toBeChecked()
  })

  for (const [width, height] of [
    [390, 664],
    [1280, 800],
  ] as const) {
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      test(`axe finds nothing in any scene at ${width}x${height}, motion ${reducedMotion}`, async ({
        page,
      }) => {
        test.slow()
        await page.setViewportSize({ width, height })
        await page.emulateMedia({ reducedMotion })
        await load(page)
        const check = async (where: string) => {
          await page.waitForTimeout(where === 'frames' ? 1800 : 150)
          const { violations } = await new AxeBuilder({ page }).analyze()
          expect(
            violations.map((v) => `${where}: ${v.id} ${v.nodes[0].target}`),
          ).toEqual([])
        }
        for (const s of scenes.filter((s) => s !== 'trip')) {
          await middleOf(page, `[data-scene="${s}"]`)
          await check(s)
        }
        for (const p of [0.1, 0.45, 0.7, 0.95]) {
          await inTrip(page, p)
          await check(`trip ${p}`)
        }
        await middleOf(page, '.exit')
        await check('exit')
      })
    }
  }

  for (const [width, height] of [
    [390, 664],
    [1280, 800],
  ] as const) {
    test(`text stands out from what is behind it all the way down at ${width}x${height}`, async ({
      page,
    }) => {
      test.slow()
      await page.setViewportSize({ width, height })
      await load(page)
      const total = await page.evaluate(
        () => document.documentElement.scrollHeight - innerHeight,
      )
      for (let y = 0; y <= total; y += height / 2) {
        await page.evaluate(
          (to) => scrollTo({ top: to, behavior: 'instant' }),
          y,
        )
        await page.waitForTimeout(80)
      }
      await page.waitForTimeout(2000)
      const low: string[] = []
      let text = 0
      for (let i = 0; i <= 24; i++) {
        await page.evaluate(
          (y) => scrollTo({ top: y, behavior: 'instant' }),
          (total * i) / 24,
        )
        await page.waitForTimeout(150)
        await readPixels(page, 'drawn')
        const glyphs = await page.addStyleTag({
          content:
            '* { -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important }',
        })
        await readPixels(page, 'ground')
        await glyphs.evaluate((el) => (el as Element).remove())
        const found = await lowContrast(page)
        low.push(...found.low.map((l) => `at ${i}/24: ${l}`))
        text += found.text
      }
      expect(text).toBeGreaterThan(200)
      expect(low).toEqual([])
    })
  }

  for (const [width, height] of [
    [390, 664],
    [1280, 800],
  ] as const) {
    test(`tabbing through the page never puts a focused control under the held trip at ${width}x${height}`, async ({
      page,
    }) => {
      test.slow()
      await page.setViewportSize({ width, height })
      await load(page)
      const count = await page
        .locator('main a, main button:not([disabled]), main input')
        .count()
      expect(count).toBeGreaterThan(12)
      const hidden: string[] = []
      for (let i = 0; i < count + 4; i++) {
        await page.keyboard.press('Tab')
        await page.waitForTimeout(40)
        const under = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement
          if (!el || el === document.body) return null
          const box = (el.closest('label') ?? el).getBoundingClientRect()
          const y = Math.min(
            Math.max(box.top + box.height / 2, 1),
            innerHeight - 1,
          )
          const top = document.elementFromPoint(box.left + box.width / 2, y)
          const ok =
            top &&
            ((el.closest('label') ?? el).contains(top) || top.contains(el))
          const seen = box.top < innerHeight && box.bottom > 0
          return ok && seen
            ? null
            : (el.className || el.tagName) +
                ' ' +
                el.textContent!.trim().slice(0, 20)
        })
        if (under) hidden.push(under)
      }
      expect(hidden).toEqual([])
    })
  }
})
