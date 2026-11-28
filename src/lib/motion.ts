// Seconds. Keep the CSS equivalents in src/styles/tokens.css in sync.
export const dur = {
  instant: 0.12,
  fast: 0.2,
  base: 0.32,
  slow: 0.6,
  scene: 0.9,
} as const

export const ease = {
  out: 'expo.out',
  inOut: 'power3.inOut',
  snap: 'back.out(1.4)', // Small UI only.
} as const

// Limit is the maximum total delay across a group.
export const stagger = { min: 0.04, max: 0.06, limit: 0.4 } as const
