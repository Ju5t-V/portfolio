import type { MetadataRoute } from 'next'
import { projects } from '@/content/projects'
import { absoluteUrl } from '@/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl('/'), changeFrequency: 'monthly', priority: 1 },
    { url: absoluteUrl('/about'), changeFrequency: 'monthly', priority: 0.8 },
    {
      url: absoluteUrl('/how-i-work'),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    ...projects
      .filter((p) => p.featured)
      .map((p) => ({
        url: absoluteUrl(`/work/${p.slug}`),
        changeFrequency: 'monthly' as const,
        priority: 0.7,
      })),
  ]
}
