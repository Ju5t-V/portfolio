import { readFileSync, writeFileSync } from 'node:fs'
import type { StudyResults } from '../../src/content/schema'

type Row = Record<string, string>
type Sources = {
  sweep: string
  trades: string
  config: string
  benchmark: string
}

const n = (v: string | number, d: number) =>
  Number(v).toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })
const pct = (v: string) => `${n(v, 2)}%`

export function parseCsv(text: string): Row[] {
  const [head, ...lines] = text.trim().split(/\r?\n/)
  const keys = head.split(',')
  return lines.map((line) => {
    const cells = line.split(',')
    return Object.fromEntries(keys.map((k, i) => [k, cells[i]]))
  })
}

function configValue(config: string, key: string): string {
  const m = config.match(new RegExp(`^\\s*${key}:\\s*"?([^\\s"#]+)`, 'm'))
  if (!m) throw new Error(`config.yaml has no ${key}`)
  return m[1]
}

export function byYear(trades: Row[]) {
  const years = new Map<string, Row[]>()
  for (const t of trades) {
    const y = t.date.slice(0, 4)
    years.set(y, [...(years.get(y) ?? []), t])
  }
  return [...years].map(([year, rows]) => {
    const wins = rows.filter((t) => Number(t.r_multiple) > 0)
    const gain = wins.reduce((s, t) => s + Number(t.r_multiple), 0)
    const loss = rows.reduce(
      (s, t) => s - Math.min(0, Number(t.r_multiple)),
      0,
    )
    return {
      year,
      trades: rows.length,
      wins: wins.length,
      pf: gain / loss,
      r: rows.reduce((s, t) => s + Number(t.r_multiple), 0),
    }
  })
}

export function parse({
  sweep,
  trades,
  config,
  benchmark,
}: Sources): StudyResults {
  const want = {
    or_min: configValue(config, 'opening_range_minutes'),
    stop: configValue(config, 'stop_type'),
    target_r: configValue(config, 'target_r_multiple'),
    direction: configValue(config, 'direction'),
  }
  const sweepRows = parseCsv(sweep)
  const tradeRows = parseCsv(trades)
  const row = sweepRows.find((r) =>
    Object.entries(want).every(([k, v]) => r[k] === v),
  )
  if (!row) throw new Error('no sweep row matches config.yaml')
  const period = (p: 'train' | 'test') => [
    pct(row[`${p}_ret%`]),
    n(row[`${p}_sharpe`], 2),
    pct(row[`${p}_dd%`]),
    n(row[`${p}_pf`], 2),
    n(row[`${p}_trades`], 0),
  ]
  const holding = (p: 'train' | 'test') => {
    const held = parseCsv(benchmark).find((r) => r.period === p)
    if (!held) throw new Error(`benchmark.csv has no ${p} row`)
    return [pct(held['ret%']), n(held.sharpe, 2), pct(held['dd%'])]
  }
  const strategy = (p: 'train' | 'test') => period(p).slice(0, 3)
  const start = tradeRows[0].date
  const end = tradeRows.at(-1)!.date
  const target =
    row.target_r === '0' ? 'no profit target' : `a ${row.target_r} R target`
  const sides = row.direction === 'both' ? 'both directions' : 'long only'
  return {
    label: 'QQQ opening range breakout results',
    run: `QQQ minute bars, trades from ${start} to ${end}, one config of ${sweepRows.length} in the sweep: ${row.or_min}-minute opening range, ${row.stop} stop, ${target}, ${sides}. Tuned on 2020 to 2023 and checked on 2024 to mid 2026. A rerun matches every trade with 1% risk per trade, positions of at most 100% of equity, $0.01 a share slippage and no commission.`,
    tiles: [
      { label: 'Test return', value: pct(row['test_ret%']) },
      { label: 'Test Sharpe', value: n(row.test_sharpe, 2) },
      { label: 'Test max drawdown', value: pct(row['test_dd%']) },
      { label: 'Test profit factor', value: n(row.test_pf, 2) },
      { label: 'Test trades', value: n(row.test_trades, 0) },
    ],
    tables: [
      {
        caption: 'Tuning period against held-out period',
        columns: [
          'Period',
          'Return',
          'Sharpe',
          'Max drawdown',
          'Profit factor',
          'Trades',
        ],
        rows: [
          ['Train 2020 to 2023', ...period('train')],
          ['Test 2024 to mid 2026', ...period('test')],
        ],
      },
      {
        caption:
          'Against simply holding QQQ, price only, without dividends or costs',
        columns: ['Period', 'What', 'Return', 'Sharpe', 'Max drawdown'],
        rows: [
          ['Train 2020 to 2023', 'This strategy', ...strategy('train')],
          ['Train 2020 to 2023', 'Holding QQQ', ...holding('train')],
          ['Test 2024 to mid 2026', 'This strategy', ...strategy('test')],
          ['Test 2024 to mid 2026', 'Holding QQQ', ...holding('test')],
        ],
      },
      {
        caption: 'By year, from the trade list',
        columns: [
          'Year',
          'Trades',
          'Win rate',
          'Profit factor in R',
          'Sum of R',
        ],
        rows: byYear(tradeRows).map((y) => [
          y.year,
          n(y.trades, 0),
          `${n((100 * y.wins) / y.trades, 1)}%`,
          n(y.pf, 2),
          n(y.r, 1),
        ]),
      },
    ],
  }
}

if (process.argv[1]?.endsWith('qqq-opening-range-breakout.ts')) {
  const [dir, output] = process.argv.slice(2)
  if (!dir || !output) {
    console.error(
      'Usage: tsx scripts/studies/qqq-opening-range-breakout.ts <source-dir> <out.json>',
    )
    process.exit(1)
  }
  const read = (f: string) => readFileSync(`${dir}/${f}`, 'utf8')
  const data = parse({
    sweep: read('sweep.csv'),
    trades: read('trades.csv'),
    config: read('config.yaml'),
    benchmark: read('benchmark.csv'),
  })
  writeFileSync(output, `${JSON.stringify(data, null, 2)}\n`)
  console.log(
    `${data.tiles.length} tiles, ${data.tables.length} tables -> ${output}`,
  )
}
