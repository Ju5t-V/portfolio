export const rebuiltPages = {
  'index.html': '/',
  'coding-survival.html': '/work/coding-survival',
  'pkr-uhf2w-radio.html': '/work/pkr-uhf2w-radio',
  'blender-product-video.html': '/work/blender-product-video',
  'mouse-shell.html': '/work/mouse-shell',
  'csv-import-engine.html': '/work/csv-import-engine',
  'xauusd-breakout-systems.html': '/work/xauusd-breakout-systems',
  'onebar-gold-ea.html': '/work/onebar-gold-ea',
  'ag03mk2-deck-toggle.html': '/work/ag03mk2-deck-toggle',
  'qqq-opening-range-breakout.html': '/work/qqq-opening-range-breakout',
  'fibonacci-bos-indicator.html': '/work/fibonacci-bos-indicator',
  'crypto-momentum.html': '/work/crypto-momentum',
  'switch-audit-tool.html': '/work/switch-audit-tool',
  'prop-firm-research.html': '/work/prop-firm-research',
  'cannon-critters.html': '/work/cannon-critters',
  'how-i-work.html': '/how-i-work',
} as const

export type RebuiltFile = keyof typeof rebuiltPages

export const rebuiltFiles = Object.keys(rebuiltPages) as RebuiltFile[]

const paths = new Set<string>(Object.values(rebuiltPages))

export function isRebuilt(href: string): boolean {
  return paths.has(href.split('#')[0])
}

export function generatedUrl(file: RebuiltFile): string {
  return `/rebuild/${file === 'index.html' ? 'home.html' : file}`
}
