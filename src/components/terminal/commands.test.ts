import { describe, expect, it } from 'vitest'
import { runCommand } from './commands'

const MAILTO = 'mailto:jerry.voonsz@gmail.com'
const ADDRESS = 'jerry.voonsz@gmail.com'

function texts(command: string): string[] {
  const result = runCommand(command)
  return 'lines' in result ? result.lines.map(({ text }) => text) : []
}

describe('runCommand', () => {
  it('treats cv as an unknown command', () => {
    expect(texts('cv')[0]).toMatch(/^Unknown command: cv/)
  })

  it('does not list cv in help', () => {
    const help = texts('help')
    expect(help.length).toBeGreaterThan(0)
    expect(help.some((line) => /^cv\b|\bCV\b/.test(line))).toBe(false)
  })

  it('contact shows the real address and mailto link', () => {
    const result = runCommand('contact')
    expect('lines' in result && result.lines[0]).toEqual({
      text: ADDRESS,
      href: MAILTO,
    })
  })

  it('whoami shows the CGPA', () => {
    expect(texts('whoami').join('\n')).toContain('CGPA 3.65')
  })

  it('sudo hire-v opens the real mailto', () => {
    const result = runCommand('sudo hire-v')
    expect('mailto' in result && result.mailto).toBe(MAILTO)
  })
})
