import { memo, useId, type ReactNode } from 'react'
import type { ThemeId } from '../lib/themes'

/** Theme illustrations, drawn from seeded curves so they stay sharp at any size and weigh nothing. */

const W = 1600
const H = 1000

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const close = (points: [number, number][]) =>
  `M0 ${H}` + points.map(([x, y]) => `L${x.toFixed(0)} ${y.toFixed(1)}`).join('') + `L${W} ${H}Z`

/** Rolling hills and dunes: a few slow waves added together. */
function hills(seed: number, y: number, height: number, waves = 2) {
  const r = random(seed)
  const parts = [1, 2, 3].map((n) => ({ f: waves * n * (0.8 + r() * 0.4), p: r() * 6.28, a: 1 / n ** 1.6 }))
  return close(
    Array.from({ length: 81 }, (_, i) => {
      const u = i / 80
      return [u * W, y - height * parts.reduce((s, w) => s + w.a * Math.sin(u * w.f * 6.28 + w.p), 0) * 0.6]
    }),
  )
}

/** Jagged ridgelines: split a line in half again and again, nudging each midpoint. */
function peaks(seed: number, y: number, height: number, summits: number[]) {
  const r = random(seed)
  let pts: [number, number][] = [[0, y], ...summits.flatMap((s, i): [number, number][] => {
    const next = summits[i + 1]
    const top: [number, number] = [s * W, y - height * (0.72 + r() * 0.28)]
    return next === undefined ? [top] : [top, [((s + next) / 2) * W, y - height * r() * 0.35]]
  }), [W, y]]
  let nudge = height * 0.13
  for (let step = 0; step < 5; step++) {
    pts = pts.flatMap((p, i): [number, number][] => {
      const q = pts[i + 1]
      return q ? [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + (r() - 0.5) * nudge]] : [p]
    })
    nudge *= 0.52
  }
  return close(pts)
}

/** Forest canopy: overlapping flat-bottomed crowns along a line. */
function canopy(seed: number, y: number, size: number) {
  const r = random(seed)
  let d = `M0 ${H}V${y}`
  for (let x = 0; x < W; ) {
    const w = size * (0.7 + r() * 0.9)
    const lift = size * (r() * 0.7)
    d += `L${x.toFixed(0)} ${(y - lift).toFixed(0)}a${(w / 2).toFixed(0)} ${(w * 0.36).toFixed(0)} 0 0 1 ${w.toFixed(0)} 0`
    x += w * 0.86
  }
  return d + `V${H}Z`
}

function palm(x: number, y: number, s: number) {
  const fronds = [-165, -140, -112, -68, -40, -15].map((deg) => {
    const a = (deg * Math.PI) / 180
    const [ex, ey] = [x + Math.cos(a) * s, y + Math.sin(a) * s * 0.62 + s * 0.26]
    const [cx, cy] = [x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.85]
    return `M${x} ${y}Q${cx} ${cy} ${ex} ${ey}Q${cx} ${cy + s * 0.2} ${x} ${y}`
  })
  return `M${x - s * 0.04} ${H}L${x - s * 0.02} ${y}h${s * 0.04}L${x + s * 0.06} ${H}Z${fronds.join('')}`
}

const stars = (() => {
  const r = random(7)
  return Array.from({ length: 130 }, () => ({ x: r() * W, y: r() ** 1.4 * 560, s: 0.7 + r() * 1.3, o: 0.25 + r() * 0.7 }))
})()

const ripples = (() => {
  const r = random(11)
  return Array.from({ length: 95 }, () => {
    const depth = r() ** 0.8
    const w = 40 + depth * 260 * (0.5 + r())
    return { x: r() * (W + 200) - 100, y: 432 + depth * 560, w, h: 1 + depth * 5, light: r() > 0.45, o: 0.12 + r() * 0.2 }
  })
})()

const SKY: Record<ThemeId, [string, string, string]> = {
  sunset: ['#fbe6c0', '#f6cdb4', '#dfa3a4'],
  midnight: ['#0e1320', '#1b2440', '#3d4d7a'],
  jungle: ['#dde8c9', '#d3e0c0', '#bdd0ac'],
  desert: ['#f3c9a0', '#f6d8b6', '#f3d9b8'],
  ocean: ['#dfe9ee', '#e9f1f1', '#c9e6e5'],
  alpine: ['#c3d3e6', '#d5e0ed', '#ecf1f7'],
}

const SCENE: Record<ThemeId, (id: string) => ReactNode> = {
  sunset: (id) => (
    <>
      <circle cx="1090" cy="430" r="330" fill={`url(#${id}-glow)`} />
      <circle cx="1090" cy="430" r="86" fill="#fff6df" />
      <path d={hills(3, 560, 60, 1.6)} fill="#c99aa9" />
      <path d={hills(14, 635, 70, 1.3)} fill="#ad7c93" />
      <path d={hills(25, 715, 62, 1.7)} fill="#8c5f7a" />
      <path d="M1052 742C980 768 1200 792 1080 832S700 880 800 1000H1240C1130 910 1310 862 1262 822S1040 768 1052 742Z" fill="#e8b9b4" />
      <path d={hills(37, 850, 74, 0.8)} fill="#6c475f" />
      <path d={hills(52, 935, 50, 1.2)} fill="#4e3748" />
    </>
  ),
  midnight: (id) => (
    <>
      {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#e5eaf7" opacity={s.o} />)}
      <circle cx="1000" cy="545" r="210" fill={`url(#${id}-glow)`} />
      <path d="M1012 508a38 38 0 1 0 14 66a44 44 0 0 1-14-66Z" fill="#f3f5fd" />
      <path d={peaks(4, 740, 250, [0.12, 0.34, 0.58, 0.86])} fill="#2f3d66" />
      <path d={peaks(9, 830, 380, [0.2, 0.47, 0.76])} fill="#212c4d" />
      <path d={peaks(21, 930, 270, [0.06, 0.3, 0.64, 0.93])} fill="#161e36" />
      <path d={hills(6, 965, 26, 2)} fill="#0e1424" />
    </>
  ),
  jungle: () => (
    <>
      <circle cx="420" cy="300" r="70" fill="#eff4dd" />
      <path d={hills(8, 500, 60, 1.4)} fill="#c0d2ae" />
      <path d={canopy(2, 610, 120)} fill="#a5bd95" />
      <path d={palm(300, 520, 120) + palm(1220, 500, 135)} fill="#8fab80" />
      <path d={canopy(5, 710, 150)} fill="#86a379" />
      <path d={palm(720, 625, 150) + palm(1440, 640, 130)} fill="#668a62" />
      <path d={canopy(12, 815, 180)} fill="#5f805d" />
      <path d={palm(130, 735, 175) + palm(1040, 755, 165)} fill="#42624c" />
      <path d={canopy(19, 925, 210)} fill="#3b5945" />
    </>
  ),
  desert: (id) => (
    <>
      <circle cx="480" cy="300" r="300" fill={`url(#${id}-glow)`} />
      <circle cx="480" cy="300" r="62" fill="#fff3dc" />
      <path d={hills(5, 560, 46, 1.2)} fill="#deb084" />
      <path d="M0 690C330 660 560 540 800 520C930 600 1250 690 1600 640V1000H0Z" fill="#d09a6c" />
      <path d="M800 520C760 610 900 700 760 1000H1600V640C1250 690 930 600 800 520Z" fill="#b97f57" />
      <path d="M0 800C250 700 420 680 560 668C640 740 1050 850 1600 790V1000H0Z" fill="#bf8459" />
      <path d="M560 668C500 760 700 820 520 1000H1600V790C1050 850 640 740 560 668Z" fill="#a36a49" />
      <path d="M0 930C400 900 800 850 1130 840C1240 880 1440 910 1600 900V1000H0Z" fill="#8d5b41" />
      <path d="M1130 840C1100 890 1220 930 1150 1000H1600V900C1440 910 1240 880 1130 840Z" fill="#744a37" />
    </>
  ),
  ocean: (id) => (
    <>
      <circle cx="800" cy="400" r="420" fill={`url(#${id}-glow)`} />
      <rect y="424" width={W} height="576" fill={`url(#${id}-sea)`} />
      {ripples.map((w, i) => (
        <ellipse key={i} cx={w.x} cy={w.y} rx={w.w} ry={w.h} fill={w.light ? '#e6f7f4' : '#24596b'} opacity={w.o} />
      ))}
    </>
  ),
  alpine: () => (
    <>
      <path d={peaks(3, 640, 300, [0.1, 0.36, 0.66, 0.92])} fill="#b9cade" />
      <path d={hills(17, 640, 26, 2)} fill="#e6edf5" opacity=".75" />
      <path d={peaks(16, 780, 330, [0.22, 0.52, 0.8])} fill="#97adc7" />
      <path d={hills(23, 770, 34, 1.6)} fill="#dfe8f2" opacity=".8" />
      <path d={hills(31, 850, 52, 1.1)} fill="#c5d3e3" />
      <path d={hills(44, 925, 46, 0.9)} fill="#f3f6fa" />
    </>
  ),
}

const GLOW: Partial<Record<ThemeId, string>> = { sunset: '#fff1d2', midnight: '#8ea0dc', desert: '#fff0d6', ocean: '#ffffff' }

export const Landscape = memo(function Landscape({ theme }: { theme: ThemeId }) {
  const id = useId()
  return (
    <svg className="landscape" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x2="0" y2="1">
          {SKY[theme].map((c, i) => <stop key={i} offset={i * 0.32} stopColor={c} />)}
        </linearGradient>
        <linearGradient id={`${id}-sea`} x2="0" y2="1">
          <stop stopColor="#c5e6e3" />
          <stop offset=".35" stopColor="#7dbdbf" />
          <stop offset="1" stopColor="#3b7186" />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop stopColor={GLOW[theme]} stopOpacity=".6" />
          <stop offset="1" stopColor={GLOW[theme]} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      {SCENE[theme](id)}
    </svg>
  )
})
