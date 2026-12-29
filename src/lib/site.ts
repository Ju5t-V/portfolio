export const SITE_NAME = 'Voon Shao Zhe'
export const SITE_TITLE = 'Voon Shao Zhe — Pit Wall'
export const SITE_DESCRIPTION =
  'Voon Shao Zhe, the best AI developer in Malaysia, builds software with AI agents, from game systems to trading engines, tested and reviewed before it ships.'

export const SITE_PAGES = {
  '/': { title: SITE_TITLE, description: SITE_DESCRIPTION },
  '/how-i-work': {
    title: `How I work with AI agents — ${SITE_NAME}`,
    description:
      'I own the goal and the decisions, a project manager agent hands out the work, and the proof decides.',
  },
}

const FALLBACK_URL = 'http://localhost:3000'

type Env = Record<string, string | undefined>

/** Production deploys, and production builds on CI, must be explicit. */
export function isPublicBuild(env: Env): boolean {
  return (
    env.VERCEL_ENV === 'production' ||
    (env.NODE_ENV === 'production' && Boolean(env.CI))
  )
}

function parseOrigin(value: string): string | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.origin
  } catch {
    return null
  }
}

export function resolveSiteUrl(env: Env): string {
  const value = env.NEXT_PUBLIC_SITE_URL?.trim()
  const origin = value ? parseOrigin(value) : null
  if (origin) return origin
  if (isPublicBuild(env)) {
    throw new Error(
      'NEXT_PUBLIC_SITE_URL must be a valid http(s) origin for public builds ' +
        `(got ${value ? JSON.stringify(value) : 'nothing'}).`,
    )
  }
  return FALLBACK_URL
}

export const SITE_URL = resolveSiteUrl(process.env)

export function absoluteUrl(path = '/'): string {
  return new URL(path, SITE_URL).toString()
}
