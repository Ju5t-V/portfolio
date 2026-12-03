export interface CurvePoint {
  t: string
  b: number
}

export interface YearResult {
  year: number
  trades: number
  net: number
  end: number
}

export interface Backtest {
  server: string
  expert: string
  symbol: string
  timeframe: string
  from: string
  to: string
  quality: string
  currency: string
  deposit: number
  leverage: string
  inputs: Record<string, string>
  figures: Record<string, string>
  curve: CurvePoint[]
  years: YearResult[]
}

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
}

export function decodeReport(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2))
  }
  return new TextDecoder('utf-8').decode(bytes)
}

export function parseNumber(text: string): number {
  const m = /^-?[\d ]+(?:\.\d+)?/.exec(text.replace(/ /g, ' ').trim())
  if (!m) throw new Error(`Not a number: "${text}"`)
  return Number(m[0].replace(/ /g, ''))
}

function cellText(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/g, (e) => ENTITIES[e] ?? e)
    .replace(/ /g, ' ')
    .trim()
}

function rows(html: string): string[][] {
  return [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((row) =>
    [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) =>
      cellText(c[1]),
    ),
  )
}

function isoDate(mt5: string): string {
  return mt5.slice(0, 10).replace(/\./g, '-')
}

function weekStart(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

const cents = (n: number) => Math.round(n * 100) / 100

function labelled(table: string[][]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const row of table) {
    const cells = row.filter(Boolean)
    cells.forEach((cell, i) => {
      if (cell.endsWith(':') && i + 1 < cells.length && !cells[i + 1].endsWith(':')) {
        out[cell.slice(0, -1)] = cells[i + 1]
      }
    })
  }
  return out
}

export function parseReport(html: string): Backtest {
  const all = rows(html)
  const title = (name: string) => {
    const i = all.findIndex((r) => r.filter(Boolean).join() === name)
    if (i < 0) throw new Error(`Report has no "${name}" section`)
    return i
  }
  const results = title('Results')
  const orders = title('Orders')
  const deals = title('Deals')

  const settings = labelled(all.slice(0, results))
  const inputsAt = all.findIndex((r) => r.includes('Inputs:'))
  const inputs: Record<string, string> = {}
  for (const row of all.slice(inputsAt, results)) {
    const kv = row.filter(Boolean).find((c) => /^\w+=/.test(c))
    if (!kv) continue
    const [key, ...value] = kv.split('=')
    inputs[key] = value.join('=')
  }

  const period = /^(\S+) \((\S+) - (\S+)\)$/.exec(settings.Period ?? '')
  if (!period) throw new Error(`Unexpected period: "${settings.Period}"`)

  const curve: CurvePoint[] = []
  const years: YearResult[] = []
  let deposit = 0
  let lastWeek = ''
  for (const row of all.slice(deals + 2)) {
    if (row.length < 12 || !/^\d{4}\.\d{2}\.\d{2}/.test(row[0])) continue
    const [time, , , type, direction] = row
    const day = isoDate(time)
    const balance = parseNumber(row[11])
    if (type === 'balance') {
      if (curve.length > 0) throw new Error(`Unsupported balance operation on ${day}`)
      deposit = parseNumber(row[10])
      curve.push({ t: day, b: balance })
      continue
    }
    const year = Number(day.slice(0, 4))
    let y = years.at(-1)
    if (y?.year !== year) {
      y = { year, trades: 0, net: 0, end: balance }
      years.push(y)
    }
    y.net = cents(y.net + parseNumber(row[8]) + parseNumber(row[9]) + parseNumber(row[10]))
    y.end = balance
    if (direction !== 'out') continue
    y.trades += 1
    const week = weekStart(day)
    if (week === lastWeek) curve[curve.length - 1] = { t: day, b: balance }
    else curve.push({ t: day, b: balance })
    lastWeek = week
  }

  const figures = labelled(all.slice(results, orders))
  return {
    server: all.flat().find((c) => /\(Build \d+\)$/.test(c)) ?? '',
    expert: settings.Expert,
    symbol: settings.Symbol,
    timeframe: period[1],
    from: isoDate(period[2]),
    to: isoDate(period[3]),
    quality: figures['History Quality'],
    currency: settings.Currency,
    deposit,
    leverage: settings.Leverage,
    inputs,
    figures,
    curve,
    years,
  }
}
