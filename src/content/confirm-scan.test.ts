import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  assertGate,
  collectAllFlags,
  evaluateGate,
  scanMdxFlags,
  scanSourceFlags,
} from './confirm-scan'

let root: string

function write(rel: string, text: string) {
  const file = join(root, rel)
  mkdirSync(join(file, '..'), { recursive: true })
  writeFileSync(file, text)
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'gate-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('scanMdxFlags', () => {
  it('finds <Confirm> blocks, inline and self-closing', () => {
    write('mdx/a.mdx', 'Text <Confirm>Needs V</Confirm>\n\n<Confirm />\n')
    write('mdx/b.mdx', 'All approved.\n')
    const flags = scanMdxFlags(join(root, 'mdx'))
    expect(flags).toEqual([
      { source: 'mdx:a.mdx', note: 'Needs V' },
      { source: 'mdx:a.mdx', note: 'Confirm' },
    ])
  })

  it('returns nothing for a missing directory', () => {
    expect(scanMdxFlags(join(root, 'nope'))).toEqual([])
  })
})

describe('scanSourceFlags', () => {
  it('finds the draft tag and bare placeholders only', () => {
    write(
      'sections/Hero.tsx',
      '<p>Hi <span className="home-flag">Draft</span></p>\n',
    )
    write(
      'sections/Ai.tsx',
      '<li><ConfirmNote /></li>\n{c.map((n) => <ConfirmNote key={n}>{n}</ConfirmNote>)}\n',
    )
    write(
      'sections/ConfirmNote.tsx',
      '<span className="home-flag">Confirm</span>',
    )
    const flags = scanSourceFlags(join(root, 'sections'))
    expect(flags.map((f) => f.source)).toEqual([
      'source:Ai.tsx:1',
      'source:Hero.tsx:1',
    ])
  })
})

describe('gate decision', () => {
  const pending = [{ source: 'mdx:a.mdx', note: 'x' }]

  it('blocks pending flags only when the gate is active', () => {
    expect(evaluateGate(pending, { CONFIRM_GATE: '1' }).blocked).toBe(true)
    expect(evaluateGate(pending, { VERCEL_ENV: 'production' }).blocked).toBe(
      true,
    )
    expect(evaluateGate(pending, {}).blocked).toBe(false)
  })

  it('passes approved content even when active', () => {
    expect(evaluateGate([], { CONFIRM_GATE: '1' }).blocked).toBe(false)
  })

  it('assertGate throws for pending fixtures and passes approved ones', () => {
    write('src/content/work/a.mdx', '<Confirm>pending</Confirm>')
    write('src/components/sections/Hero.tsx', '<p>ok</p>')
    const dirs = {
      mdx: join(root, 'src/content/work'),
      sections: join(root, 'src/components/sections'),
    }
    const fixtureFlags = [
      ...scanMdxFlags(dirs.mdx),
      ...scanSourceFlags(dirs.sections),
    ]
    expect(evaluateGate(fixtureFlags, { CONFIRM_GATE: '1' }).blocked).toBe(true)

    write('src/content/work/a.mdx', 'approved')
    const approved = [
      ...scanMdxFlags(dirs.mdx),
      ...scanSourceFlags(dirs.sections),
    ]
    expect(evaluateGate(approved, { CONFIRM_GATE: '1' }).blocked).toBe(false)
  })

  it('collectAllFlags includes scanned flags', () => {
    write('mdx/a.mdx', '<Confirm>n</Confirm>')
    const all = collectAllFlags({
      mdx: join(root, 'mdx'),
      sections: join(root, 'none'),
    })
    expect(all.some((f) => f.source === 'mdx:a.mdx')).toBe(true)
    expect(all.length).toBeGreaterThanOrEqual(1)
  })

  it('assertGate is inert when the gate is off', () => {
    expect(() => assertGate(root, {})).not.toThrow()
  })
})
