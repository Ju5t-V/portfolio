import { createHash } from 'node:crypto'
import createMDX from '@next/mdx'
import type { NextConfig } from 'next'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import { assertGate } from './src/content/confirm-scan'
import { THEME_SCRIPT } from './src/lib/theme'

// Hash is derived from the exact string layout.tsx injects, so it can't drift.
const themeScriptHash = createHash('sha256')
  .update(THEME_SCRIPT)
  .digest('base64')

// Next's inline __next_f flight scripts can't be hashed ahead of time on this
// static site: strict `'self' + sha256(theme)` fails with CSP errors on every
// page (checked with e2e/csp.spec.ts). Browsers ignore 'unsafe-inline' when a
// hash or nonce is present, so the fallback uses 'unsafe-inline' alone, for
// script-src only. Flip this once Next supports hashes/nonces for static pages.
const INLINE_SCRIPT_FALLBACK = true

const scriptSrc = INLINE_SCRIPT_FALLBACK
  ? "script-src 'self' 'unsafe-inline'"
  : `script-src 'self' 'sha256-${themeScriptHash}'`

const csp = [
  "default-src 'self'",
  scriptSrc,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "frame-src https://pkr-uhf2w.vercel.app",
].join('; ')

const baseHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=31536000; includeSubDomains',
  },
]

// Dev needs eval and websockets, so the CSP is production only.
const securityHeaders =
  process.env.NODE_ENV === 'production'
    ? [...baseHeaders, { key: 'Content-Security-Policy', value: csp }]
    : baseHeaders

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  pageExtensions: ['ts', 'tsx', 'md', 'mdx'],
  images: { formats: ['image/avif', 'image/webp'] },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

const withMDX = createMDX({})

export default function config(phase: string): NextConfig {
  // Covers every build path, including a direct `next build` that skips prebuild.
  if (phase === PHASE_PRODUCTION_BUILD) assertGate(process.cwd(), process.env)
  return withMDX(nextConfig)
}
