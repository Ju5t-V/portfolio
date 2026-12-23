import type { Page } from '@playwright/test'

type Shots = { shots: Record<string, ImageData> }

export async function readPixels(page: Page, name: string) {
  const png = (await page.screenshot()).toString('base64')
  await page.evaluate(
    async ([data, key]) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
      const bitmap = await createImageBitmap(new Blob([bytes]))
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(bitmap, 0, 0)
      bitmap.close()
      const w = window as unknown as Shots
      w.shots ??= {}
      w.shots[key] = ctx.getImageData(0, 0, canvas.width, canvas.height)
      canvas.width = canvas.height = 0
    },
    [png, name] as const,
  )
}

export const worstChange = (page: Page, before: string, after: string) =>
  page.evaluate(
    ([a, b]) => {
      const { shots } = window as unknown as Shots
      const { data: from, width, height } = shots[a]
      const to = shots[b].data
      const lin = Array.from({ length: 256 }, (_, v) => {
        const u = v / 255
        return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4
      })
      const lum = (d: Uint8ClampedArray, i: number) =>
        0.2126 * lin[d[i]] + 0.7152 * lin[d[i + 1]] + 0.0722 * lin[d[i + 2]]
      const row = width + 1
      const sum = new Uint32Array(row * (height + 1))
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4
          const [p, q] = [lum(from, i), lum(to, i)]
          const flips = Math.abs(p - q) >= 0.1 && Math.min(p, q) < 0.8
          sum[(y + 1) * row + x + 1] =
            sum[y * row + x + 1] +
            sum[(y + 1) * row + x] -
            sum[y * row + x] +
            Number(flips)
        }
      const [w, h] = [Math.min(341, width), Math.min(256, height)]
      let worst = 0
      for (let y = 0; y + h <= height; y += 4)
        for (let x = 0; x + w <= width; x += 4)
          worst = Math.max(
            worst,
            sum[(y + h) * row + x + w] -
              sum[y * row + x + w] -
              sum[(y + h) * row + x] +
              sum[y * row + x],
          )
      return worst / (341 * 256)
    },
    [before, after] as const,
  )

export const sameEverywhere = (
  page: Page,
  shot: string,
  selector: string,
  rows: number,
  cols: number,
) =>
  page.evaluate(
    ([key, sel, r, c]) => {
      const { data, width } = (window as unknown as Shots).shots[key]
      const box = document.querySelector(sel)!.getBoundingClientRect()
      const cell = [box.width / c, box.height / r]
      let bare = 0
      for (let j = 0; j < r; j++)
        for (let i = 0; i < c; i++) {
          let drawn = 0
          let all = 0
          for (let y = 1; y < cell[1] - 1; y += 2)
            for (let x = 1; x < cell[0] - 1; x += 2) {
              const px = Math.round(box.left + i * cell[0] + x)
              const py = Math.round(box.top + j * cell[1] + y)
              const o = (py * width + px) * 4
              all++
              if (
                Math.abs(data[o] - 255) +
                  Math.abs(data[o + 1] - 220) +
                  Math.abs(data[o + 2] - 133) >
                24
              )
                drawn++
            }
          if (drawn / all < 0.01) bare++
        }
      return bare / (r * c)
    },
    [shot, selector, rows, cols] as const,
  )

export const lowContrast = (page: Page) =>
  page.evaluate(() => {
    const { drawn, ground } = (window as unknown as Shots).shots
    type Rgb = [number, number, number]
    const { width, height } = drawn
    const at = (d: ImageData, x: number, y: number): Rgb | null => {
      const [px, py] = [Math.round(x), Math.round(y)]
      if (px < 0 || py < 0 || px >= width || py >= height) return null
      const i = (py * width + px) * 4
      return [d.data[i], d.data[i + 1], d.data[i + 2]]
    }
    const canvas = document
      .createElement('canvas')
      .getContext('2d', { willReadFrequently: true })!
    const rgba = (css: string) => {
      canvas.clearRect(0, 0, 1, 1)
      canvas.fillStyle = css
      canvas.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data
      return { rgb: [r, g, b] as Rgb, a: a / 255 }
    }
    const lum = (c: Rgb) => {
      const [r, g, b] = c.map((v) => {
        const u = v / 255
        return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: Rgb, b: Rgb) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
      return (hi + 0.05) / (lo + 0.05)
    }
    const opacity = (el: Element) => {
      let o = 1
      for (let n: Element | null = el; n; n = n.parentElement)
        o *= Number(getComputedStyle(n).opacity)
      return o
    }
    const low: string[] = []
    let [text, lines] = [0, 0]
    const hidden = (el: Element) =>
      getComputedStyle(el).visibility !== 'visible' ||
      el.closest('[hidden], .sr-only, .gauge') !== null

    const clipped = (el: Element) => {
      for (let n: Element | null = el; n; n = n.parentElement)
        if (
          n.getBoundingClientRect().width <= 1 &&
          getComputedStyle(n).overflow === 'hidden'
        )
          return true
      return false
    }

    for (const el of document.querySelectorAll('body *')) {
      if (el instanceof SVGElement || el.matches('script, style')) continue
      const nodes = [...el.childNodes].filter(
        (n) => n.nodeType === 3 && n.textContent!.trim(),
      )
      if (!nodes.length || hidden(el) || clipped(el)) continue
      const s = getComputedStyle(el)
      const size = parseFloat(s.fontSize)
      const need =
        size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5
      const ink = rgba(s.color)
      const alpha = ink.a * opacity(el)
      const seen: number[] = []
      const inset = s.transform === 'none' && s.rotate === 'none' ? 0.2 : 0.42
      for (const node of nodes) {
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const r of range.getClientRects())
          for (
            let y = r.top + r.height * inset;
            y < r.bottom - r.height * inset;
            y += 2
          )
            for (let x = r.left + 1; x < r.right - 1; x += 3) {
              const under = at(ground, x, y)
              if (!under || !document.elementFromPoint(x, y)) continue
              const top = document.elementFromPoint(x, y)!
              if (
                !el.contains(top) &&
                !top.contains(el) &&
                !el.closest('[data-chart], .two')
              )
                continue
              const shown = ink.rgb.map((v, i) =>
                Math.round(v * alpha + under[i] * (1 - alpha)),
              ) as Rgb
              seen.push(ratio(shown, under))
            }
      }
      if (!seen.length) continue
      text++
      seen.sort((a, b) => a - b)
      const worst = seen[Math.floor(seen.length * 0.02)]
      if (worst < need)
        low.push(
          `text ${worst.toFixed(2)} ${el.textContent!.trim().slice(0, 24)}`,
        )
    }

    const marks = document.querySelectorAll<SVGGeometryElement>(
      '.ob-open, .ob-wick, .ob-pdh, .ob-order, .ob-tp, .ob-sl, .ob-floor, .ob-price, .ob-point, .wall, .tw, .tsl, .trade, .ob-c, .ob-z, .ob-week, .ob-cut, .ob-deposit',
    )
    const floor = document.querySelector<SVGPathElement>('[data-floor]')
    const dots = [...document.querySelectorAll('.ob-point')]
      .filter((d) => !hidden(d))
      .map((d) => d.getBoundingClientRect())
    const bars = [...document.querySelectorAll('.ob-c--up')].map((c) =>
      c.getBoundingClientRect(),
    )
    const merged = (el: Element, x: number, y: number) => {
      if (el.matches('.ob-point, .ob-floor')) return false
      if (dots.some((d) => Math.hypot(d.x - x, d.y - y) < 22)) return true
      if (
        el.matches('.ob-week, .ob-deposit') &&
        bars.some(
          (b) =>
            x > b.left - 7 &&
            x < b.right + 7 &&
            y > b.top - 7 &&
            y < b.bottom + 7,
        )
      )
        return true
      if (!floor || hidden(floor) || !el.closest('[data-chart]')) return false
      const inside = new DOMPoint(x, y).matrixTransform(
        floor.getScreenCTM()!.inverse(),
      )
      return floor.isPointInFill(inside)
    }
    for (const el of marks) {
      if (hidden(el)) continue
      const s = getComputedStyle(el)
      const stroked = s.stroke !== 'none'
      const own = rgba(stroked ? s.stroke : s.fill).rgb
      const half = stroked ? parseFloat(s.strokeWidth) / 2 : 0
      const m = el.getScreenCTM()!
      const len = el.getTotalLength()
      const spot = (l: number) =>
        el.getPointAtLength(Math.min(len, Math.max(0, l))).matrixTransform(m)
      const n = Math.max(12, Math.min(300, Math.ceil(len / 4)))
      let [good, all] = [0, 0]
      for (let i = 0; i < n; i++) {
        const l = ((i + 0.5) / n) * len
        const p = spot(l)
        const [a, b] = [spot(l - len / n / 4), spot(l + len / n / 4)]
        const run = Math.hypot(b.x - a.x, b.y - a.y)
        const [nx, ny] =
          run > 0.01 ? [-(b.y - a.y) / run, (b.x - a.x) / run] : [0, 1]
        const reach = half + 3
        const sides = [1, -1].map((k) =>
          at(drawn, p.x + nx * reach * k, p.y + ny * reach * k),
        )
        if (sides.some((c) => !c) || merged(el, p.x, p.y)) continue
        const mid = at(drawn, p.x, p.y)
        const alpha = opacity(el)
        const shown = (sides as Rgb[]).map(
          (c) => own.map((v, k) => v * alpha + c[k] * (1 - alpha)) as Rgb,
        )
        const best = Math.max(...shown.map((c, k) => ratio(c, sides[k] as Rgb)))
        const painted = mid && shown.some((c) => ratio(c, mid) < 1.15)
        if (stroked && !painted) continue
        all++
        if (best >= 3) good++
      }
      if (all < 4) continue
      lines++
      if (good / all < (el.matches('.ob-c') ? 0.7 : stroked ? 0.85 : 0.5))
        low.push(
          `line ${((good / all) * 100).toFixed(0)}% clear ${el.getAttribute('class')}`,
        )
    }
    return { low, text, lines }
  })
