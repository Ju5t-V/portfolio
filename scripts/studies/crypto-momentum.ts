import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { StudyResults } from '../../src/content/schema'

type Run = { xsecStress: string; permTest: string; finalStats: string }
type Files = Run & { portfolio: string; startDays: string; published: Run }

const num = String.raw`(-?\d+(?:\.\d+)?)`

function find(text: string, pattern: string, name: string): string[] {
  const match = new RegExp(pattern, 'm').exec(text)
  if (!match) throw new Error(`cannot find ${name}`)
  return match.slice(1)
}

function headline({ xsecStress, permTest, finalStats }: Run) {
  const [, , , annual, sharpe, drawdown] = find(
    xsecStress,
    String.raw`^cost 25bp \+ funding\s*\|\s*${num}\s+${num}\s+${num}\s*\|\s*${num}\s+${num}\s+${num}`,
    '25 bp plus funding row',
  )
  const [p] = find(permTest, `permutation p-value = ${num}`, 'permutation p')
  const [dsr] = find(finalStats, `DSR = ${num}`, 'deflated Sharpe')
  const [up, all] = find(
    finalStats,
    String.raw`consistency on test: (\d+)/(\d+) months`,
    'monthly consistency',
  )
  return {
    annual: `${annual}%`,
    sharpe,
    drawdown: `${drawdown}%`,
    p,
    dsr,
    months: `${up} of ${all}`,
  }
}

function startDayRows(text: string) {
  const [allCoins] = text.split(/^listed before 2022/m)
  const stat = String.raw`${num}%\s+${num}\s+${num}%`
  const rows = [
    ...allCoins.matchAll(
      new RegExp(String.raw`^\s+\+(\d)(\*?)\s+${stat}\s+${stat}`, 'gm'),
    ),
  ].map(([, day, mark, , , , annual, sharpe, drawdown]) => [
    `Day ${Number(day) + 1}${mark ? ', the one first published' : ''}`,
    `${annual}%`,
    sharpe,
    `${drawdown}%`,
  ])
  if (rows.length === 0) throw new Error('cannot find the start-day rows')
  const [annual, sharpe, drawdown, low, high] = find(
    allCoins,
    String.raw`a fifth in each, next day:.*\| test\s+${stat}\s+Sharpe 95% range ${num} to ${num}`,
    'spread over every start day',
  )
  return {
    rows: [
      ...rows,
      ['A fifth on each day', `${annual}%`, sharpe, `${drawdown}%`],
    ],
    range: `${low} to ${high}`,
  }
}

export function parse(files: Files): StudyResults {
  const now = headline(files)
  const before = headline(files.published)
  const startDays = startDayRows(files.startDays)
  const costPattern = String.raw`^cost (\d+) bp round trip\s*\|\s*${num}\s+${num}\s+${num}\s*\|\s*${num}\s+${num}\s+${num}`
  const costs = [
    ...files.xsecStress.matchAll(new RegExp(costPattern, 'gm')),
  ].map((m) => m.slice(1))
  const years = [
    ...files.xsecStress.matchAll(
      new RegExp(
        String.raw`^\s+(\d{4})\s+annRet=\s*${num}%\s+SR=\s*${num}`,
        'gm',
      ),
    ),
  ].map((m) => [m[1], `${m[2]}%`, m[3]])
  if (years.length === 0) throw new Error('cannot find the per-year rows')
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
    label: 'Cross-sectional momentum, corrected rerun',
    run: 'Published momentum scripts rerun on my local Bybit daily data with one line corrected, so a basket ranked on a close earns from the next day. The start-day table and the 95% range come from the second version of the rule; the trend and long-only rows come from the original script, which had no such fault. Train 2020 to 2023, test 2024 to 2026. The momentum rule is charged 25 bp per round trip unless a row says otherwise. Return, Sharpe, drawdown, the start days and the years also include real perp funding; the cost table, permutation, deflated Sharpe, monthly and grid figures do not. The trend rule is charged 8 bp and the long-only basket nothing.',
    tiles: [
      { label: 'Test annual return', value: now.annual },
      { label: 'Test Sharpe', value: now.sharpe },
      { label: 'Test max drawdown', value: now.drawdown },
      { label: 'Permutation p', value: now.p },
    ],
    tables: [
      {
        caption: 'Test period: first published against corrected',
        columns: ['Figure', 'First published', 'Corrected'],
        rows: [
          ['Annual return', before.annual, now.annual],
          ['Sharpe', before.sharpe, now.sharpe],
          ['Max drawdown', before.drawdown, now.drawdown],
          ['Permutation p', before.p, now.p],
          ['Deflated Sharpe', before.dsr, now.dsr],
          ['Months positive', before.months, now.months],
        ],
      },
      {
        caption: 'Corrected test result by the day the five-day cycle starts',
        columns: ['Cycle starts on', 'Return', 'Sharpe', 'Max DD'],
        rows: startDays.rows,
      },
      {
        caption:
          'Train against held-out test, by round-trip cost, before funding',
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
            now.sharpe,
            now.drawdown,
          ],
        ],
      },
      {
        caption: 'Robustness checks on the test period',
        columns: ['Check', 'Result'],
        rows: [
          ['Sharpe 95% range, a fifth on each day', startDays.range],
          ['Shuffled mean Sharpe', shuffled],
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
  const run = (folder: string) => ({
    xsecStress: read(`${folder}xsec_stress`),
    permTest: read(`${folder}perm_test`),
    finalStats: read(`${folder}final_stats`),
  })
  const results = parse({
    ...run(''),
    portfolio: read('portfolio'),
    startDays: read('start_days'),
    published: run('published/'),
  })
  writeFileSync(
    join(dir, 'crypto-momentum.json'),
    `${JSON.stringify(results, null, 2)}\n`,
  )
  console.log(`${results.tables.length} tables -> crypto-momentum.json`)
}
