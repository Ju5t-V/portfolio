import { profile } from '../content/profile'
import type { Project } from '../content/schema'
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from './site'

const JOB_TITLE = 'Computer Science student and Infrastructure IT intern'

const PERSON_ID = `${SITE_URL}/#person`

const sameAs = profile.socials
  .filter((s) => /^https?:/.test(s.url))
  .map((s) => s.url)

export const personJsonLd = {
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

export function projectJsonLd(project: Project) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: project.title,
    description: project.tagline,
    url: absoluteUrl(`/work/${project.slug}`),
    keywords: project.stack.join(', '),
    author: { '@id': PERSON_ID },
  }
}

export function jsonLdText(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export function workMeta(project: Project) {
  return {
    title: `${project.title} — ${SITE_NAME}`,
    description: project.tagline,
    url: absoluteUrl(`/work/${project.slug}`),
  }
}

export const ogImage = { path: '/opengraph-image', width: 1200, height: 630 }
