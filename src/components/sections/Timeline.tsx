import { TimelineMotion } from '@/components/motion/TimelineMotion'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { timeline } from '@/content/timeline'
import { ConfirmNote } from './ConfirmNote'

export function Timeline() {
  return (
    <section
      id="timeline"
      className="home-section"
      aria-labelledby="timeline-title"
    >
      <SectionHeader sector="S5 — Timeline" id="timeline-title">
        Timeline
      </SectionHeader>
      <TimelineMotion>
        {timeline.map(({ id, title, detail, period, confirm }) => (
          <li key={id}>
            <span className="home-timeline-dot" aria-hidden="true" />
            <h3>{title}</h3>
            {period && <p className="home-timeline-period">{period}</p>}
            {detail && <p>{detail}</p>}
            {confirm?.map((note) => (
              <ConfirmNote key={note}>{note}</ConfirmNote>
            ))}
          </li>
        ))}
      </TimelineMotion>
    </section>
  )
}
