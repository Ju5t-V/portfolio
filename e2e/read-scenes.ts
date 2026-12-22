import type { Page } from '@playwright/test'

const LINES =
  '.readout, .steps li, .totals .label, .totals .t, .fine, .beats li'

export type Reading = {
  held: string[]
  neverWhole: string[]
  cutWhileHeld: string[]
  stripHeights: number[]
}

export async function readScenes(page: Page): Promise<Reading> {
  await page.evaluate(() => document.fonts.ready)
  return page.evaluate((lines) => {
    const { ScrollTrigger } = window as unknown as {
      ScrollTrigger: { update(): void }
    }
    const strip = document.querySelector<HTMLElement>('[data-strip]')!
    const heights = new Set<number>()
    const out: Reading = {
      held: [],
      neverWhole: [],
      cutWhileHeld: [],
      stripHeights: [],
    }
    const go = (top: number) => {
      scrollTo({ top, behavior: 'instant' })
      ScrollTrigger.update()
      heights.add(strip.offsetHeight)
    }
    const shown = (el: Element) => getComputedStyle(el).visibility === 'visible'
    const whole = (el: Element) => {
      const r = el.getBoundingClientRect()
      const top = strip.getBoundingClientRect().bottom
      return (
        shown(el) &&
        r.top >= top - 1 &&
        r.bottom <= innerHeight + 1 &&
        r.left >= 0 &&
        r.right <= innerWidth &&
        el.scrollWidth <= el.clientWidth + 1 &&
        [r.top + 2, r.bottom - 2].every((y) =>
          [r.left + 2, r.right - 2].every((x) =>
            el.contains(document.elementFromPoint(x, y)),
          ),
        )
      )
    }
    const text = (el: Element) => el.textContent!.trim().slice(0, 30)
    for (const hold of document.querySelectorAll<HTMLElement>('[data-hold]')) {
      const name = hold.dataset.hold!
      const items = [...hold.querySelectorAll(lines)].filter(
        (el) => el.getClientRects().length > 0,
      )
      const unread = new Set(items)
      const read = () => {
        const hidden = items.filter((el) => !whole(el))
        for (const el of items) if (!hidden.includes(el)) unread.delete(el)
        return hidden
      }
      if (hold.classList.contains('is-held')) {
        out.held.push(name)
        const top =
          hold.getBoundingClientRect().top + scrollY - strip.offsetHeight
        const run =
          hold.offsetHeight -
          hold.querySelector<HTMLElement>('.stage')!.offsetHeight
        for (let i = 0; i <= 20; i++) {
          go(top + (run * i) / 20)
          for (const el of read().filter(shown))
            out.cutWhileHeld.push(`${name} ${i * 5}%: ${text(el)}`)
        }
      }
      for (const el of items) {
        go(el.getBoundingClientRect().top + scrollY - strip.offsetHeight - 4)
        read()
      }
      out.neverWhole.push(...[...unread].map((el) => `${name}: ${text(el)}`))
    }
    out.stripHeights = [...heights]
    return out
  }, LINES)
}

export async function setTextSize(page: Page, percent: number) {
  const client = await page.context().newCDPSession(page)
  await client.send('Page.setFontSizes', {
    fontSizes: { standard: (16 * percent) / 100 },
  })
}
