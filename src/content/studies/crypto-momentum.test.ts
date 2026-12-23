import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from '../../../scripts/studies/crypto-momentum'
import { studyResultsSchema } from '../schema'
import { numberedClaim, studyFigures, typedFigures } from '../figures-guard'
import { projects } from '../projects'
import results from './crypto-momentum.json'

const source = (name: string) =>
  readFileSync(join(__dirname, 'crypto-momentum-source', `${name}.txt`), 'utf8')
const files = {
  xsecStress: source('xsec_stress'),
  permTest: source('perm_test'),
  finalStats: source('final_stats'),
  portfolio: source('portfolio'),
  startDays: source('start_days'),
  published: {
    xsecStress: source('published/xsec_stress'),
    permTest: source('published/perm_test'),
    finalStats: source('published/final_stats'),
  },
}
const mdx = readFileSync(
  join(__dirname, '..', 'work', 'crypto-momentum.mdx'),
  'utf8',
)
const card = JSON.stringify(projects.find((p) => p.slug === 'crypto-momentum'))
const values = studyFigures(results)

const corrected = {
  xsecStress: [
    'cost 25 bp round trip              |    18.9   0.98   21.2 |    -0.9  -0.04   30.6',
    'cost 25bp + funding                |    19.8   1.02   20.9 |    -0.8  -0.03   31.3',
    '    2021  annRet=   31.9%  SR= 1.66',
    '    2022  annRet=  -10.6%  SR=-0.50',
  ].join('\n'),
  permTest: [
    '   n configs=54  median=-0.02  mean=-0.02',
    '   fraction with test SR>1.0: 0%   >1.5: 0%   >0: 46%',
    '   shuffled: mean=-0.99  sd=0.62  max=+0.84  (n=60)',
    '   permutation p-value = 0.0656',
  ].join('\n'),
  finalStats: [
    '  DSR = 0.0294',
    '  monthly consistency on test: 14/32 months positive (44%)',
    '  best month +14.3%   worst month -18.7%',
  ].join('\n'),
  portfolio: [
    '=== Two-sided regime rule (vol-scaled, equal risk, 20d hold) ===',
    '  TRAIN 2020-2023  days= 1097 annRet=  67.0% annVol= 58.7% Sharpe= 1.14 maxDD= 48.7% avgTurn= 7.0%/d',
    '  TEST 2024-2026   days=  965 annRet=   3.3% annVol= 39.5% Sharpe= 0.08 maxDD= 41.7% avgTurn= 9.2%/d',
    '',
    '=== BENCHMARK: equal-weight long-only basket ===',
    '  TRAIN 2020-2023  annRet=  80.2% annVol= 82.5% Sharpe= 0.97 maxDD= 83.2%',
    '  TEST 2024-2026   annRet=   3.6% annVol= 70.4% Sharpe= 0.05 maxDD= 79.6%',
  ].join('\n'),
  startDays: [
    'all coins (29), 25 bp + funding: return, Sharpe, max drawdown',
    '  +0        74.8%  2.95  14.1%          11.2%  0.45  23.2%      18.2%  0.86  16.0%',
    '  +1*       52.8%  2.18  13.5%          -0.8% -0.03  31.3%      19.8%  1.02  20.9%',
    '  a fifth in each, same day: train   58.5%  3.28   8.1% | test   71.1%  3.50   8.9%  Sharpe 95% range 2.57 to 4.43',
    '  a fifth in each, next day: train   15.1%  0.85  16.3% | test    9.7%  0.45  19.2%  Sharpe 95% range -0.52 to 1.44',
    'listed before 2022 (22), 25 bp + funding: return, Sharpe, max drawdown',
    '  +0        69.5%  2.55  16.4%           5.7%  0.21  30.0%      17.0%  0.84  14.2%',
  ].join('\n'),
}
const sample = {
  ...corrected,
  published: {
    xsecStress:
      'cost 25bp + funding                 |    58.2   2.85   14.3 |    52.8   2.18   13.5',
    permTest: corrected.permTest.replace('0.0656', '0.0164'),
    finalStats: corrected.finalStats
      .replace('0.0294', '0.5722')
      .replace('14/32', '25/32'),
  },
}

describe('crypto momentum study', () => {
  it('the data file is exactly a fresh parse of the committed stdout', () => {
    expect(parse(files)).toEqual(results)
  })

  it('passes the study results schema', () => {
    expect(studyResultsSchema.safeParse(results).success).toBe(true)
  })

  it('types no result figure or numbered claim into prose', () => {
    for (const text of [mdx, card]) {
      expect(typedFigures(text, values)).toEqual([])
      expect(text).not.toMatch(numberedClaim)
    }
  })

  it('parses the stdout of the scripts', () => {
    const out = parse(sample)
    expect(out.tiles).toEqual([
      { label: 'Test annual return', value: '-0.8%' },
      { label: 'Test Sharpe', value: '-0.03' },
      { label: 'Test max drawdown', value: '31.3%' },
      { label: 'Permutation p', value: '0.0656' },
    ])
    expect(out.tables.map((t) => t.rows)).toEqual([
      [
        ['Annual return', '52.8%', '-0.8%'],
        ['Sharpe', '2.18', '-0.03'],
        ['Max drawdown', '13.5%', '31.3%'],
        ['Permutation p', '0.0164', '0.0656'],
        ['Deflated Sharpe', '0.5722', '0.0294'],
        ['Months positive', '25 of 32', '14 of 32'],
      ],
      [
        ['Day 1', '11.2%', '0.45', '23.2%'],
        ['Day 2, the one first published', '-0.8%', '-0.03', '31.3%'],
        ['A fifth on each day', '9.7%', '0.45', '19.2%'],
      ],
      [['25 bp', '18.9%', '0.98', '21.2%', '-0.9%', '-0.04', '30.6%']],
      [
        ['2021', '31.9%', '1.66'],
        ['2022', '-10.6%', '-0.50'],
      ],
      [
        ['Two-sided trend and volatility rule, 20-day hold', '0.08', '41.7%'],
        ['Equal-weight long-only basket', '0.05', '79.6%'],
        ['Dollar-neutral momentum, 25 bp + funding', '-0.03', '31.3%'],
      ],
      [
        ['Sharpe 95% range, a fifth on each day', '-0.52 to 1.44'],
        ['Shuffled mean Sharpe', '-0.99'],
        ['Best month', '+14.3%'],
        ['Worst month', '-18.7%'],
        ['Configs with positive test Sharpe', '46%'],
        ['Median test Sharpe over the grid', '-0.02'],
      ],
    ])
  })

  it('shows a first-published figure only beside its correction', () => {
    const [comparison, ...rest] = results.tables
    expect(rest.slice(0, 2).map((t) => t.rows.length)).toEqual([6, 5])
    expect(comparison.columns).toEqual([
      'Figure',
      'First published',
      'Corrected',
    ])
    const shown = JSON.stringify([results.tiles, rest])
    for (const old of ['52.8%', '2.18', '13.5%', '0.0164', '0.5722']) {
      expect(shown).not.toContain(old)
    }
  })

  it('says on the page that the first figures were wrong', () => {
    expect(mdx).toContain('## Correction')
    expect(mdx).not.toMatch(/committed Bybit|10%|unlock/)
  })

  it('refuses stdout it cannot read', () => {
    expect(() => parse({ ...sample, permTest: '' })).toThrow()
  })
})
