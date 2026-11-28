import { describe, expect, it } from 'vitest'
import { isGateActive } from './confirm'
import { lab } from './lab'
import { profile } from './profile'
import { projects } from './projects'
import { projectSchema, profileSchema, s4LinkSchema } from './schema'
import { s4Links } from './s4-links'
import { timeline } from './timeline'

describe('content schema', () => {
  it('loads validated content', () => {
    expect(projects).toHaveLength(5)
    expect(lab.length).toBeGreaterThan(0)
    expect(timeline.length).toBeGreaterThan(0)
    expect(profile.socials.find((s) => s.id === 'github')?.url).toBe(
      'https://github.com/Ju5t-V',
    )
    expect(s4Links.length).toBeGreaterThan(0)
    expect(s4Links.every((l) => l.verified)).toBe(true)
  })

  it('has exactly one personal best, which is featured', () => {
    const pb = projects.filter((p) => p.personalBest)
    expect(pb).toHaveLength(1)
    expect(pb[0].featured).toBe(true)
  })

  it('has unique slugs', () => {
    for (const list of [projects, lab]) {
      const slugs = list.map((i) => i.slug)
      expect(new Set(slugs).size).toBe(slugs.length)
    }
  })

  it('rejects invalid data', () => {
    expect(
      projectSchema.safeParse({ ...projects[0], status: 'done' }).success,
    ).toBe(false)
    expect(
      projectSchema.safeParse({ ...projects[0], slug: 'Bad Slug' }).success,
    ).toBe(false)
    expect(
      projectSchema.safeParse({ ...projects[0], links: { repo: 'nope' } })
        .success,
    ).toBe(false)
    expect(profileSchema.safeParse({}).success).toBe(false)
    expect(
      s4LinkSchema.safeParse({ label: 'x', url: 'https://a.b' }).success,
    ).toBe(false)
  })

  it('accepts every status', () => {
    for (const status of ['shipped', 'in-progress', 'design', 'experiment']) {
      expect(projectSchema.safeParse({ ...projects[0], status }).success).toBe(
        true,
      )
    }
  })
})

describe('confirm gate', () => {
  it('is active only with CONFIRM_GATE=1 or production', () => {
    expect(isGateActive({})).toBe(false)
    expect(isGateActive({ CONFIRM_GATE: '0' })).toBe(false)
    expect(isGateActive({ CONFIRM_GATE: '1' })).toBe(true)
    expect(isGateActive({ VERCEL_ENV: 'production' })).toBe(true)
    expect(isGateActive({ VERCEL_ENV: 'preview' })).toBe(false)
  })
})
