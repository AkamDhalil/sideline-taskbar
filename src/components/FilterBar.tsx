import { Search, Tag as TagIcon, Users, X } from 'lucide-react'
import type { ReactNode, Ref } from 'react'
import { NO_FILTERS, type Filters } from '../lib/board'
import { PRIORITIES, PRIORITY_NAME, type Priority, type Tag, type TagKind } from '../lib/types'
import { Avatar } from './TaskCard'

interface Props {
  ref: Ref<HTMLInputElement>
  filters: Filters
  onChange: (f: Filters) => void
  members: Tag[]
  labels: Tag[]
  /** Number of matches, or null when nothing is filtered. */
  shown: number | null
  onManage: (kind: TagKind) => void
  /** Fills the free space before the Team and Labels buttons. */
  children?: ReactNode
}

export function FilterBar({ ref, filters, onChange, members, labels, shown, onManage, children }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  return (
    <div className="filters">
      <label className="search">
        <Search size={16} aria-hidden />
        <input
          ref={ref}
          type="search"
          placeholder="Search tasks"
          aria-label="Search tasks by title"
          value={filters.query}
          onChange={(e) => set({ query: e.target.value })}
          onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()}
        />
      </label>
      <select
        aria-label="Filter by priority"
        className={filters.priority ? 'on' : ''}
        value={filters.priority ?? ''}
        onChange={(e) => set({ priority: (e.target.value || null) as Priority | null })}
      >
        <option value="">Any priority</option>
        {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_NAME[p]} priority</option>)}
      </select>
      <select
        aria-label="Filter by label"
        className={filters.labelId ? 'on' : ''}
        value={filters.labelId ?? ''}
        onChange={(e) => set({ labelId: e.target.value || null })}
      >
        <option value="">Any label</option>
        {labels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
      {members.length > 0 && (
        <div className="people" role="group" aria-label="Filter by person">
          {members.map((m) => (
            <button
              key={m.id}
              aria-pressed={filters.memberId === m.id}
              aria-label={`Show ${m.name}’s tasks`}
              title={m.name}
              onClick={() => set({ memberId: filters.memberId === m.id ? null : m.id })}
            >
              <Avatar member={m} />
            </button>
          ))}
        </div>
      )}
      {shown !== null && (
        <button className="btn quiet clear" onClick={() => onChange(NO_FILTERS)}>
          <X size={15} aria-hidden /> Clear filters <span className="count" role="status">{shown} found</span>
        </button>
      )}
      {children}
      <div className="manage">
        <button className="btn quiet" onClick={() => onManage('members')}><Users size={16} aria-hidden /> <span>Team</span></button>
        <button className="btn quiet" onClick={() => onManage('labels')}><TagIcon size={16} aria-hidden /> <span>Labels</span></button>
      </div>
    </div>
  )
}
