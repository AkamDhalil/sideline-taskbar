import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import type { summarize } from '../lib/board'

interface Props {
  stats: ReturnType<typeof summarize> | null
  onNew: () => void
  /** Fills the free space between the stats and the button. */
  children?: ReactNode
}

export function Header({ stats, onNew, children }: Props) {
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
      {children}
      <div className="header-actions">
        <button className="btn primary" onClick={onNew} disabled={!stats}>
          <Plus size={17} aria-hidden /> New task
        </button>
      </div>
    </header>
  )
}
