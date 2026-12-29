import { labItemSchema, type LabItem } from './schema'

const raw: LabItem[] = [
  {
    slug: 'mcp-integrations',
    title: 'MCP integrations',
    summary:
      'Claude connected to Blender, MT5 and Fusion 360, e.g. bilingual signage modelled in Blender via MCP.',
  },
  {
    slug: 'hero-sains',
    title: 'HERO SAINS',
    summary: 'Flutter app for SULAM 2.0 at SK Seri Telok, solo project.',
  },
  {
    slug: 'dct-watermarking',
    title: 'DCT watermarking (QIM)',
    summary: 'Multimedia security coursework.',
    status: 'coursework',
  },
  {
    slug: 'unity-vr-quest-3',
    title: 'Unity VR on Meta Quest 3',
    summary: 'Built with the XR Interaction Toolkit, group project.',
  },
  {
    slug: 'obd2-tool',
    title: 'OBD2 tool',
    summary: 'Raspberry Pi + ELM327 + python-OBD.',
    status: 'shipped',
  },
  {
    slug: 'homelab-nas',
    title: 'Homelab NAS',
    summary:
      'NAS built from a second-hand office PC; CI/CD and a media server next.',
    status: 'in-progress',
  },
  {
    slug: 'karting-lap-tracker',
    title: 'Karting lap tracker',
    summary: 'Android lap tracker.',
    status: 'design',
  },
  {
    slug: 'screen-mirror',
    title: 'Screen mirror',
    summary:
      'Windows tool in Rust and Direct3D 11 that shows a live, flipped copy of a monitor, so it reads correctly in a real mirror. 11 unit and 2 screen tests pass; delay, refresh rate and unplugging a monitor are not tested yet.',
    status: 'in-progress',
  },
  {
    slug: 'vesa-mount-plate',
    title: 'VESA mount plate',
    summary:
      'A 240 × 182 mm adapter plate for a monitor arm, for my own desk. Designed and strength-checked by calculation; not printed yet.',
    status: 'design',
  },
]

export const lab: readonly LabItem[] = raw.map((i) => labItemSchema.parse(i))
