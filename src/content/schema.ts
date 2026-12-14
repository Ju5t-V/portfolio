import { z } from 'zod'
import { emailAddress } from './email'

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'kebab-case slug')
const confirm = z.array(z.string().min(1)).optional()
/** Public links must be https: blocks javascript:, data: and plain http. */
const httpsUrl = z.url({ protocol: /^https$/ })

export const projectStatusSchema = z.enum([
  'shipped',
  'in-progress',
  'design',
  'experiment',
])

export const mediaSchema = z
  .object({
    type: z.enum(['image', 'video', 'gif', 'embed']),
    // Empty string = asset still pending from V (must carry a confirm flag).
    src: z.string(),
    alt: z.string().min(1),
    poster: z.string().optional(),
  })
  .refine((m) => m.type !== 'embed' || httpsUrl.safeParse(m.src).success, {
    message: 'embedded pages must be https',
    path: ['src'],
  })

export const projectSchema = z.object({
  slug,
  title: z.string().min(1),
  tagline: z.string().min(1),
  status: projectStatusSchema,
  period: z.string().min(1).optional(),
  role: z.string().min(1).optional(),
  stack: z.array(z.string().min(1)),
  problem: z.string().min(1),
  built: z.array(z.string().min(1)),
  results: z.array(z.string().min(1)),
  links: z.object({
    repo: httpsUrl.optional(),
    demo: httpsUrl.optional(),
    video: httpsUrl.optional(),
    paper: httpsUrl.optional(),
  }),
  media: z.array(mediaSchema),
  featured: z.boolean(),
  personalBest: z.boolean().optional(),
  confirm,
})

export const labItemSchema = z.object({
  slug,
  title: z.string().min(1),
  summary: z.string().min(1),
  status: z.enum(['shipped', 'in-progress', 'design', 'coursework']).optional(),
  confirm,
})

const PLACEHOLDER_URL = '#'

export const socialLinkSchema = z
  .object({
    id: z.enum(['email', 'github']),
    label: z.string().min(1),
    // "#" = placeholder until V supplies the real value.
    url: z.string().min(1),
    confirm,
  })
  .refine(
    ({ id, url }) =>
      id !== 'email' || url === PLACEHOLDER_URL || Boolean(emailAddress(url)),
    {
      message: 'email social must be "#" or a valid mailto: url',
      path: ['url'],
    },
  )
  .refine(
    ({ id, url }) =>
      id === 'email' ||
      url === PLACEHOLDER_URL ||
      httpsUrl.safeParse(url).success,
    { message: 'social links must be https', path: ['url'] },
  )

export const profileSchema = z.object({
  name: z.string().min(1),
  education: z.object({
    institution: z.string().min(1),
    degree: z.string().min(1),
    stage: z.string().min(1),
    cgpa: z.string().optional(),
  }),
  internship: z.object({
    company: z.string().min(1),
    location: z.string().min(1),
    department: z.string().min(1),
    start: z.string().min(1),
    end: z.string().min(1),
  }),
  certifications: z.array(z.string().min(1)),
  skills: z.array(z.string().min(1)),
  socials: z.array(socialLinkSchema),
  confirm,
})

export const timelineEntrySchema = z.object({
  id: slug,
  title: z.string().min(1),
  detail: z.string().optional(),
  period: z.string().optional(),
  confirm,
})

export const s4LinkSchema = z.object({
  label: z.string().min(1),
  url: httpsUrl,
  verified: z.boolean(),
})

const resultTable = z
  .object({
    caption: z.string().min(1),
    columns: z.array(z.string().min(1)).min(2),
    rows: z.array(z.array(z.string())).min(1),
  })
  .refine((t) => t.rows.every((row) => row.length === t.columns.length), {
    message: 'every row needs one cell per column',
  })

export const studyResultsSchema = z.object({
  label: z.string().min(1),
  run: z.string().min(1),
  tiles: z
    .array(z.object({ label: z.string().min(1), value: z.string().min(1) }))
    .min(1)
    .max(6),
  tables: z.array(resultTable),
})

export type Project = z.infer<typeof projectSchema>
export type StudyResults = z.infer<typeof studyResultsSchema>
export type LabItem = z.infer<typeof labItemSchema>
export type Profile = z.infer<typeof profileSchema>
export type SocialLink = z.infer<typeof socialLinkSchema>
export type TimelineEntry = z.infer<typeof timelineEntrySchema>
export type S4Link = z.infer<typeof s4LinkSchema>
