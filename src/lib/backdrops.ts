import alpine from '../assets/themes/alpine.avif'
import alpineSmall from '../assets/themes/alpine-small.webp'
import desert from '../assets/themes/desert.avif'
import desertSmall from '../assets/themes/desert-small.webp'
import jungle from '../assets/themes/jungle.avif'
import jungleSmall from '../assets/themes/jungle-small.webp'
import midnight from '../assets/themes/midnight.avif'
import midnightSmall from '../assets/themes/midnight-small.webp'
import ocean from '../assets/themes/ocean.avif'
import oceanSmall from '../assets/themes/ocean-small.webp'
import sunset from '../assets/themes/sunset.avif'
import sunsetSmall from '../assets/themes/sunset-small.webp'
import type { ThemeId } from './themes'

/** Only the chosen scene loads at full size. The picker uses the small versions. */
export const BACKDROP: Record<ThemeId, { full: string; small: string }> = {
  alpine: { full: alpine, small: alpineSmall },
  desert: { full: desert, small: desertSmall },
  jungle: { full: jungle, small: jungleSmall },
  midnight: { full: midnight, small: midnightSmall },
  ocean: { full: ocean, small: oceanSmall },
  sunset: { full: sunset, small: sunsetSmall },
}

/** Resolves when a scene is ready to paint, so a theme change never fades to a blank page. */
export async function loadBackdrop(id: ThemeId) {
  const image = new Image()
  image.src = BACKDROP[id].full
  await image.decode().catch(() => {}) // a missing picture still leaves a usable theme
}
