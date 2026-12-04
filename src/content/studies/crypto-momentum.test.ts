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
}
const mdx = readFileSync(
  join(__dirname, '..', 'work', 'crypto-momentum.mdx'),
  'utf8',
)
const card = JSON.stringify(projects.find((p) => p.slug === 'crypto-momentum'))
const values = studyFigures(results)

const sample = {
  xsecStress: [
    'cost 25 bp round trip               |    57.4   2.81   14.5 |    52.9   2.18   13.4',
    'cost 25bp + funding                 |    58.2   2.85   14.3 |    52.8   2.18   13.5',
    '    2021  annRet=   31.9%  SR= 1.66',
    '    2022  annRet=  -10.6%  SR=-0.50',
  ].join('\n'),
  permTest: [
    '   n configs=54  median=1.08  mean=1.18',
    '   fraction with test SR>1.0: 54%   >1.5: 28%   >0: 96%',
    '   shuffled: mean=-0.98  sd=0.58  max=+0.78  (n=60)',
    '   permutation p-value = 0.0164',
  ].join('\n'),
  finalStats: [
    '  DSR = 0.5722',
    '  monthly consistency on test: 25/32 months positive (78%)',
    '  best month +25.4%   worst month -11.2%',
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
      { label: 'Test annual return', value: '52.8%' },
      { label: 'Test Sharpe', value: '2.18' },
      { label: 'Test max drawdown', value: '13.5%' },
      { label: 'Permutation p', value: '0.0164' },
    ])
    expect(out.tables.map((t) => t.rows)).toEqual([
      [['25 bp', '57.4%', '2.81', '14.5%', '52.9%', '2.18', '13.4%']],
      [
        ['2021', '31.9%', '1.66'],
        ['2022', '-10.6%', '-0.50'],
      ],
      [
        ['Two-sided trend and volatility rule, 20-day hold', '0.08', '41.7%'],
        ['Equal-weight long-only basket', '0.05', '79.6%'],
        ['Dollar-neutral momentum, 25 bp + funding', '2.18', '13.5%'],
      ],
      [
        ['Permutation p', '0.0164'],
        ['Shuffled mean Sharpe', '-0.98'],
        ['Deflated Sharpe', '0.5722'],
        ['Months positive', '25 of 32'],
        ['Best month', '+25.4%'],
        ['Worst month', '-11.2%'],
        ['Configs with positive test Sharpe', '96%'],
        ['Median test Sharpe over the grid', '1.08'],
      ],
    ])
  })

  it('refuses stdout it cannot read', () => {
    expect(() => parse({ ...sample, permTest: '' })).toThrow()
  })
})
