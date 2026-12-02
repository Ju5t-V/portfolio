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
            CS graduate-to-be building software with AI agents, from game
            systems to trading engines, tested and reviewed before it ships.
          </p>
          <nav aria-label="Portfolio actions" className="home-actions">
            <Button href="#work">View work</Button>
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
