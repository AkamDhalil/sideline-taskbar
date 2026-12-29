/**
 * A theme is five palette colors, a few readable tones derived from them, and an illustration.
 * Components never name a theme: they only read the CSS variables set by applyTheme.
 */
export interface Theme {
  id: ThemeId
  name: string
  blurb: string
  dark?: boolean
  /** Lightest to darkest (Midnight runs darkest to lightest). */
  palette: [string, string, string, string, string]
  card: string
  ink: string
  muted: string
  accent: string
  onAccent: string
}
export type ThemeId = 'sunset' | 'midnight' | 'jungle' | 'desert' | 'ocean' | 'alpine'

export const THEMES: Theme[] = [
  {
    id: 'alpine', name: 'Alpine', blurb: 'Snowy peaks and icy blue',
    palette: ['#f3f8fd', '#d3e3f3', '#a4c0d7', '#6f8fae', '#2c4159'],
    card: '#ffffff', ink: '#263a50', muted: '#4a6078', accent: '#3f668f', onAccent: '#ffffff',
  },
  {
    id: 'ocean', name: 'Ocean', blurb: 'Rolling turquoise and seafoam',
    palette: ['#eff9f4', '#c8e4d7', '#7db8b0', '#2e8e85', '#164650'],
    card: '#ffffff', ink: '#143d47', muted: '#3d6068', accent: '#1b6d6a', onAccent: '#ffffff',
  },
  {
    id: 'jungle', name: 'Jungle', blurb: 'Misty rainforest greens',
    palette: ['#f3f5e8', '#ccd4b1', '#93ab78', '#4d7550', '#21382a'],
    card: '#fdfefa', ink: '#21382a', muted: '#4a604f', accent: '#3b6744', onAccent: '#ffffff',
  },
  {
    id: 'desert', name: 'Desert', blurb: 'Golden dunes and burnt orange',
    palette: ['#fdf3e7', '#f9d7b3', '#e6a35c', '#c9632e', '#5a2f1a'],
    card: '#fffdfa', ink: '#4d2b1b', muted: '#744d38', accent: '#a0461c', onAccent: '#ffffff',
  },
  {
    id: 'sunset', name: 'Sunset', blurb: 'Peach skies over a winding river',
    palette: ['#fff2ea', '#fdc5a4', '#f59a7c', '#a9667f', '#4b2c3f'],
    card: '#fffdfc', ink: '#4b2c3f', muted: '#74505f', accent: '#96455a', onAccent: '#ffffff',
  },
  {
    id: 'midnight', name: 'Midnight', blurb: 'Indigo hills under a crescent moon', dark: true,
    palette: ['#13163a', '#232754', '#4a4a86', '#b9abf2', '#ebe8fb'],
    card: '#232754', ink: '#ebe8fb', muted: '#bab8dd', accent: '#b9abf2', onAccent: '#13163a',
  },
]

const KEY = 'sideline.theme'
export const themeById = (id: string | null) => THEMES.find((t) => t.id === id)

export function savedTheme(): Theme {
  let id: string | null = null
  try {
    id = localStorage.getItem(KEY)
  } catch {
    // Storage can be blocked. The default theme still works.
  }
  const systemDark = matchMedia('(prefers-color-scheme: dark)').matches
  return themeById(id) ?? themeById(systemDark ? 'midnight' : 'alpine')!
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  const vars: Record<string, string> = {
    '--base': theme.palette[0],
    '--wash': theme.palette[1],
    '--card': theme.card,
    '--ink': theme.ink,
    '--muted': theme.muted,
    '--accent': theme.accent,
    '--on-accent': theme.onAccent,
  }
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value)
  root.dataset.mode = theme.dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.palette[0])
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme.id)
  } catch {
    // Not saved. The choice still applies until the page closes.
  }
}
