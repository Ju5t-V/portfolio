import { HomeMotion } from '@/components/motion/HomeMotion'
import { AiWorkflow } from '@/components/sections/AiWorkflow'
import { Contact } from '@/components/sections/Contact'
import { Hero } from '@/components/sections/Hero'
import { Lab } from '@/components/sections/Lab'
import { Now } from '@/components/sections/Now'
import { SelectedWork } from '@/components/sections/SelectedWork'
import { Timeline } from '@/components/sections/Timeline'
import './home.css'

export default function Home() {
  return (
    <HomeMotion>
      <Hero />
      <Now />
      <SelectedWork />
      <Lab />
      <AiWorkflow />
      <Timeline />
      <Contact />
    </HomeMotion>
  )
}
