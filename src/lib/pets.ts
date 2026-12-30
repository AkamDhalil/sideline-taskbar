import cat from '../assets/pets/cat.webp'
import fennec from '../assets/pets/fennec.webp'
import fox from '../assets/pets/fox.webp'
import frog from '../assets/pets/frog.webp'
import otter from '../assets/pets/otter.webp'
import panda from '../assets/pets/panda.webp'
import type { ThemeId } from './themes'

/** Each scene has its own animal. A sheet is 4 frames by 5 rows: idle, walk, held, sleep, cheer. */
export const PET: Record<ThemeId, { name: string; sheet: string }> = {
  alpine: { name: 'arctic fox', sheet: fox },
  desert: { name: 'fennec fox', sheet: fennec },
  jungle: { name: 'tree frog', sheet: frog },
  midnight: { name: 'black cat', sheet: cat },
  ocean: { name: 'otter', sheet: otter },
  sunset: { name: 'red panda', sheet: panda },
}

const KEY = 'sideline.pet'

/** On unless switched off. */
export function savedPetOn() {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export function savePetOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // Not saved. The choice still applies until the page closes.
  }
}
