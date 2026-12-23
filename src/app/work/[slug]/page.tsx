import type { Metadata } from 'next'
import type { ComponentType } from 'react'
import { notFound } from 'next/navigation'
import { ProjectJsonLd } from '@/components/seo/JsonLd'
import { Chip } from '@/components/ui/Chip'
import { PBMark } from '@/components/ui/PBMark'
import { StatusChip } from '@/components/ui/StatusChip'
import { ProjectMedia } from '@/components/work/ProjectMedia'
import { projects } from '@/content/projects'
import { isRebuilt } from '@/lib/rebuild'
import { ogImage, workMeta } from '@/lib/seo'
import { absoluteUrl } from '@/lib/site'

const caseStudies = projects.filter(
  (p) => p.featured && !isRebuilt(`/work/${p.slug}`),
)

const buildNeedsOneSlug = [{ slug: 'not-a-project' }]

export function generateStaticParams() {
  const params = caseStudies.map(({ slug }) => ({ slug }))
  return params.length ? params : buildNeedsOneSlug
}

function findProject(slug: string) {
  return caseStudies.find((p) => p.slug === slug)
}

export async function generateMetadata({
  params,
}: PageProps<'/work/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const project = findProject(slug)
  if (!project) return {}
  const { title, description, url } = workMeta(project)
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: 'article',
      // The root opengraph-image is not inherited once openGraph is set here.
      images: [
        {
          url: absoluteUrl(ogImage.path),
          width: ogImage.width,
          height: ogImage.height,
        },
      ],
    },
  }
}

async function loadBody(slug: string) {
  try {
    const mod = await import(`@/content/work/${slug}.mdx`)
    return mod.default as ComponentType
  } catch {
    // The case study for this project is not written yet.
    return null
  }
}

const linkLabels = {
  repo: 'Repository',
  demo: 'Live demo',
  video: 'Video',
  paper: 'Paper',
} as const

export default async function WorkPage({ params }: PageProps<'/work/[slug]'>) {
  const { slug } = await params
  const project = findProject(slug)
  if (!project) notFound()

  const Body = await loadBody(slug)
  if (!Body) notFound()
  const links = Object.entries(project.links).filter(
    (entry): entry is [keyof typeof linkLabels, string] => Boolean(entry[1]),
  )

  return (
    <article className="work-page">
      <header className="work-header">
        <div className="work-meta">
          <StatusChip status={project.status} />
          {project.period && <Chip>{project.period}</Chip>}
          {project.personalBest && <PBMark />}
        </div>
        <h1 className="work-title">{project.title}</h1>
        <p className="work-tagline">{project.tagline}</p>
        <ul aria-label="Tech stack" className="work-stack" role="list">
          {project.stack.map((item) => (
            <li key={item}>
              <Chip>{item}</Chip>
            </li>
          ))}
        </ul>
      </header>
      <ProjectMedia project={project} eager />
      <div className="work-body">
        <Body />
      </div>
      <footer className="work-footer">
        {links.length > 0 && (
          <ul className="work-links" role="list">
            {links.map(([key, href]) => (
              <li key={key}>
                <a className="work-link" href={href}>
                  {linkLabels[key]} <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        <a className="work-link" href="/#work">
          ← Selected work
        </a>
      </footer>
      <ProjectJsonLd project={project} />
    </article>
  )
}
