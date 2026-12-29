import { join } from 'node:path'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const [address, out] = process.argv.slice(2)
if (!address || !out) {
  console.error('usage: node scripts/switch-audit-stills.mjs <page> <folder>')
  process.exit(1)
}

const browser = await chromium.launch({ channel: 'chrome' })
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 2,
})
const page = await context.newPage()
await page.goto(address)
await page.evaluate(() => document.fonts.ready)
for (const [name, w, h] of [
  ['', 1160, 540],
  ['-phone', 350, 430],
]) {
  const url = await page.evaluate(
    async ([w, h]) => {
      const { draw } = await import(
        new URL('js/switch-audit-scan.js', location.href).href
      )
      const canvas = document.createElement('canvas')
      canvas.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px`
      document.body.append(canvas)
      draw(canvas, 1)
      return canvas.toDataURL()
    },
    [w, h],
  )
  const info = await sharp(Buffer.from(url.split(',')[1], 'base64'))
    .webp({ nearLossless: true, quality: 60 })
    .toFile(join(out, `switch-audit-scan${name}.webp`))
  console.log(info.width, info.height, info.size)
}
await browser.close()
