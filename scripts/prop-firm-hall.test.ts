import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import study from '../src/content/studies/prop-firm-research.json'
import { rooms, withHall } from './prop-firm-hall'

const page = readFileSync(
  join(process.cwd(), 'prototype/prop-firm-research.html'),
  'utf8',
)

const numbers = (text: string) =>
  (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) =>
    Number(n.replace(/,/g, '')),
  )

describe('the prop firm page', () => {
  it('is the page its figures generate', () => {
    expect(withHall(page, study)).toBe(page)
  })

  it('changes when a figure changes', () => {
    const payout = study.payout.map((p) => ({ ...p, cases: p.cases + 1 }))
    expect(withHall(page, { ...study, payout })).not.toBe(page)
  })

  it('fails when a marker is missing', () => {
    expect(() => withHall(page.replace('<!--hall-->', ''), study)).toThrow()
  })

  it('walks 96 rules down to 2, and fails when the gates do not add up', () => {
    const all = rooms(study)
    expect(all.map((r) => r.length)).toEqual([96, 88, 15, 3, 2])
    expect(all.flat().filter((r) => r.stopped)).toHaveLength(94)
    const gates = study.gates.map((g) => ({ ...g, stopped: 1 }))
    expect(() => rooms({ ...study, gates })).toThrow()
  })

  it('sends every mark on from its own spot', () => {
    rooms(study).forEach((room, k) => {
      expect(room.every((r) => r.path.length === k)).toBe(true)
      if (k)
        expect(new Set(room.map((r) => r.path[k - 1])).size).toBe(room.length)
    })
  })

  it('puts the hand-written figures in the right places', () => {
    const { staleContract: c, failedGate: f, bondClock: b, payoutBar } = study
    const plain = page.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')
    for (const line of [
      `only passing: ${c.passBefore}%`,
      `it passed ${c.passAfter}% and broke ${c.brokeAfter}%`,
      `${c.helpedBefore2025} of the ${study.payout[2].cases} cases did help`,
      `an index of ${c.indexBefore.toLocaleString('en-US')} when it stood at ${c.indexAfter.toLocaleString('en-US')}`,
      `${f.got} of ${f.years} years passed my own check. It needed ${f.needed}.`,
      `${f.newPassed} of ${f.newChecks} parts passed`,
      `one fund passed on ${b.fundA} of ${b.days} days. The other passed on ${b.fundB} of ${b.days}`,
      `within ${payoutBar.days} days in ${payoutBar.bestShare2025}%`,
    ])
      expect(plain).toContain(line)
  })

  it('has no number in its words that the figures do not hold', () => {
    const known = new Set([
      ...numbers(JSON.stringify(study)),
      ...rooms(study).map((r) => r.length),
    ])
    const words = page
      .slice(page.indexOf('id="hero-title"'), page.indexOf('exit__prompt'))
      .replace(/<p class="line">.*?<\/p>/g, '')
      .replace(/<svg[\s\S]*?<\/svg>/g, '')
      .replace(/<[^>]+>/g, ' ')
    const loose = numbers(words).filter((n) => !known.has(n))
    expect([...new Set(loose)].filter((n) => n !== 5)).toEqual([])
  })
})
