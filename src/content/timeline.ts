import { profile } from './profile'
import { timelineEntrySchema, type TimelineEntry } from './schema'

const { degree, cgpa } = profile.education

const raw: TimelineEntry[] = [
  {
    id: 'uthm',
    title: 'UTHM',
    detail: cgpa ? `${degree} · CGPA ${cgpa}` : degree,
  },
  {
    id: 'fyp',
    title: 'Final year project and journal article',
    detail:
      'Coding Survival: final-year report and a journal article written for AITCS.',
  },
  {
    id: 'celestica',
    title: 'Celestica Kulim',
    detail: 'Industrial training, IT department, Infrastructure IT.',
    period: '20 Jul 2026 – 15 Jan 2027',
  },
  {
    id: 'now',
    title: 'Now',
    detail: 'Infrastructure IT intern at Celestica; final year CS at UTHM.',
  },
]

export const timeline: readonly TimelineEntry[] = raw.map((e) =>
  timelineEntrySchema.parse(e),
)
