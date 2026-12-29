import { describe, expect, it } from 'vitest'
import { THEMES } from './themes'

function luminance(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string) {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe.each(THEMES)('$name', (t) => {
  it('keeps text readable (WCAG AA, 4.5 to 1)', () => {
    for (const surface of [t.card, t.palette[0]]) {
      expect(contrast(t.ink, surface)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.muted, surface)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.accent, surface)).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast(t.onAccent, t.accent)).toBeGreaterThanOrEqual(4.5)
  })
})
