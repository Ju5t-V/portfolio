import { lab } from './lab'
import { profile } from './profile'
import { projects } from './projects'
import { timeline } from './timeline'

export interface ConfirmFlag {
  source: string
  note: string
}

interface Flagged {
  confirm?: string[]
}

function flags(source: string, item: Flagged): ConfirmFlag[] {
  return (item.confirm ?? []).map((note) => ({ source, note }))
}

export function collectConfirmFlags(): ConfirmFlag[] {
  return [
    ...projects.flatMap((p) => flags(`project:${p.slug}`, p)),
    ...lab.flatMap((i) => flags(`lab:${i.slug}`, i)),
    ...flags('profile', profile),
    ...profile.socials.flatMap((s) => flags(`social:${s.id}`, s)),
    ...timeline.flatMap((e) => flags(`timeline:${e.id}`, e)),
  ]
}

export function isGateActive(env: Record<string, string | undefined>): boolean {
  return env.CONFIRM_GATE === '1' || env.VERCEL_ENV === 'production'
}
