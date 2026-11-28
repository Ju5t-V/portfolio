import { z } from 'zod'

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'kebab-case slug')
const confirm = z.array(z.string().min(1)).optional()

export const projectStatusSchema = z.enum([
  'shipped',
  'in-progress',
  'design',
  'experiment',
])

export const mediaSchema = z.object({
  type: z.enum(['image', 'video', 'gif']),
  // Empty string = asset still pending from V (must carry a confirm flag).
  src: z.string(),
  alt: z.string().min(1),
  poster: z.string().optional(),
})

export const projectSchema = z.object({
  slug,
  title: z.string().min(1),
  tagline: z.string().min(1),
  status: projectStatusSchema,
  year: z.number().int().optional(),
  role: z.string().min(1).optional(),
  stack: z.array(z.string().min(1)),
  problem: z.string().min(1),
  built: z.array(z.string().min(1)),
  results: z.array(z.string().min(1)),
  links: z.object({
    repo: z.url().optional(),
    demo: z.url().optional(),
    video: z.url().optional(),
    paper: z.url().optional(),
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

export const socialLinkSchema = z.object({
  id: z.enum(['email', 'github', 'linkedin', 'cv']),
  label: z.string().min(1),
  // "#" = placeholder until V supplies the real value.
  url: z.string().min(1),
  confirm,
})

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
  url: z.url(),
  verified: z.boolean(),
})

export type Project = z.infer<typeof projectSchema>
export type LabItem = z.infer<typeof labItemSchema>
export type Profile = z.infer<typeof profileSchema>
export type SocialLink = z.infer<typeof socialLinkSchema>
export type TimelineEntry = z.infer<typeof timelineEntrySchema>
export type S4Link = z.infer<typeof s4LinkSchema>
