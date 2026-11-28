import { CountUpResult } from '@/components/motion/CountUpResult'
import { TimingBoard } from '@/components/motion/TimingBoard'
import { Chip } from '@/components/ui/Chip'
import { PBMark } from '@/components/ui/PBMark'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { StatusChip } from '@/components/ui/StatusChip'
import { ProjectMedia } from '@/components/work/ProjectMedia'
import { projects } from '@/content/projects'
import type { Project } from '@/content/schema'
import '@/styles/board-motion.css'

const featured = projects.filter(({ featured }) => featured)

function WorkRow({ project }: { project: Project }) {
  const [result] = project.results

  return (
    <div className="ui-project-main">
      <div className="ui-project-heading">
        <h3>{project.title}</h3>
        <StatusChip status={project.status} />
        {project.personalBest && <PBMark />}
      </div>
      <p className="ui-project-problem">{project.tagline}</p>
      {project.stack.length > 0 && (
        <ul aria-label="Tech stack" className="ui-project-stack" role="list">
          {Array.from(new Set(project.stack), (item) => (
            <li key={item}>
              <Chip>{item}</Chip>
            </li>
          ))}
        </ul>
      )}
      {result && <CountUpResult slug={project.slug} result={result} />}
    </div>
  )
}

export function SelectedWork() {
  return (
    <section id="work" className="home-section" aria-labelledby="work-title">
      <SectionHeader sector="S2 — Selected work" id="work-title">
        Selected work
      </SectionHeader>
      <TimingBoard
        rows={featured.map((project) => ({
          slug: project.slug,
          title: project.title,
          body: <WorkRow project={project} />,
          media: <ProjectMedia project={project} />,
        }))}
      />
    </section>
  )
}
