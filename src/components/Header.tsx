import { Check, Palette, Plus } from 'lucide-react'
import type { summarize } from '../lib/board'
import { THEMES, type Theme } from '../lib/themes'
import { Landscape } from './Landscape'

interface Props {
  stats: ReturnType<typeof summarize> | null
  theme: Theme
  onTheme: (t: Theme) => void
  onNew: () => void
}

export function Header({ stats, theme, onTheme, onNew }: Props) {
  return (
    <header className="header">
      <h1>Sideline</h1>
      {stats && stats.total > 0 && (
        <div className="stats">
          <p>
            <b>{stats.total}</b> {stats.total === 1 ? 'task' : 'tasks'}, <b>{stats.done}</b> done
            {stats.overdue > 0 && <span className="stat-late"><b>{stats.overdue}</b> overdue</span>}
          </p>
          <progress value={stats.done} max={stats.total} aria-label="Tasks done" />
        </div>
      )}
      <div className="header-actions">
        <ThemePicker theme={theme} onTheme={onTheme} />
        <button className="btn primary" onClick={onNew} disabled={!stats}>
          <Plus size={17} aria-hidden /> New task
        </button>
      </div>
    </header>
  )
}

function ThemePicker({ theme, onTheme }: Pick<Props, 'theme' | 'onTheme'>) {
  return (
    <>
      <button className="btn" popoverTarget="themes" aria-label={`Theme: ${theme.name}`}>
        <Palette size={17} aria-hidden /> <span className="wide-only">{theme.name}</span>
      </button>
      <div id="themes" popover="auto" className="themes">
        <h2>Workspace theme</h2>
        <div className="theme-grid" role="radiogroup" aria-label="Workspace theme">
          {THEMES.map((t) => (
            <label key={t.id} className="theme-option">
              <input type="radio" name="theme" checked={t.id === theme.id} onChange={() => onTheme(t)} />
              <span className="theme-preview">
                <Landscape theme={t.id} />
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
      </div>
    </>
  )
}
