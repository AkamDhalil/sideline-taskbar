import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { PET } from '../lib/pets'
import type { ThemeId } from '../lib/themes'
import type { Status, Task } from '../lib/types'
import { reducedMotion } from '../lib/useFlip'

type Act = 'idle' | 'walk' | 'held' | 'sleep' | 'cheer'
interface Pose {
  act: Act
  x: number
  left: boolean
  /** Walk time in ms. */
  time: number
}

const SIZE = 56 // matches --pet in styles.css
const SPEED = 34 // px per second
const SLEEP_AFTER = 45_000
const CHEER = 1500

/** Watches a spot in the layout. The spot keeps its size with or without the pet in it, so this can't flicker. */
export function usePetFits() {
  const [fits, setFits] = useState(false)
  const spot = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const measure = () => setFits(el.clientWidth >= SIZE)
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    measure()
    return () => {
      watch.disconnect()
      setFits(false)
    }
  }, [])
  return [spot, fits] as const
}

/**
 * A companion that lives in an empty stretch of the top bar. The lane is an ordinary flex item, so it only
 * ever gets space nothing else is using. It clips the pet, and hides it when there isn't room to stand.
 */
export function Pet({ theme, tasks }: { theme: ThemeId; tasks: Task[] }) {
  const lane = useRef<HTMLDivElement>(null)
  const pet = useRef<HTMLDivElement>(null)
  const grip = useRef<{ dx: number; from: number; moved: boolean } | null>(null)
  const lastActive = useRef(0)
  const [pose, setPose] = useState<Pose>({ act: 'idle', x: 12, left: false, time: 0 })

  const room = () => Math.max(0, (lane.current?.clientWidth ?? 0) - SIZE)
  const clamp = (x: number) => Math.min(room(), Math.max(0, x))
  /** Where the pet is on screen right now, including halfway through a walk. */
  const here = () => clamp((pet.current?.getBoundingClientRect().left ?? 0) - (lane.current?.getBoundingClientRect().left ?? 0))
  const become = (act: Act) => {
    const x = here()
    setPose((p) => ({ ...p, act, x, time: 0 }))
  }

  // What to do next.
  useEffect(() => {
    if (pose.act === 'held' || pose.act === 'sleep') return
    if (pose.act === 'idle' && reducedMotion()) return
    const wait = pose.act === 'walk' ? pose.time : pose.act === 'cheer' ? CHEER : 3000 + Math.random() * 5000
    const timer = setTimeout(() => {
      if (pose.act !== 'idle') return become('idle')
      if (performance.now() - lastActive.current > SLEEP_AFTER) return become('sleep')
      const x = here()
      const to = Math.random() * room()
      if (Math.abs(to - x) < 12) return setPose((p) => ({ ...p })) // too short a walk: sit a while longer
      setPose({ act: 'walk', x: to, left: to < x, time: (Math.abs(to - x) / SPEED) * 1000 })
    }, wait)
    return () => clearTimeout(timer)
  }, [pose])

  // Naps when nothing is happening, and wakes when you come back.
  useEffect(() => {
    lastActive.current = performance.now()
    const wake = () => {
      lastActive.current = performance.now()
      setPose((p) => (p.act === 'sleep' ? { ...p, act: 'idle' } : p))
    }
    window.addEventListener('pointermove', wake)
    window.addEventListener('keydown', wake)
    return () => {
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [])

  // Stay inside when the window or the stats beside the lane change size.
  useEffect(() => {
    const watch = new ResizeObserver(() => setPose((p) => (p.x > room() ? { ...p, x: room(), time: 0 } : p)))
    watch.observe(lane.current!)
    return () => watch.disconnect()
  }, [])

  // Celebrate when a task that was unfinished becomes done. Newly loaded tasks don't count.
  const seen = useRef(new Map<string, Status>())
  useEffect(() => {
    const finished = tasks.some((t) => t.status === 'done' && (seen.current.get(t.id) ?? 'done') !== 'done')
    seen.current = new Map(tasks.map((t) => [t.id, t.status]))
    if (finished) become('cheer')
  }, [tasks])

  function pickUp(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    grip.current = { dx: e.clientX - here(), from: e.clientX, moved: false }
    become('held')
  }
  function carry(e: PointerEvent) {
    const g = grip.current
    if (!g) return
    if (Math.abs(e.clientX - g.from) > 4) g.moved = true
    const x = clamp(e.clientX - g.dx)
    setPose((p) => ({ ...p, x, left: Math.abs(x - p.x) > 1 ? x < p.x : p.left }))
  }
  function putDown() {
    if (!grip.current) return
    const petted = !grip.current.moved
    grip.current = null
    become(petted ? 'cheer' : 'idle')
  }

  return (
    <div className="pet-lane" ref={lane} aria-hidden>
      <div
        ref={pet}
        className="pet"
        data-act={pose.act}
        style={{ transform: `translateX(${pose.x}px)`, transitionDuration: `${pose.time}ms` }}
        onPointerDown={pickUp}
        onPointerMove={carry}
        onPointerUp={putDown}
        onPointerCancel={putDown}
      >
        <div className="pet-sprite" style={{ backgroundImage: `url(${PET[theme].sheet})`, scale: pose.left ? '-1 1' : undefined }} />
      </div>
    </div>
  )
}
