import { emailAddress as parseEmail } from '../../content/email'
import { profile } from '../../content/profile'
import { projects } from '../../content/projects'

const commands = [
  ['help', 'List commands'],
  ['whoami', 'Show the profile'],
  ['projects', 'List project titles and slugs'],
  ['open <slug>', 'Open a case study'],
  ['contact', 'Find the contact details'],
  ['socials', 'List social profiles'],
  ['clear', 'Clear the terminal'],
  ['sudo hire-v', 'Start an email'],
] as const

const email = profile.socials.find(({ id }) => id === 'email')?.url
const emailAddress = parseEmail(email)

export type TerminalLine = { text: string; href?: string }

type Result =
  | { lines: readonly TerminalLine[]; mailto?: string }
  | { navigate: string }
  | { clear: true }

const print = (...lines: string[]): Result => ({
  lines: lines.map((text) => ({ text })),
})

export function runCommand(command: string): Result {
  const normalized = command.trim().toLowerCase().replace(/\s+/g, ' ')

  switch (normalized) {
    case 'help':
      return print(
        ...commands.map(([name, description]) => `${name} — ${description}`),
      )
    case 'whoami':
      return print(
        profile.name,
        `${profile.education.stage}, ${profile.education.degree} · ${profile.education.institution}`,
        ...(profile.education.cgpa ? [`CGPA ${profile.education.cgpa}`] : []),
      )
    case 'projects':
      return {
        lines: projects.map(({ title, slug }) => ({
          text: `${title} · ${slug}`,
          href: `/work/${slug}`,
        })),
      }
    case 'contact':
      return {
        lines: [
          emailAddress
            ? { text: emailAddress, href: email }
            : { text: 'email pending' },
          { text: 'Contact', href: '/about#contact' },
        ],
      }
    case 'socials':
      return {
        lines: profile.socials
          .filter(({ id }) => id === 'github')
          .map(({ label, url }) =>
            url === '#'
              ? { text: `${label} pending` }
              : { text: label, href: url },
          ),
      }
    case 'clear':
      return { clear: true }
    case 'sudo hire-v':
      return emailAddress
        ? {
            lines: [{ text: 'Permission granted. Opening your mail app.' }],
            mailto: email,
          }
        : print('Permission granted.', 'email pending')
    case 'open':
      return print('Usage: open <slug>')
  }

  if (normalized.startsWith('open ')) {
    const slug = normalized.slice('open '.length)
    const project = projects.find((entry) => entry.slug === slug)
    return project
      ? { navigate: `/work/${project.slug}` }
      : print(`Unknown project: ${slug}`)
  }

  return print(`Unknown command: ${command}. Type help for available commands.`)
}

export function completeCommand(value: string): string | undefined {
  const prefix = value.trimStart().toLowerCase()
  if (!prefix) return

  const options = prefix.startsWith('open ')
    ? projects.map(({ slug }) => `open ${slug}`)
    : commands.map(([name]) => (name === 'open <slug>' ? 'open ' : name))
  const matches = options.filter((option) => option.startsWith(prefix))
  if (matches.length === 1 && matches[0] !== value) return matches[0]
}
