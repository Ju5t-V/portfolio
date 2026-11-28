import { HeroName } from '@/components/motion/HeroName'
import { HeroReadout } from '@/components/motion/HeroReadout'
import { Button } from '@/components/ui/Button'
import { Readout } from '@/components/ui/Readout'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { profile } from '@/content/profile'
import { timeline } from '@/content/timeline'
import '@/styles/hero-motion.css'

export function Hero() {
  const current = timeline.find(({ id }) => id === 'now')
  const cv = profile.socials.find(({ id }) => id === 'cv')
  const cvHref = cv?.url && cv.url !== '#' ? cv.url : '#contact'

  return (
    <section
      id="hero"
      className="home-section home-hero"
      aria-labelledby="hero-name"
    >
      <HeroName name={profile.name} />
      <SectionHeader sector="Hero">
        <span className="sr-only">Introduction</span>
      </SectionHeader>
      <div className="home-hero-details">
        <div className="home-hero-copy">
          <p className="home-intro">
            CS graduate-to-be building software with AI, from game systems to
            trading engines. <span className="home-flag">Draft</span>
          </p>
          <nav aria-label="Portfolio actions" className="home-actions">
            <Button href="#work">View work</Button>
            <Button
              href={cvHref}
              variant="secondary"
              download={cvHref === '#contact' ? undefined : true}
            >
              Download CV
            </Button>
            <Button href="#contact" variant="secondary">
              Contact
            </Button>
          </nav>
        </div>
        {current?.detail && (
          <Readout label="Now" variant="mono">
            <HeroReadout>{current.detail}</HeroReadout>
          </Readout>
        )}
      </div>
    </section>
  )
}
