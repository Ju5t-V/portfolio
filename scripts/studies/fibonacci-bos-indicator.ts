import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { StudyResults } from '../../src/content/schema'

interface Sources {
  timeframes: string
  validation: string
  reconciliation: string
}

const cells = (line: string) =>
  line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim())

function section(md: string, heading: string) {
  const lines = md.slice(md.indexOf(heading)).split('\n')
  const start = lines.findIndex((l) => l.startsWith('|'))
  const table = lines.slice(start).filter((l) => l.startsWith('|'))
  const [header, , ...body] = table.map(cells)
  const find = (metric: string) => {
    const row = body.find((r) => r[0].includes(metric))
    if (!row) throw new Error(`${heading}: no row "${metric}"`)
    return row.slice(1)
  }
  return { timeframes: header.slice(1), find }
}

const first = (md: string, pattern: RegExp) => {
  const match = md.match(pattern)
  if (!match) throw new Error(`no match for ${pattern}`)
  return match
}

const count = (n: number | string) => Number(n).toLocaleString('en-US')

export function parse({ timeframes, validation, reconciliation }: Sources) {
  const recon = JSON.parse(reconciliation)
  const [, symbol, period] = first(
    timeframes,
    /(XAUUSD, [^,]+), real bars[^*]*\*\*([^*]+?) only\*\*/,
  )
  const [cost] = first(timeframes, /USD [^*)]*slippage/)
  const [, errors, warnings] = first(
    validation,
    /\*\*(\d+) errors, (\d+) warnings\*\*/,
  )
  const [, ticks] = first(validation, /\*\*([\d,]+) ticks/)
  const [, assertions] = first(validation, /\*\*(\d+) assertions passed/)
  const { alerts } = recon.A_off_equals_v201
  const carried = recon.C_carried_alerts_vs_python

  const t1 = section(timeframes, '## Test 1')
  const t2 = section(timeframes, '## Test 2')
  const t3 = section(timeframes, '## Test 3')
  const t6 = section(timeframes, '## Test 6')
  const names = timeframes
    .split('\n')
    .filter((l) => /^\| M[0-3] .*: trades, mean R/.test(l))
    .map((l) => cells(l)[0].split(':')[0])
  const runs = names.map((name) => t6.find(`${name}: trades`))
  const setups = t1.find('Setups')
  const open = t3.find('Baseline: trades')
  const zone = t2.find('Zone 0.618–0.786 edge, pts')

  return {
    label: 'Fibonacci BOS Fast test results',
    run: `${symbol}, real ticks, ${period}. Costs: ${cost}.`,
    tiles: [
      {
        label: 'v2 compile in MetaEditor',
        value: `${errors} errors, ${warnings} warnings`,
      },
      { label: 'Ticks in the v2 H1 visual replay', value: ticks },
      { label: 'v2 native checks passed', value: assertions },
      {
        label: 'Ticks in the v2.02 M1 tester run',
        value: count(recon.result['0'].ticks),
      },
    ],
    tables: [
      {
        caption: 'v2.02 against v2.01 in the M1 tester run',
        columns: ['Check', 'Result'],
        rows: [
          [
            'Alerts with the new option off',
            `${count(alerts.lines)} ${alerts.identical ? 'identical' : 'differ'}`,
          ],
          [
            'Extra alerts with the option on',
            `${carried.matching} of ${carried.expected_alerts} match a replay`,
          ],
        ],
      },
      {
        caption: 'Zone against a random walk, by timeframe, v2.01',
        columns: ['Timeframe', 'Setups', 'Zone edge in percentage points [95% range]'],
        rows: t2.timeframes.map((tf, i) => [tf, setups[i], zone[i]]),
      },
      {
        caption:
          'Mean R per trade after costs, by trade management, one position at a time, closed at 21:55, v2.01 [95% range] (✔ = below zero after a correction for 20 comparisons)',
        columns: [
          'Timeframe',
          'Trades (TP2 all-out)',
          ...names.map((name) =>
            name
              .replace(/^M\d /, '')
              .replace('BE', 'Break-even')
              .replace(/^l/, 'L'),
          ),
        ],
        rows: t6.timeframes.map((tf, i) => [
          tf,
          count(runs[0][i].split(': ')[0]),
          ...runs.map((row) => row[i].split(': ')[1]),
        ]),
      },
      {
        caption:
          'Mean R per trade after costs without the 21:55 close, TP2 or stop, v2.01 [95% range, not corrected for the number of comparisons]',
        columns: ['Timeframe', 'Trades', 'Mean R'],
        rows: t3.timeframes.map((tf, i) => {
          const [trades, mean] = open[i].split(': ')
          return [tf, count(trades), mean]
        }),
      },
    ],
  } satisfies StudyResults
}

if (process.argv[1]?.endsWith('fibonacci-bos-indicator.ts')) {
  const root = join(__dirname, '..', '..', 'src', 'content', 'studies')
  const read = (name: string) =>
    readFileSync(join(root, 'fibonacci-bos-indicator-source', name), 'utf8')
  const data = parse({
    timeframes: read('all-timeframes.md'),
    validation: read('validation-report.md'),
    reconciliation: read('v202-reconciliation.json'),
  })
  const out = join(root, 'fibonacci-bos-indicator.json')
  writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`)
  console.log(
    `${data.tiles.length} tiles, ${data.tables.length} tables -> ${out}`,
  )
}
