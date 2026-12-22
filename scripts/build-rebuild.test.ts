import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { projects } from '../src/content/projects'
import { rebuiltFiles, rebuiltPages } from '../src/lib/rebuild'
import { SITE_DESCRIPTION, SITE_TITLE, absoluteUrl } from '../src/lib/site'
import backtest from '../src/content/xauusd-backtest.json'
import { localRefs, renderPage } from './build-rebuild'
import { curveGeometry, withReport } from './xauusd-curve'

const prototype = join(process.cwd(), 'prototype')
const hasAsset = (path: string) => existsSync(join(prototype, path))
const render = (file: (typeof rebuiltFiles)[number]) =>
  renderPage(
    file,
    readFileSync(join(prototype, file), 'utf8'),
    '/rebuild/hash',
    hasAsset,
  )
const page = (body: string) =>
  renderPage('index.html', `<title>x</title>${body}`, '/b', () => false)

describe('the rebuilt pages', () => {
  it.each(rebuiltFiles)(
    '%s has no inline script or prototype wording',
    (file) => {
      const html = render(file)
      const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>/g)]
      expect(inline.every(([, attrs]) => attrs.includes('ld+json'))).toBe(true)
      expect(html).not.toMatch(/\son[a-z]+="/)
      expect(html).not.toMatch(/prototype|P12|not the live site/i)
    },
  )

  it.each(rebuiltFiles)('%s takes its head from the site content', (file) => {
    const html = render(file)
    const url = absoluteUrl(rebuiltPages[file])
    const project = projects.find(({ slug }) => url.endsWith(`/work/${slug}`))
    expect(html).toContain(`<link rel="canonical" href="${url}" />`)
    expect(html).toContain(
      project ? `<title>${project.title} — ` : `<title>${SITE_TITLE}</title>`,
    )
    expect(html).toContain(
      `name="description" content="${project?.tagline ?? SITE_DESCRIPTION}"`,
    )
  })

  it('keeps gallery copy in step with the project content', () => {
    const html = readFileSync(join(prototype, 'index.html'), 'utf8')
    for (const { slug, title, tagline } of projects) {
      if (slug === 'ag03mk2-deck-toggle') continue
      expect(html).toContain(`<span class="card__title">${title}</span>`)
      expect(html).toContain(`<span class="card__tag">${tagline}</span>`)
    }
  })
})

describe('renderPage', () => {
  it('maps page links and assets to absolute URLs', () => {
    const html = renderPage(
      'index.html',
      '<title>x</title><a href="index.html#work"></a><a href="coding-survival.html"></a><img src="assets/a.webp" data-src="assets/a.webp"><source data-srcset="assets/a.webp">',
      '/b',
      (path) => path === 'assets/a.webp',
    )
    expect(html).toContain('href="/#work"')
    expect(html).toContain('href="/work/coding-survival"')
    expect(html).toContain('src="/b/assets/a.webp"')
    expect(html).toContain('data-src="/b/assets/a.webp"')
    expect(html).toContain('data-srcset="/b/assets/a.webp"')
  })

  it.each([
    ['a missing asset', '<img src="assets/gone.webp">'],
    ['a missing late asset', '<source data-srcset="assets/gone.webp">'],
    ['a missing page', '<a href="/work/gone"></a>'],
    ['an external script', '<script src="https://cdn.example/x.js"></script>'],
    [
      'a protocol-relative script',
      '<script src="//cdn.example/x.js"></script>',
    ],
    [
      'an external stylesheet',
      '<link rel="stylesheet" href="https://a.b/c.css">',
    ],
    ['a javascript: link', '<a href="javascript:alert(1)"></a>'],
  ])('fails on %s', (_, body) => {
    expect(() => page(body)).toThrow(/prototype\/index\.html/)
  })
})

describe('localRefs', () => {
  it('finds module and stylesheet references', () => {
    expect(
      localRefs(
        'js/a.js',
        `import { x } from './b.js'\nimport('../vendor/c.js')`,
      ),
    ).toEqual(['js/b.js', 'vendor/c.js'])
    expect(localRefs('css/a.css', 'src: url(../fonts/d.woff2)')).toEqual([
      'fonts/d.woff2',
    ])
  })
})

describe('vendored files', () => {
  it.each([
    [
      'gsap@3.13.0/gsap.min.js',
      'HOvlOYPIs/zjoIkWUGXkVmXsjr8GuZLV+Q+rcPwmJOVZVpvTSXQChiN4t9Euv9Vc',
    ],
    [
      'gsap@3.13.0/ScrollTrigger.min.js',
      'P8VzCVnT9NBUkMrpcIZrJbA7EBjJvh/fJS6PmP+4nLIM284DtsImIv8D0fFjIkeh',
    ],
    [
      'three@0.170.0/three.custom.min.js',
      'tc8jNL1U3xV0ssKaTFwJbKuCPOQMlKpkAKOp0GcbY/vhlhq6zcwoNptaOk8PpwY8',
    ],
  ])('%s is the checked file', (path, sha384) => {
    const data = readFileSync(join(prototype, 'vendor', path))
    expect(createHash('sha384').update(data).digest('base64')).toBe(sha384)
  })

  it('the trimmed three.js has every part the pages use', async () => {
    const js = join(prototype, 'js')
    const used = readdirSync(js).flatMap((name) =>
      Array.from(
        readFileSync(join(js, name), 'utf8').matchAll(/\bTHREE\.(\w+)/g),
        ([, part]) => part,
      ),
    )
    const three = await import(
      pathToFileURL(join(prototype, 'vendor/three@0.170.0/three.custom.min.js'))
        .href
    )
    expect(used.length).toBeGreaterThan(0)
    expect(used.filter((part) => !(part in three))).toEqual([])
  })

  it('ships a licence next to the fonts', () => {
    const fonts = readdirSync(join(prototype, 'fonts'))
    for (const name of ['archivo', 'doto', 'ibmplexmono', 'ibmplexsans']) {
      expect(fonts).toContain(`OFL-${name}.txt`)
    }
  })
})

describe('the Blender and mouse pages', () => {
  const read = (path: string) => readFileSync(join(prototype, path), 'utf8')

  it('credit the bottle photo and the original shell', () => {
    const blender = read('blender-product-video.html')
    expect(blender).toContain('Santeri Viinamäki')
    expect(blender).toContain('CC BY-SA 4.0')
    expect(blender).toContain(
      'https://commons.wikimedia.org/wiki/File:Perfume_glass_bottle.jpg',
    )
    const mouse = read('mouse-shell.html')
    expect(mouse).toContain('The Hummingbird by Penn15')
    expect(mouse).toContain('https://www.youtube.com/watch?v=q8HAn7ooznY')
    expect(mouse).not.toMatch(/<DESIGNER>|&lt;DESIGNER/)
  })

  it('ship videos with no sound track', () => {
    const dir = join(prototype, 'assets', 'blender')
    const clips = readdirSync(dir).filter((name) => name.endsWith('.mp4'))
    expect(clips.length).toBeGreaterThan(0)
    for (const name of clips) {
      expect(readFileSync(join(dir, name)).includes('soun')).toBe(false)
    }
  })

  it.each(['original', 'standard'])('has a whole %s mesh', (name) => {
    const data = readFileSync(join(prototype, 'assets', 'mouse', `${name}.bin`))
    const verts = data.readUInt32LE(0)
    const tris = data.readUInt32LE(4)
    expect(data.length).toBe(32 + verts * 6 + tris * 6)
    const indices = new Uint16Array(
      data.buffer.slice(data.byteOffset + 32 + verts * 6),
    )
    expect(Math.max(...indices)).toBeLessThan(verts)
  })

  it('lists every project once in the gallery, counted to the card', () => {
    const html = read('index.html')
    const cards = html.match(/<li class="card card--[a-j]">/g) ?? []
    expect(cards).toHaveLength(10)
    expect(html).toContain('data-track-total>10<')
    expect(read('css/gallery-phone.css')).toContain("content: ' / 10'")
  })
})

describe('the CSV import page', () => {
  const html = readFileSync(join(prototype, 'csv-import-engine.html'), 'utf8')

  it.each(['stream', 'crash', 'again'])(
    'draws 100 chunks in the %s grid',
    (name) => {
      const grid = html.match(
        new RegExp(`data-grid="${name}"[^>]*>(.*?)</div>`, 's'),
      )
      expect((grid?.[1].match(/<i[ >]/g) ?? []).length).toBe(100)
    },
  )

  it('counts up to the number it prints', () => {
    for (const [, to, text] of html.matchAll(
      /data-to="([\d.]+)"[^>]*>([^<]+)</g,
    )) {
      expect(Number(text.replaceAll(',', ''))).toBe(Number(to))
    }
  })
})

describe('the XAUUSD page', () => {
  const file = 'xauusd-breakout-systems.html'
  const html = readFileSync(join(prototype, file), 'utf8')
  const mdx = readFileSync(
    join(process.cwd(), 'src/content/work/xauusd-breakout-systems.mdx'),
    'utf8',
  )

  it('prints the figures, the curve and the tables exactly as the JSON has them', () => {
    expect(withReport(html, backtest)).toBe(html)
  })

  it('draws the curve from every one of the 361 weekly points', () => {
    expect(backtest.curve).toHaveLength(361)
    const { line } = curveGeometry(backtest)
    expect(line.match(/[ML]/g)).toHaveLength(361)
    expect(html).toContain(`d="${line}"`)
  })

  it('serves the same data file as the content folder', () => {
    expect(
      readFileSync(join(prototype, 'assets/xauusd-backtest.json'), 'utf8'),
    ).toBe(
      readFileSync(
        join(process.cwd(), 'src/content/xauusd-backtest.json'),
        'utf8',
      ),
    )
  })

  it('lists the ten OnTick steps of the MDX in order', () => {
    const steps = [...mdx.matchAll(/^\s+'([^']+)',$/gm)].map((m) => m[1])
    const list = html.match(/data-steps>([\s\S]*?)<\/ol>/)![1]
    expect([...list.matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1])).toEqual(
      steps,
    )
  })

  it('keeps the backtest caveat beside the figures and names the run', () => {
    expect(html).toMatch(
      /class="verdict">It is a backtest on MetaQuotes demo price history, not a promise of future results\./,
    )
    expect(html).toContain(
      'GoldBreakoutEA <span class="nb">v1.41</span>, default inputs',
    )
  })

  it('has no hook that its script and styles never use', () => {
    const code = [
      'js/xauusd.js',
      'css/xauusd.css',
      'css/xauusd-chart.css',
      'css/xauusd-motion.css',
    ]
      .map((path) => readFileSync(join(prototype, path), 'utf8'))
      .join('\n')
    const hooks = new Set(
      [...html.matchAll(/\sdata-([a-z-]+)(?=[=\s>])/g)].map((m) => m[1]),
    )
    expect(hooks.size).toBeGreaterThan(20)
    const unused = [...hooks].filter((hook) => {
      const key = hook.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
      return !new RegExp(`(data-${hook}|dataset\\.${key})(?![\\w-])`).test(code)
    })
    expect(unused).toEqual([])
  })

  it('has no price scale, date or money in the invented day chart', () => {
    const chart = html.match(/data-chart role[\s\S]*?<figcaption/)![0]
    expect(chart).not.toMatch(/USD|\$|\d{4}-\d\d/)
  })
})
