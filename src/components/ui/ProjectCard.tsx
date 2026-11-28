import Link from 'next/link'
import type { Project } from '@/content/schema'
import { Chip } from './Chip'
import { LightStrip } from './LightStrip'
import { PBMark } from './PBMark'
import { StatusChip } from './StatusChip'

type ProjectCardProps = {
  project: Pick<
    Project,
    'title' | 'status' | 'problem' | 'stack' | 'results' | 'personalBest'
  >
  href?: string
  active?: boolean
}

export function ProjectCard({
  project,
  href,
  active = false,
}: ProjectCardProps) {
  const { title, status, problem, stack, results, personalBest } = project
  const [result] = results

  return (
    <article className="ui-project-row">
      <LightStrip active={active} />
      <div className="ui-project-main">
        <div className="ui-project-heading">
          <h3>{title}</h3>
          <StatusChip status={status} />
          {personalBest && <PBMark />}
        </div>
        <p className="ui-project-problem">{problem}</p>
        {stack.length > 0 && (
          <ul aria-label="Tech stack" className="ui-project-stack" role="list">
            {Array.from(new Set(stack), (item) => (
              <li key={item}>
                <Chip>{item}</Chip>
              </li>
            ))}
          </ul>
        )}
        {result && <p className="ui-project-result">{result}</p>}
      </div>
      {href && (
        <Link
          href={href}
          className="ui-project-link"
          aria-label={`Case study for ${title}`}
        >
          Case study <span aria-hidden="true">→</span>
        </Link>
      )}
    </article>
  )
}
