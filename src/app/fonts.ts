import { Archivo, Doto, IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google'

const archivo = Archivo({
  variable: '--face-archivo',
  weight: 'variable',
  axes: ['wdth'],
  subsets: ['latin'],
  display: 'swap',
  preload: true,
})

const doto = Doto({
  variable: '--face-doto',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
})

const plexSans = IBM_Plex_Sans({
  variable: '--face-plex-sans',
  weight: ['400', '500'],
  subsets: ['latin'],
  display: 'swap',
  preload: true,
})

const plexMono = IBM_Plex_Mono({
  variable: '--face-plex-mono',
  weight: ['400', '500'],
  subsets: ['latin'],
  display: 'swap',
  preload: false,
})

export const fontVariables = [
  archivo.variable,
  doto.variable,
  plexSans.variable,
  plexMono.variable,
].join(' ')
