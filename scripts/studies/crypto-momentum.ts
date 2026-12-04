import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { StudyResults } from '../../src/content/schema'

type Files = {
  xsecStress: string
  permTest: string
  finalStats: string
  portfolio: string
}

const num = String.raw`(-?\d+(?:\.\d+)?)`

function find(text: string, pattern: string, name: string): string[] {
  const match = new RegExp(pattern, 'm').exec(text)
  if (!match) throw new Error(`cannot find ${name}`)
  return match.slice(1)
}

export function parse(files: Files): StudyResults {
  const costPattern = String.raw`^cost (\d+) bp round trip\s*\|\s*${num}\s+${num}\s+${num}\s*\|\s*${num}\s+${num}\s+${num}`
  const costs = [
    ...files.xsecStress.matchAll(new RegExp(costPattern, 'gm')),
  ].map((m) => m.slice(1))
  const [, , , testReturn, testSharpe, testDrawdown] = find(
    files.xsecStress,
    String.raw`^cost 25bp \+ funding\s*\|\s*${num}\s+${num}\s+${num}\s*\|\s*${num}\s+${num}\s+${num}`,
    '25 bp plus funding row',
  )
  const years = [
    ...files.xsecStress.matchAll(
      new RegExp(
        String.raw`^\s+(\d{4})\s+annRet=\s*${num}%\s+SR=\s*${num}`,
        'gm',
      ),
    ),
  ].map((m) => [m[1], `${m[2]}%`, m[3]])
  if (years.length === 0) throw new Error('cannot find the per-year rows')
  const [p] = find(
    files.permTest,
    `permutation p-value = ${num}`,
    'permutation p',
  )
  const [shuffled] = find(
    files.permTest,
    `shuffled: mean=${num}`,
    'shuffled mean',
  )
  const [median] = find(files.permTest, `median=${num}`, 'grid median')
  const [positive] = find(
    files.permTest,
    String.raw`>0: (\d+)%`,
    'grid share positive',
  )
  const [dsr] = find(files.finalStats, `DSR = ${num}`, 'deflated Sharpe')
  const [up, all] = find(
    files.finalStats,
    String.raw`consistency on test: (\d+)/(\d+) months`,
    'monthly consistency',
  )
  const [best, worst] = find(
    files.finalStats,
    String.raw`best month ([+-]\d+(?:\.\d+)?)%\s+worst month ([+-]\d+(?:\.\d+)?)%`,
    'best and worst month',
  )
  const [regimeSharpe, regimeDrawdown] = find(
    files.portfolio,
    String.raw`Two-sided regime rule[^\n]*\n[^\n]*\n\s*TEST .*Sharpe=\s*${num}\s+maxDD=\s*${num}%`,
    'two-sided regime test row',
  )
  const [longSharpe, longDrawdown] = find(
    files.portfolio,
    String.raw`long-only basket[^\n]*\n[^\n]*\n\s*TEST .*Sharpe=\s*${num}\s+maxDD=\s*${num}%`,
    'long-only benchmark test row',
  )
  return {
    label: 'Cross-sectional momentum, rerun of the published scripts',
    run: 'Published scripts rerun unmodified on the committed Bybit daily data. Train 2020 to 2023, test 2024 to 2026 held back. Tiles and the per-year table charge 25 bp per round trip plus real perp funding; the cost table is before funding.',
    tiles: [
      { label: 'Test annual return', value: `${testReturn}%` },
      { label: 'Test Sharpe', value: testSharpe },
      { label: 'Test max drawdown', value: `${testDrawdown}%` },
      { label: 'Permutation p', value: p },
    ],
    tables: [
      {
        caption: 'Train against held-out test, by round-trip cost, before funding',
        columns: [
          'Cost',
          'Train return',
          'Train Sharpe',
          'Train max DD',
          'Test return',
          'Test Sharpe',
          'Test max DD',
        ],
        rows: costs.map(([bp, a, b, c, d, e, f]) => [
          `${bp} bp`,
          `${a}%`,
          b,
          `${c}%`,
          `${d}%`,
          e,
          `${f}%`,
        ]),
      },
      {
        caption: 'Per year, costs and funding charged',
        columns: ['Year', 'Return', 'Sharpe'],
        rows: years,
      },
      {
        caption: 'Test period: other ways to hold the same coins',
        columns: ['Construction', 'Sharpe', 'Max DD'],
        rows: [
          [
            'Two-sided trend and volatility rule, 20-day hold',
            regimeSharpe,
            `${regimeDrawdown}%`,
          ],
          ['Equal-weight long-only basket', longSharpe, `${longDrawdown}%`],
          [
            'Dollar-neutral momentum, 25 bp + funding',
            testSharpe,
            `${testDrawdown}%`,
          ],
        ],
      },
      {
        caption: 'Robustness checks on the test period',
        columns: ['Check', 'Result'],
        rows: [
          ['Permutation p', p],
          ['Shuffled mean Sharpe', shuffled],
          ['Deflated Sharpe', dsr],
          ['Months positive', `${up} of ${all}`],
          ['Best month', `${best}%`],
          ['Worst month', `${worst}%`],
          ['Configs with positive test Sharpe', `${positive}%`],
          ['Median test Sharpe over the grid', median],
        ],
      },
    ],
  }
}

if (process.argv[1]?.endsWith('crypto-momentum.ts')) {
  const dir = join(__dirname, '..', '..', 'src', 'content', 'studies')
  const read = (name: string) =>
    readFileSync(join(dir, 'crypto-momentum-source', `${name}.txt`), 'utf8')
  const results = parse({
    xsecStress: read('xsec_stress'),
    permTest: read('perm_test'),
    finalStats: read('final_stats'),
    portfolio: read('portfolio'),
  })
  writeFileSync(
    join(dir, 'crypto-momentum.json'),
    `${JSON.stringify(results, null, 2)}\n`,
  )
  console.log(`${results.tables.length} tables -> crypto-momentum.json`)
}
