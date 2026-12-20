import type { Project } from '@/content/schema'
import { jsonLdText, personJsonLd, projectJsonLd } from '@/lib/seo'

function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLdText(data) }}
    />
  )
}

export function PersonJsonLd() {
  return <JsonLd data={personJsonLd} />
}

export function ProjectJsonLd({ project }: { project: Project }) {
  return <JsonLd data={projectJsonLd(project)} />
}
