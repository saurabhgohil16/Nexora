/**
 * Five looks. Each one sets every variable the stylesheet reads: the wallpaper (a base colour and three soft
 * lights the glass floats over), the glass itself, ink, and the chart colours.
 */
export type LookId = 'aurora' | 'daylight' | 'sunset' | 'lagoon' | 'graphite'

export interface Look {
  id: LookId
  label: string
  tone: 'light' | 'dark'
  base: string
  lights: [string, string, string]
  /** Glass fill, rim and shadow strength. */
  glass: string
  glassStrong: string
  rim: string
  edge: string
  shadow: string
  ink: string
  ink2: string
  ink3: string
  line: string
  well: string
  accent: string
  accent2: string
  accent3: string
  accent4: string
  up: string
  down: string
}

export const LOOKS: Look[] = [
  {
    id: 'aurora',
    label: 'Aurora',
    tone: 'dark',
    base: '#070A18',
    lights: ['#5B4BFF', '#13B8D6', '#D9468F'],
    glass: 'rgba(22, 26, 52, 0.42)',
    glassStrong: 'rgba(16, 19, 40, 0.58)',
    rim: 'rgba(255, 255, 255, 0.12)',
    edge: 'rgba(255, 255, 255, 0.22)',
    shadow: 'rgba(2, 3, 14, 0.55)',
    ink: '#F4F5FF',
    ink2: 'rgba(228, 231, 255, 0.66)',
    ink3: 'rgba(228, 231, 255, 0.40)',
    line: 'rgba(255, 255, 255, 0.08)',
    well: 'rgba(255, 255, 255, 0.06)',
    accent: '#8C7DFF',
    accent2: '#3DD6F0',
    accent3: '#FF6FB1',
    accent4: '#FFC25C',
    up: '#34D399',
    down: '#FF5A6E',
  },
  {
    id: 'daylight',
    label: 'Daylight',
    tone: 'light',
    base: '#E9EEF9',
    lights: ['#9FB4FF', '#FFC2DD', '#9BE3F2'],
    glass: 'rgba(255, 255, 255, 0.52)',
    glassStrong: 'rgba(255, 255, 255, 0.68)',
    rim: 'rgba(255, 255, 255, 0.85)',
    edge: 'rgba(255, 255, 255, 1)',
    shadow: 'rgba(40, 52, 110, 0.16)',
    ink: '#0D1226',
    ink2: 'rgba(13, 18, 38, 0.62)',
    ink3: 'rgba(13, 18, 38, 0.40)',
    line: 'rgba(13, 18, 38, 0.07)',
    well: 'rgba(13, 18, 38, 0.05)',
    accent: '#4F46E5',
    accent2: '#0EA5E9',
    accent3: '#EC4899',
    accent4: '#F59E0B',
    up: '#16A34A',
    down: '#E11D48',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    tone: 'dark',
    base: '#130A0F',
    lights: ['#FF6A3D', '#C2337A', '#6D3CE0'],
    glass: 'rgba(44, 20, 30, 0.42)',
    glassStrong: 'rgba(34, 15, 24, 0.6)',
    rim: 'rgba(255, 228, 214, 0.13)',
    edge: 'rgba(255, 228, 214, 0.24)',
    shadow: 'rgba(10, 2, 6, 0.55)',
    ink: '#FFF4EE',
    ink2: 'rgba(255, 236, 226, 0.66)',
    ink3: 'rgba(255, 236, 226, 0.40)',
    line: 'rgba(255, 236, 226, 0.08)',
    well: 'rgba(255, 236, 226, 0.06)',
    accent: '#FF8A4C',
    accent2: '#FFC163',
    accent3: '#FF5C9A',
    accent4: '#B48CFF',
    up: '#4ADE80',
    down: '#FF4D5E',
  },
  {
    id: 'lagoon',
    label: 'Lagoon',
    tone: 'light',
    base: '#E4F2F1',
    lights: ['#7EE3D0', '#9CC9FF', '#E7F59A'],
    glass: 'rgba(255, 255, 255, 0.5)',
    glassStrong: 'rgba(255, 255, 255, 0.66)',
    rim: 'rgba(255, 255, 255, 0.85)',
    edge: 'rgba(255, 255, 255, 1)',
    shadow: 'rgba(18, 74, 70, 0.15)',
    ink: '#08201E',
    ink2: 'rgba(8, 32, 30, 0.62)',
    ink3: 'rgba(8, 32, 30, 0.40)',
    line: 'rgba(8, 32, 30, 0.07)',
    well: 'rgba(8, 32, 30, 0.05)',
    accent: '#0E8F82',
    accent2: '#2F7CF6',
    accent3: '#E2683C',
    accent4: '#9A62F0',
    up: '#15A34A',
    down: '#DC2F45',
  },
  {
    id: 'graphite',
    label: 'Graphite',
    tone: 'dark',
    base: '#0A0B0D',
    lights: ['#2B3A55', '#1F4FA8', '#3A3F48'],
    glass: 'rgba(38, 40, 46, 0.42)',
    glassStrong: 'rgba(28, 30, 35, 0.62)',
    rim: 'rgba(255, 255, 255, 0.10)',
    edge: 'rgba(255, 255, 255, 0.2)',
    shadow: 'rgba(0, 0, 0, 0.6)',
    ink: '#F5F5F7',
    ink2: 'rgba(235, 235, 245, 0.62)',
    ink3: 'rgba(235, 235, 245, 0.38)',
    line: 'rgba(255, 255, 255, 0.07)',
    well: 'rgba(255, 255, 255, 0.06)',
    accent: '#0A84FF',
    accent2: '#64D2FF',
    accent3: '#BF5AF2',
    accent4: '#FFD60A',
    up: '#30D158',
    down: '#FF453A',
  },
]

export const lookById = (id: string | undefined) => LOOKS.find((l) => l.id === id) ?? LOOKS[0]

/** The look as CSS variables on the root. */
export function lookVars(l: Look): Record<string, string> {
  return {
    '--ga-base': l.base,
    '--ga-l1': l.lights[0],
    '--ga-l2': l.lights[1],
    '--ga-l3': l.lights[2],
    '--ga-glass': l.glass,
    '--ga-glass-strong': l.glassStrong,
    '--ga-rim': l.rim,
    '--ga-edge': l.edge,
    '--ga-shadow': l.shadow,
    '--ga-ink': l.ink,
    '--ga-ink2': l.ink2,
    '--ga-ink3': l.ink3,
    '--ga-line': l.line,
    '--ga-well': l.well,
    '--ga-accent': l.accent,
    '--ga-accent2': l.accent2,
    '--ga-accent3': l.accent3,
    '--ga-accent4': l.accent4,
    '--ga-up': l.up,
    '--ga-down': l.down,
  }
}
