import { chromium } from '@playwright/test'
import sharp from 'sharp'

const [address] = process.argv.slice(2)
if (!address) {
  console.error('usage: node scripts/prop-firm-stills.mjs <page>')
  process.exit(1)
}

const browser = await chromium.launch({ channel: 'chrome' })

async function lastStep(width, height, scale) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
  })
  await page.goto(address)
  await page.evaluate(() => document.fonts.ready)
  await page.locator('[data-hold].is-held').waitFor()
  await page.evaluate(() => {
    const hold = document.querySelector('[data-hold]')
    const stage = document.querySelector('[data-stage]')
    const top = hold.getBoundingClientRect().top + scrollY
    scrollTo({
      top: top + hold.offsetHeight - stage.offsetHeight,
      behavior: 'instant',
    })
  })
  await page.waitForTimeout(800)
  const shot = await page.screenshot()
  await page.close()
  return shot
}

async function save(image, path) {
  const info = await image.webp({ quality: 82 }).toFile(path)
  console.log(path, info.width, info.height, info.size)
}

const desktop = await sharp(await lastStep(1280, 680, 1.25))
  .extend({ bottom: 50, background: '#200a2b' })
  .toBuffer()
await save(sharp(desktop), 'prototype/assets/prop-firm-research.webp')
await save(
  sharp(desktop).resize(32, 18),
  'prototype/assets/prop-firm-research-tiny.webp',
)
await save(
  sharp(await lastStep(800, 600, 1)).resize(700, 525),
  'prototype/assets/prop-firm-research-phone.webp',
)
await save(
  sharp(await lastStep(1280, 800, 1)),
  'public/work/prop-firm-research/results.webp',
)
await browser.close()
