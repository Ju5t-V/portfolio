import { ImageResponse } from 'next/og'
import { SITE_NAME } from '@/lib/site'

export const alt = `${SITE_NAME} — portfolio`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const RED = '#ff514b'
const MUTED = '#8c8c8c'

export default function OpengraphImage() {
  const dots = Array.from({ length: 12 }, (_, i) => i)
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: '#0a0a0a',
        color: '#ededed',
        padding: 72,
        fontFamily: 'monospace',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          color: RED,
          fontSize: 28,
          letterSpacing: 4,
        }}
      >
        <div
          style={{ width: 20, height: 20, borderRadius: 10, background: RED }}
        />
        PIT WALL / LIVE
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ fontSize: 112, lineHeight: 1, fontWeight: 700 }}>
          {SITE_NAME}
        </div>
        <div style={{ fontSize: 32, color: MUTED, letterSpacing: 2 }}>
          COMPUTER SCIENCE STUDENT AND INFRASTRUCTURE IT INTERN
        </div>
      </div>
      <div style={{ display: 'flex', gap: 20 }}>
        {dots.map((i) => (
          <div
            key={i}
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              background: i < 3 ? RED : '#2a2a2a',
            }}
          />
        ))}
      </div>
    </div>,
    size,
  )
}
