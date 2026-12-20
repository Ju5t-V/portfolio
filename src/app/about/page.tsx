import type { Metadata } from 'next'
import { HomeMotion } from '@/components/motion/HomeMotion'
import { AiWorkflow } from '@/components/sections/AiWorkflow'
import { Contact } from '@/components/sections/Contact'
import { Hero } from '@/components/sections/Hero'
import { Lab } from '@/components/sections/Lab'
import { Now } from '@/components/sections/Now'
import { SelectedWork } from '@/components/sections/SelectedWork'
import { Timeline } from '@/components/sections/Timeline'
import { SITE_NAME, absoluteUrl } from '@/lib/site'
import '../home.css'

export const metadata: Metadata = {
  title: `About — ${SITE_NAME}`,
  alternates: { canonical: absoluteUrl('/about') },
}

export default function About() {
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
