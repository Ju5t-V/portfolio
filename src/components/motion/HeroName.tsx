'use client'

import { useRef } from 'react'
import { dur, ease } from '@/lib/motion'
import { fullMotion } from './media'
import { useMotion } from './useMotion'

const finalWidth = "'wdth' 110"
const letterStagger = 0.03

export function HeroName({ name }: { name: string }) {
  const heading = useRef<HTMLHeadingElement>(null)

  useMotion(heading, ({ gsap }, element) => {
    const media = gsap.matchMedia()

    media.add(fullMotion, () => {
      const words = element.querySelectorAll('[data-hero-word]')
      const letters = element.querySelectorAll('[data-hero-letter]')

      gsap.set(words, { fontVariationSettings: "'wdth' 62" })
      gsap.set(letters, { yPercent: 40 })
      gsap
        .timeline({ defaults: { ease: ease.out } })
        .to(words, {
          fontVariationSettings: finalWidth,
          duration: dur.scene,
          clearProps: 'fontVariationSettings',
        })
        .to(
          letters,
          {
            yPercent: 0,
            duration: dur.slow,
            stagger: letterStagger,
            clearProps: 'transform',
          },
          0,
        )
    })

    return () => media.revert()
  })

  return (
    <h1 ref={heading} className="home-name" id="hero-name" aria-label={name}>
      {name.split(' ').map((word, wordIndex) => (
        <span key={wordIndex}>
          {wordIndex > 0 && ' '}
          <span className="home-name-word" data-hero-word>
            {Array.from(word, (letter, letterIndex) => (
              <span
                className="home-name-letter"
                key={letterIndex}
                data-letter={letter}
              >
                <span data-hero-letter>{letter}</span>
              </span>
            ))}
          </span>
        </span>
      ))}
    </h1>
  )
}
