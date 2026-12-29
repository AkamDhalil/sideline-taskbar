import { useLayoutEffect, useRef, type RefObject } from 'react'

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const GLIDE = 'cubic-bezier(.2, .8, .2, 1)'

/**
 * Animates every [data-flip] element from where it was to where it is now (the FLIP technique).
 * One mechanism covers drags, drops, status changes, filters and deletes, because each of them
 * is just "the same cards in new places". Skips `heldId`: the held card follows the pointer.
 */
export function useFlip(boardRef: RefObject<HTMLElement | null>, heldId: string | null) {
  const places = useRef(new Map<string, { x: number; y: number }>())
  const running = useRef(new Map<string, Animation>())

  useLayoutEffect(() => {
    const board = boardRef.current
    if (!board) return
    const still = reducedMotion()
    const first = places.current.size === 0
    const origin = board.getBoundingClientRect()
    const cards = [...board.querySelectorAll<HTMLElement>('[data-flip]')]

    // Read everything before animating anything, so the browser lays out the page only once.
    const drift = cards.map((el) => {
      const t = new DOMMatrixReadOnly(getComputedStyle(el).transform)
      return { x: t.m41, y: t.m42 }
    })
    cards.forEach((el) => running.current.get(el.dataset.flip!)?.cancel())
    const next = new Map<string, { x: number; y: number }>()
    for (const el of cards) {
      const r = el.getBoundingClientRect()
      next.set(el.dataset.flip!, { x: r.left - origin.left + board.scrollLeft, y: r.top - origin.top + board.scrollTop })
    }

    cards.forEach((el, i) => {
      const id = el.dataset.flip!
      const now = next.get(id)!
      const was = places.current.get(id)
      if (still || id === heldId) return
      if (!was) {
        if (!first) el.animate([{ opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }], { duration: 220, easing: GLIDE })
        return
      }
      const dx = was.x + drift[i]!.x - now.x
      const dy = was.y + drift[i]!.y - now.y
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return
      const glide = el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 280, easing: GLIDE })
      running.current.set(id, glide)
      glide.onfinish = () => running.current.delete(id)
    })
    places.current = next
  })
}
