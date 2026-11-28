import { LabGrid } from '@/components/motion/LabGrid'
import { Chip } from '@/components/ui/Chip'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { StatusChip } from '@/components/ui/StatusChip'
import { lab } from '@/content/lab'
import { ConfirmNote } from './ConfirmNote'

export function Lab() {
  return (
    <section id="lab" className="home-section" aria-labelledby="lab-title">
      <SectionHeader sector="S3 — Lab" id="lab-title">
        Lab
      </SectionHeader>
      <LabGrid>
        {lab.map(({ slug, title, summary, status, confirm }) => (
          <li key={slug}>
            <h3>{title}</h3>
            <p>{summary}</p>
            {status === 'coursework' ? (
              <Chip>Coursework</Chip>
            ) : (
              status && <StatusChip status={status} />
            )}
            {confirm?.map((note) => (
              <ConfirmNote key={note}>{note}</ConfirmNote>
            ))}
          </li>
        ))}
      </LabGrid>
    </section>
  )
}
