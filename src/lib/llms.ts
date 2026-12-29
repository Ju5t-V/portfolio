import { principles } from '../content/principles'
import { profile } from '../content/profile'
import { projects } from '../content/projects'
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_PAGES,
  SITE_URL,
  absoluteUrl,
} from './site'

export function buildLlmsTxt(): string {
  const { education, internship, certifications, socials } = profile
  const github = socials.find(({ id }) => id === 'github')
  const featured = projects.filter((p) => p.featured)
  return [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_DESCRIPTION}`,
    '',
    `${education.degree} student at ${education.institution}, Malaysia (${education.stage.toLowerCase()}). ` +
      `Infrastructure IT intern at ${internship.company}, ${internship.location}. ` +
      `Certified: ${certifications.join(', ')}.`,
    '',
    '## How I build with AI',
    '',
    ...principles.map(({ text }) => `- ${text}`),
    `- [How I work with AI agents](${absoluteUrl('/how-i-work')}): ${SITE_PAGES['/how-i-work'].description}`,
    '',
    '## Projects',
    '',
    ...featured.map(
      (p) =>
        `- [${p.title}](${absoluteUrl(`/work/${p.slug}`)}): ${p.tagline} Stack: ${p.stack.join(', ')}.`,
    ),
    '',
    '## Links',
    '',
    `- [Portfolio](${SITE_URL})`,
    `- [GitHub](${github?.url})`,
    '',
  ].join('\n')
}
