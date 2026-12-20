import { NextResponse, type NextRequest } from 'next/server'
import { projects } from '@/content/projects'
import { isRebuilt } from '@/lib/rebuild'

const caseStudySlugs = new Set(
  projects.filter((p) => p.featured).map((p) => p.slug),
)

// With cacheComponents the page shell is sent before notFound() runs, so the
// status stays 200. Reject unknown slugs here, before rendering starts.
export function proxy(request: NextRequest) {
  const raw = request.nextUrl.pathname.split('/')[2] ?? ''
  let slug: string
  try {
    slug = decodeURIComponent(raw)
  } catch {
    // Malformed percent-encoding is just an unknown slug.
    return NextResponse.rewrite(new URL('/_dnf', request.url))
  }
  if (raw !== slug && isRebuilt(`/work/${slug}`)) {
    return NextResponse.redirect(new URL(`/work/${slug}`, request.url), 308)
  }
  if (caseStudySlugs.has(slug)) return NextResponse.next()
  return NextResponse.rewrite(new URL('/_dnf', request.url))
}

export const config = {
  matcher: '/work/:slug',
}
