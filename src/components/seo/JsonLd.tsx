import { profile } from '@/content/profile'
import type { Project } from '@/content/schema'
import { SITE_DESCRIPTION, SITE_URL, absoluteUrl } from '@/lib/site'

// A factual title, not a marketing one.
const JOB_TITLE = 'Computer Science student and Infrastructure IT intern'

export const PERSON_ID = `${SITE_URL}/#person`

const sameAs = profile.socials
  .filter((s) => /^https?:\/\//.test(s.url))
  .map((s) => s.url)

const person = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': PERSON_ID,
  name: profile.name,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  jobTitle: JOB_TITLE,
  homeLocation: { '@type': 'Country', name: 'Malaysia' },
  alumniOf: {
    '@type': 'CollegeOrUniversity',
    name: profile.education.institution,
  },
  knowsAbout: profile.skills,
  sameAs,
}

function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  )
}

export function PersonJsonLd() {
  return <JsonLd data={person} />
}

export function ProjectJsonLd({ project }: { project: Project }) {
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@type': 'CreativeWork',
        name: project.title,
        description: project.tagline,
        url: absoluteUrl(`/work/${project.slug}`),
        keywords: project.stack.join(', '),
        author: { '@id': PERSON_ID },
      }}
    />
  )
}
