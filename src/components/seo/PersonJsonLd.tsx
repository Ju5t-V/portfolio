import { profile } from '@/content/profile'
import { SITE_URL } from '@/lib/site'

// A factual title, not a marketing one.
const JOB_TITLE = 'Computer Science student and Infrastructure IT intern'

const sameAs = profile.socials
  .filter((s) => /^https?:\/\//.test(s.url))
  .map((s) => s.url)

const data = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: profile.name,
  url: SITE_URL,
  jobTitle: JOB_TITLE,
  alumniOf: {
    '@type': 'CollegeOrUniversity',
    name: profile.education.institution,
  },
  sameAs,
}

export function PersonJsonLd() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  )
}
