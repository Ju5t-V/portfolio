import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { projects } from '../src/content/projects'
import { PLATES } from '../prototype/js/switch-audit-data.js'
import { rebuiltFiles, rebuiltPages } from '../src/lib/rebuild'
import { SITE_DESCRIPTION, SITE_TITLE, absoluteUrl } from '../src/lib/site'
import backtest from '../src/content/xauusd-backtest.json'
import {
  buildRebuild,
  localRefs,
  renderHead,
  renderPage,
} from './build-rebuild'
import onebar from '../src/content/studies/onebar-gold-ea.json'
import { groupDigits } from '../src/components/work/backtest-format'
import { HELD_OUT_LAST, withReport as withOnebar } from './onebar-report'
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
      expect(html.replace(/ticket P12\.4d/gi, '')).not.toMatch(
        /prototype|P12|not the live site/i,
      )
    },
  )

  it.each(rebuiltFiles)('%s takes its head from the site content', (file) => {
    const html = render(file)
    const url = absoluteUrl(rebuiltPages[file])
    const project = projects.find(({ slug }) => url.endsWith(`/work/${slug}`))
    const own = {
      'how-i-work.html': {
        title: 'How I work with AI agents — Voon Shao Zhe',
        description:
          'I own the goal and the decisions, a project manager agent hands out the work, and the proof decides.',
      },
    }[file as string] ?? {
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
    }
    expect(html).toContain(`<link rel="canonical" href="${url}" />`)
    expect(html).toContain(
      project ? `<title>${project.title} — ` : `<title>${own.title}</title>`,
    )
    expect(html).toContain(
      `name="description" content="${project?.tagline ?? own.description}"`,
    )
  })

  it('refuses a page it has no title for', () => {
    expect(() => renderHead('nope.html' as never)).toThrow('nope.html')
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

  it('skips data: and # references but still reports a missing file', () => {
    const css =
      'a{background:url("data:image/svg+xml,%3Csvg filter=\'url(%23n)\'%3E")}b{fill:url(#grad)}c{background:url(img/gone.png)}'
    expect(localRefs('css/a.css', css)).toEqual(['css/img/gone.png'])
  })

  it('fails the build for a missing file next to a data: url', () => {
    const root = mkdtempSync(join(tmpdir(), 'rebuild-'))
    for (const dir of ['assets', 'css', 'fonts', 'js', 'vendor'])
      mkdirSync(join(root, 'prototype', dir), { recursive: true })
    writeFileSync(
      join(root, 'prototype/css/a.css'),
      'a{background:url("data:image/svg+xml,%3Csvg filter=\'url(%23n)\'%3E")}b{background:url(gone.png)}',
    )
    expect(() => buildRebuild(root)).toThrow(/missing "css\/gone.png"/)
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
    const cards = html.match(/<li class="card card--[a-m]">/g) ?? []
    expect(cards).toHaveLength(13)
    expect(html).toContain('data-track-total>13<')
    expect(read('css/gallery-phone.css')).toContain("content: ' / 13'")
  })
})

describe('the Switch Audit page', () => {
  it('previews the five commands the app sends, one per line', () => {
    const html = readFileSync(join(prototype, 'switch-audit-tool.html'), 'utf8')
    const block = html.match(/<pre><code>(configure[\s\S]*?)<\/code>/)?.[1]
    expect(block?.split(/\r?\n/)).toEqual([
      'configure terminal',
      'interface Gi1/0/4',
      'switchport access vlan 130',
      'end',
      'clear authentication sessions interface Gi1/0/4',
    ])
  })

  it('prints the scan figures its own data gives', () => {
    const html = readFileSync(join(prototype, 'switch-audit-tool.html'), 'utf8')
    const ports = PLATES.join('')
    const count = (state: RegExp) => (ports.match(state) ?? []).length
    const printed = (name: string) =>
      Number(html.match(new RegExp(`data-n="${name}">(\\d+)<`))?.[1])
    expect(printed('rows')).toBe(count(/[aun]/g))
    expect(printed('unauthorized')).toBe(count(/u/g))
    expect(printed('nosession')).toBe(count(/n/g))
    const sums = [
      ...html.matchAll(/<dt>(?:Match|Missing|Different name)<\/dt><dd>(\d+)</g),
    ]
    const [match, missing, renamed] = sums.map(([, n]) => Number(n))
    expect([missing, renamed]).toEqual([PLATES.length, PLATES.length])
    expect(html).toContain(
      `${match + missing + renamed} of the ${count(/[aun]/g)} rows`,
    )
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

describe('the OneBarGold page', () => {
  const html = readFileSync(join(prototype, 'onebar-gold-ea.html'), 'utf8')
  const mdx = readFileSync(
    join(process.cwd(), 'src/content/work/onebar-gold-ea.mdx'),
    'utf8',
  )
  const card = projects.find((p) => p.slug === 'onebar-gold-ea')!
  const plain = (text: string) =>
    text
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim()

  it('prints the figures, the candles and the tables exactly as the JSON has them', () => {
    expect(withOnebar(html, onebar)).toBe(html)
  })

  it('draws twelve candles from the start and end balance of each year, and 2019 and 2020 fall', () => {
    const rects = [
      ...html.matchAll(
        /<rect class="ob-c (ob-c--up|ob-c--dn)" x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"\/>/g,
      ),
    ]
    const first = rects.slice(0, onebar.years.length)
    expect(first).toHaveLength(12)
    expect(rects).toHaveLength(24)
    const y = (v: number) => 400 - (v / 200000) * 400
    onebar.years.forEach((r, i) => {
      const start = i ? onebar.years[i - 1].end : onebar.deposit
      expect(first[i][1], `${r.year} rises or falls`).toBe(
        r.end >= start ? 'ob-c--up' : 'ob-c--dn',
      )
      const [top, height] = [Number(first[i][2]), Number(first[i][3])]
      expect(top + height / 2).toBeCloseTo((y(start) + y(r.end)) / 2, 0)
      expect(height).toBeGreaterThanOrEqual(
        Math.min(3, Math.abs(y(start) - y(r.end))),
      )
    })
    expect(onebar.years.filter((r) => r.net < 0).map((r) => r.year)).toEqual([
      2019, 2020,
    ])
    expect(first.map((m) => m[1]).filter((c) => c === 'ob-c--dn')).toHaveLength(
      2,
    )
  })

  it('draws the weekly line from every one of its points', () => {
    const line = html.match(/class="ob-week"[^>]*d="([^"]+)"/)![1]
    expect(line.match(/[ML]/g)).toHaveLength(onebar.curve.length)
  })

  it('shows the headline figures of the data in the tiles', () => {
    const tiles = html.match(/<dl class="ob-tiles">[\s\S]*?<\/dl>/)![0]
    for (const key of [
      'Total Net Profit',
      'Profit Factor',
      'Total Trades',
      'Equity Drawdown Relative',
      'Equity Drawdown Maximal',
    ] as const) {
      expect(plain(tiles)).toContain(groupDigits(onebar.figures[key]))
    }
    expect(
      html.match(/<tbody>[\s\S]*?<\/tbody>/)![0].match(/<tr/g),
    ).toHaveLength(onebar.years.length)
  })

  it('shows the longest and the average hold of the data', () => {
    const hold = html.match(/<dl class="ob-hold">[\s\S]*?<\/dl>/)![0]
    expect(hold).toContain(onebar.figures['Maximal position holding time'])
    expect(hold).toContain(onebar.figures['Average position holding time'])
  })

  it('serves the same data file as the content folder', () => {
    expect(
      readFileSync(join(prototype, 'assets/onebar-gold-ea.json'), 'utf8'),
    ).toBe(
      readFileSync(
        join(process.cwd(), 'src/content/studies/onebar-gold-ea.json'),
        'utf8',
      ),
    )
  })

  it('lists the six steps of the trading day of the MDX in order', () => {
    const steps = [...mdx.matchAll(/^\s+'([^']+)',$/gm)].map((m) => m[1])
    const list = html.match(/data-steps>([\s\S]*?)<\/ol>/)![1]
    expect([...list.matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1])).toEqual(
      steps,
    )
    expect(steps).toHaveLength(6)
  })

  it('names the run, the card text and the caveat beside every profit figure', () => {
    expect(html).toContain(card.tagline)
    expect(html).toContain(card.role)
    expect(html).toContain(card.stack.join(', '))
    expect(html).toContain(
      'OneBarGoldEA <span class="nb">v1.21</span>, long only',
    )
    const caveat =
      'not a promise of future results. The later years were used to develop the EA, so most of this report is in-sample.'
    for (const block of html
      .match(/<dl class="ob-tiles">[\s\S]*?<\/dl>/)![0]
      .split('</div>')
      .filter((d) => /Net profit|drawdown/.test(d))) {
      expect(block).toContain(caveat)
    }
    expect(
      html.match(
        /<caption>[^<]*not a promise of future results[^<]*in-sample[^<]*<\/caption>/g,
      ),
    ).toHaveLength(2)
    expect(HELD_OUT_LAST).toBe(2019)
    expect(mdx).toContain('Only 2015 to 2019 was held out')
  })

  it('takes every sentence of its prose from the MDX, apart from a short list of labels', () => {
    const source = `${mdx.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ')} ${card.tagline}`
    const labels = [
      'It is a backtest on MetaQuotes demo price history, not a promise of future results.',
      'Run in the Strategy Tester.',
      'No result is published on this page.',
      'The trade that got out',
      'Scroll moves price up the inside of the candle.',
      'Tap a part to take it out.',
      'Scroll to climb the candle',
      'The repo',
    ]
    const sentences = [
      ...html.matchAll(
        /<(?:p|p class="(?:lead|note|verdict)"|li><span)>([\s\S]*?)<\/(?:p|span)>/g,
      ),
    ]
      .flatMap((m) => plain(m[1]).split(/(?<=\.)\s+/))
      .filter((t) => t.length > 12)
    const outside = sentences.filter(
      (t) =>
        !source.includes(t.replace(/\.$/, '')) &&
        !labels.some((l) => t.includes(l)),
    )
    const generated = outside.filter(
      (t) =>
        !/^OneBarGoldEA v1\.21 on |^Backtest ·|^A backtest |^The same yearly|^Each candle|^Results by year|^Strategy Tester figures|^Pick a year/.test(
          t,
        ),
    )
    expect(generated).toEqual([])
    expect(sentences.length).toBeGreaterThan(15)
  })

  it('has no hook that its script and styles never use', () => {
    const code = [
      'js/onebar.js',
      'js/case-motion.js',
      'css/onebar.css',
      'css/onebar-chart.css',
      'css/onebar-motion.css',
      'css/onebar-report.css',
    ]
      .map((path) => readFileSync(join(prototype, path), 'utf8'))
      .join('\n')
    const hooks = new Set(
      [...html.matchAll(/\sdata-([a-z0-9-]+)(?=[=\s>])/g)].map((m) => m[1]),
    )
    expect(hooks.size).toBeGreaterThan(20)
    const unused = [...hooks].filter((hook) => {
      const key = hook.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
      return !new RegExp(
        `(data-${hook}|dataset\\.${key}|\\{[^}]*\\b${key}\\b[^}]*\\}\\s*=\\s*[\\w.]*dataset)(?![\\w-])`,
      ).test(code)
    })
    expect(unused).toEqual([])
  })

  it('has no price scale, date or money in the invented candle and trade drawings', () => {
    for (const drawing of [
      html.match(/data-chart role[\s\S]*?<figcaption/)![0],
      html.match(/class="two"[\s\S]*?<\/figure>/)![0],
    ]) {
      expect(drawing).not.toMatch(/USD|\$|\d{4}-\d\d/)
    }
  })
})

describe('the QQQ page', () => {
  const html = readFileSync(
    join(prototype, 'qqq-opening-range-breakout.html'),
    'utf8',
  )
  const card = projects.find((p) => p.slug === 'qqq-opening-range-breakout')!

  it('names the card text and the price-only note beside QQQ', () => {
    expect(html).toContain(card.tagline)
    expect(html).toContain(card.role)
    expect(html).toContain(card.stack.join(', '))
    expect(html).toContain('price only, without dividends or costs</span>')
  })

  it('has no link to the private repo', () => {
    expect(html).not.toMatch(/github\.com/)
  })

  it('is wired, with its own head and the caveat', () => {
    expect(rebuiltPages['qqq-opening-range-breakout.html']).toBe(
      '/work/qqq-opening-range-breakout',
    )
    expect(render('qqq-opening-range-breakout.html')).toMatch(
      /<link rel="canonical" href="[^"]+\/work\/qqq-opening-range-breakout" \/>/,
    )
    expect(html).toContain('Backtests are not a promise of future results.')
  })

  it('has a card picture of the new scene 5, and the same words for it in the page and the card', async () => {
    const sharp = (await import('sharp')).default
    const index = readFileSync(join(prototype, 'index.html'), 'utf8')
    const alt = card.media[0].alt
    expect(index).toContain(`alt="${alt}"`)
    expect(alt).toMatch(/holding QQQ made more/i)
    expect(alt).not.toMatch(/\d/)
    const big = readFileSync(
      join(prototype, 'assets/qqq-opening-range-breakout.webp'),
    )
    expect(
      readFileSync(
        join(
          process.cwd(),
          'public/work/qqq-opening-range-breakout/results.webp',
        ),
      ).equals(big),
    ).toBe(true)
    const phone = readFileSync(
      join(prototype, 'assets/qqq-opening-range-breakout-phone.webp'),
    )
    const size = async (b: Buffer) => {
      const m = await sharp(b).metadata()
      return [m.width, m.height]
    }
    expect(await size(big)).toEqual([1600, 900])
    expect(await size(phone)).toEqual([700, 525])
    expect(big.length).toBeGreaterThan(25_000)
    expect(big.length).toBeLessThan(110_000)
    expect(phone.length).toBeGreaterThan(10_000)
    expect(phone.length).toBeLessThan(45_000)
  })
})

describe('the Fibonacci BOS page', () => {
  const html = readFileSync(
    join(prototype, 'fibonacci-bos-indicator.html'),
    'utf8',
  )
  const card = projects.find((p) => p.slug === 'fibonacci-bos-indicator')!

  it('prints the card text, the credit and the caveat', () => {
    expect(html).toContain(card.tagline)
    expect(html).toContain(card.role)
    expect(html).toContain(card.stack.join(', '))
    expect(html).toContain('523 - MDC v1.12, which I did not write')
    expect(html).toContain('Backtests are not a promise of future results.')
  })

  it('has no hook that its script and styles never use', () => {
    const code = [
      'js/fib.js',
      'js/case-motion.js',
      'css/fib.css',
      'css/fib-zone.css',
      'css/fib-results.css',
      'css/fib-motion.css',
    ]
      .map((path) => readFileSync(join(prototype, path), 'utf8'))
      .join('\n')
    const hooks = new Set(
      [...html.matchAll(/\sdata-([a-z0-9-]+)(?=[=\s>])/g)].map((m) => m[1]),
    )
    const unused = [...hooks].filter((hook) => {
      const key = hook.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
      const read = html.includes(`data-out="${hook}"`)
      return (
        !read &&
        !new RegExp(`(data-${hook}|dataset\\.${key})(?![\\w-])`).test(code)
      )
    })
    expect(unused).toEqual([])
  })
})

describe('the crypto momentum page', () => {
  const html = readFileSync(join(prototype, 'crypto-momentum.html'), 'utf8')
  const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')
  const mdx = read('src/content/work/crypto-momentum.mdx')
  const card = JSON.stringify(
    projects.find((p) => p.slug === 'crypto-momentum'),
  )
  const study = read('src/content/studies/crypto-momentum.json')
  const plain = (text: string) =>
    text
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .replace(/`/g, '')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim()

  it('takes every sentence from the MDX, the card or the JSON, bar the few it builds from the data', () => {
    const source = plain(`${mdx} ${card} ${study}`.replace(/\\"/g, '"'))
    const sentences = [
      ...html.matchAll(
        /<(?:p|p class="(?:lead|note|how|eg|hero__tag)"|li><span|span class="(?:year__why|eg)"|figcaption|h[23](?: [^>]*)?)>([\s\S]*?)<\/(?:p|span|figcaption|h[23])>/g,
      ),
    ]
      .flatMap((m) => plain(m[1]).split(/(?<=\.)\s+/))
      .filter((t) => t.length > 12)
    const outside = sentences.filter(
      (t) => !source.includes(t.replace(/\.$/, '')),
    )
    expect(outside).toEqual([
      '29 coins by 14-day move17 August 2026, one real example',
      'Top against bottom',
      'Rank coins against each other, buy the strong ones, short the weak ones.',
      'Longtop quarter',
      'Shortbottom quarter',
      'The height of a plate is its weight.',
      'Both sides add up to the same dollars.',
      'One real rebalance, 17 August 2026.',
      'The rule over the test period, 2024 to 2026, as this page first showed it.',
      'Return, Sharpe and drawdown include costs and funding.',
      'Now the basket earns from the next day.',
      'Scroll to give the old basket its day back.',
      'As first published, wrong',
      'Coins: the new basket of 17 August 2026, one real example that does not show the fault, cobalt long and black short.',
      'The figures are averages over 192 ranking days.',
      'The new basket was paid for a day that had already happened.',
      'Coins: the new basket of 17 August 2026, one real example that does not show the fault, cobalt long and black short.',
      'The figures are averages over 192 ranking days.',
      'The old basket keeps its day.',
      'The new one earns from the next day.',
      'That one day accounts for the whole gap between the two yearly returns.',
      'The day figures are averages over the 192 ranking days of the test years, before costs and funding.',
      'The yearly returns include both.',
      'Five start days',
      'On the schedule I first published, nothing is left.',
      'The heavy line is zero, the thin line inside the bar is the Sharpe itself.',
      'One line of code',
    ])
  })

  it('has no hook that its script and styles never use', () => {
    const code = [
      'js/crypto.js',
      'js/case-motion.js',
      'css/crypto.css',
      'css/crypto-day.css',
      'css/crypto-scenes.css',
      'css/crypto-motion.css',
    ]
      .map((path) => readFileSync(join(prototype, path), 'utf8'))
      .join('\n')
    const hooks = new Set(
      [...html.matchAll(/\sdata-([a-z0-9-]+)(?=[=\s>])/g)].map((m) => m[1]),
    )
    const unused = [...hooks].filter((hook) => {
      const key = hook.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
      return !new RegExp(
        `(data-${hook}|dataset\\.${key}|\\[data-${hook}|\\{[^}]*\\b${key}\\b[^}]*\\}\\s*=\\s*[\\w.]*dataset)(?![\\w-])`,
      ).test(code)
    })
    expect(unused).toEqual([])
  })

  it('is one page for the work list, with the next project and no drawing but the board', () => {
    expect(rebuiltPages['crypto-momentum.html']).toBe('/work/crypto-momentum')
    expect(html).toContain('href="/work/qqq-opening-range-breakout"')
    expect(html).not.toMatch(/<canvas|<svg/i)
  })
})
