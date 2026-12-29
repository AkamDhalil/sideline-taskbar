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
    id: 'alpine', name: 'Alpine', blurb: 'Snow, mist and mountain blue',
    palette: ['#f5f7fa', '#dfe5ec', '#adbcce', '#687d97', '#38455a'],
    card: '#ffffff', ink: '#2b3648', muted: '#56647a', accent: '#50678a', onAccent: '#ffffff',
  },
  {
    id: 'ocean', name: 'Ocean', blurb: 'Seafoam, turquoise and marine blue',
    palette: ['#eff8f8', '#cbe3e4', '#88bbbe', '#4b7b91', '#2d4557'],
    card: '#ffffff', ink: '#233848', muted: '#4c6675', accent: '#35687f', onAccent: '#ffffff',
  },
  {
    id: 'jungle', name: 'Jungle', blurb: 'Lush greens and botanical tones',
    palette: ['#ebf0e6', '#ccd8c1', '#819978', '#42624c', '#223c2e'],
    card: '#fcfdfa', ink: '#223c2e', muted: '#50665a', accent: '#42624c', onAccent: '#ffffff',
  },
  {
    id: 'desert', name: 'Desert', blurb: 'Sandstone, terracotta and warm neutrals',
    palette: ['#f8f0e2', '#e4d3b3', '#cda57b', '#ac7253', '#5c4637'],
    card: '#fffdf9', ink: '#4a372b', muted: '#745c4b', accent: '#95583a', onAccent: '#ffffff',
  },
  {
    id: 'sunset', name: 'Sunset', blurb: 'Dusty pink, amber and warm cream',
    palette: ['#fdf1e7', '#f2dacb', '#dc9e88', '#b37686', '#4e3748'],
    card: '#fffdfb', ink: '#4e3748', muted: '#7a5f70', accent: '#93526a', onAccent: '#ffffff',
  },
  {
    id: 'midnight', name: 'Midnight', blurb: 'Deep navy, moonlight and soft blue', dark: true,
    palette: ['#131826', '#21293e', '#394764', '#9faee3', '#e5eaf7'],
    card: '#232c42', ink: '#e5eaf7', muted: '#a8b3cf', accent: '#9faee3', onAccent: '#131826',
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
