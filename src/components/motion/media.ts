export const motionMedia = {
  desktop: '(min-width: 64rem)',
  mobile: '(width < 64rem)',
  reduce: '(prefers-reduced-motion: reduce)',
} as const

export const fullMotion = '(prefers-reduced-motion: no-preference)'
export const motionPreference = { full: fullMotion, reduce: motionMedia.reduce }
