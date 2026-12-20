import Image from 'next/image'
import { ViewTransition } from 'react'
import { NoSignal } from '@/components/ui/NoSignal'
import type { Project } from '@/content/schema'

type ProjectMediaProps = {
  project: Pick<Project, 'slug' | 'media'>
  eager?: boolean
}

/** Hero media for a project. The shared view-transition name lets the home board and the case study morph into each other. */
export function ProjectMedia({ project, eager = false }: ProjectMediaProps) {
  const [media] = project.media

  return (
    <ViewTransition name={`project-${project.slug}`} share="auto">
      <div className="work-media">
        {media?.src ? renderMedia(media, eager) : <NoSignal />}
      </div>
    </ViewTransition>
  )
}

function renderMedia(media: Project['media'][number], eager: boolean) {
  if (media.type === 'embed') {
    return (
      <iframe
        src={media.src}
        title={media.alt}
        loading={eager ? 'eager' : 'lazy'}
        sandbox="allow-scripts allow-same-origin"
      />
    )
  }
  if (media.type === 'video') {
    return (
      <video
        src={media.src}
        poster={media.poster}
        aria-label={media.alt}
        controls
        muted
        playsInline
      />
    )
  }
  return (
    <Image
      src={media.src}
      alt={media.alt}
      fill
      sizes="(min-width: 80rem) 80rem, 100vw"
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : 'auto'}
      unoptimized={media.type === 'gif'}
    />
  )
}
