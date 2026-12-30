import { Check } from 'lucide-react'
import { BACKDROP } from '../lib/backdrops'
import { PET } from '../lib/pets'
import { THEMES, type Theme } from '../lib/themes'

interface Props {
  theme: Theme
  onTheme: (t: Theme) => void
  petOn: boolean
  onPet: (on: boolean) => void
}

/** Floating button in the corner. It shows the current scene, so it advertises what it opens. */
export function ThemePicker({ theme, onTheme, petOn, onPet }: Props) {
  return (
    <>
      <button className="customize" popoverTarget="themes" aria-label={`Customize theme, now ${theme.name}`}>
        <img src={BACKDROP[theme.id].small} alt="" /> Customize
      </button>
      <div id="themes" popover="auto" className="themes">
        <h2>Workspace theme</h2>
        <div className="theme-grid" role="radiogroup" aria-label="Workspace theme">
          {THEMES.map((t) => (
            <label key={t.id} className="theme-option">
              <input type="radio" name="theme" checked={t.id === theme.id} onChange={() => onTheme(t)} />
              <span className="theme-preview">
                <img src={BACKDROP[t.id].small} alt="" />
                <span className="theme-tick"><Check size={14} strokeWidth={3} aria-hidden /></span>
              </span>
              <span className="theme-name">{t.name}</span>
              <span className="theme-blurb">{t.blurb}</span>
              <span className="swatches" aria-hidden>
                {t.palette.map((c) => <i key={c} style={{ background: c }} />)}
              </span>
            </label>
          ))}
        </div>
        <label className="pet-switch">
          <span>
            <b>Pet</b>
            <span className="muted">Every theme has its own. This one is {/^[aeiou]/.test(PET[theme.id].name) ? 'an' : 'a'} {PET[theme.id].name}.</span>
          </span>
          <input type="checkbox" role="switch" checked={petOn} onChange={(e) => onPet(e.target.checked)} />
        </label>
      </div>
    </>
  )
}
