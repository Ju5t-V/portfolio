import { timelineEntrySchema, type TimelineEntry } from './schema'

const raw: TimelineEntry[] = [
  {
    id: 'uthm',
    title: 'UTHM',
    detail: 'BSc Computer Science (Multimedia Computing)',
  },
  {
    id: 'fyp',
    title: 'Final year project and journal article',
    detail: 'Coding Survival: report and journal article for AITCS.',
    confirm: ['publication wording'],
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
