import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { collectConfirmFlags, isGateActive, type ConfirmFlag } from './confirm'

const MDX_CONFIRM = /<Confirm\b[^>]*>([\s\S]*?)<\/Confirm>|<Confirm\b[^>]*\/>/g
const DRAFT_FLAG = /className=["']home-flag["']/
const BARE_CONFIRM_NOTE = /<ConfirmNote\b(?![^>]*\bkey=)/

function listFiles(dir: string, ext: string): string[] {
  try {
    return readdirSync(dir)
      .filter((name) => name.endsWith(ext))
      .sort()
  } catch {
    return []
  }
}

/** Every `<Confirm>` block in the case-study MDX files. */
export function scanMdxFlags(dir: string): ConfirmFlag[] {
  return listFiles(dir, '.mdx').flatMap((file) => {
    const text = readFileSync(join(dir, file), 'utf8')
    return Array.from(text.matchAll(MDX_CONFIRM), (m) => ({
      source: `mdx:${file}`,
      note: (m[1] ?? '').trim() || 'Confirm',
    }))
  })
}

/**
 * Hand-written flags in section components: the hero "Draft" tag and bare
 * `<ConfirmNote />` placeholders (S4). Data-driven notes use `key=` and are
 * already covered by the typed content.
 */
export function scanSourceFlags(dir: string): ConfirmFlag[] {
  return listFiles(dir, '.tsx').flatMap((file) => {
    if (file === 'ConfirmNote.tsx') return []
    const lines = readFileSync(join(dir, file), 'utf8').split('\n')
    return lines.flatMap((line, i) => {
      const source = `source:${file}:${i + 1}`
      if (DRAFT_FLAG.test(line)) {
        return [{ source, note: 'Draft flag in markup' }]
      }
      if (BARE_CONFIRM_NOTE.test(line)) {
        return [{ source, note: 'Placeholder <ConfirmNote />' }]
      }
      return []
    })
  })
}

export interface GateDirs {
  mdx: string
  sections: string
}

export function collectAllFlags(dirs: GateDirs): ConfirmFlag[] {
  return [
    ...collectConfirmFlags(),
    ...scanMdxFlags(dirs.mdx),
    ...scanSourceFlags(dirs.sections),
  ]
}

export interface GateResult {
  active: boolean
  blocked: boolean
  flags: ConfirmFlag[]
}

/** Pure decision: the gate blocks only when active and flags remain. */
export function evaluateGate(
  flags: ConfirmFlag[],
  env: Record<string, string | undefined>,
): GateResult {
  const active = isGateActive(env)
  return { active, blocked: active && flags.length > 0, flags }
}

export function defaultGateDirs(root: string): GateDirs {
  return {
    mdx: join(root, 'src/content/work'),
    sections: join(root, 'src/components/sections'),
  }
}

/** Throws when the gate is active and unresolved flags remain. */
export function assertGate(
  root: string,
  env: Record<string, string | undefined>,
): GateResult {
  const result = evaluateGate(collectAllFlags(defaultGateDirs(root)), env)
  if (result.blocked) {
    const list = result.flags.map((f) => `  [${f.source}] ${f.note}`).join('\n')
    throw new Error(
      `Confirm gate active: ${result.flags.length} unresolved flag(s).\n${list}`,
    )
  }
  return result
}
