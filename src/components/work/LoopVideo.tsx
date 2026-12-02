'use client'

import { useEffect, useRef } from 'react'

type LoopVideoProps = {
  label: string
  poster: string
  webm: string
  mp4: string
  width: number
  height: number
}

export function LoopVideo({
  label,
  poster,
  webm,
  mp4,
  width,
  height,
}: LoopVideoProps) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !calm.matches) {
        void video.play().catch(() => {})
      } else {
        video.pause()
      }
    })
    watcher.observe(video)
    return () => watcher.disconnect()
  }, [])

  return (
    <video
      ref={ref}
      aria-label={label}
      poster={poster}
      width={width}
      height={height}
      controls
      muted
      playsInline
      loop
      preload="none"
    >
      <source src={mp4} type="video/mp4" />
      <source src={webm} type="video/webm" />
    </video>
  )
}
