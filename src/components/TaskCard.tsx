import { AlignLeft, CalendarClock, ChevronUp, ChevronDown } from 'lucide-react'
import { urgency } from '../lib/board'
import { formatDue, initials } from '../lib/format'
import type { Tag, Task } from '../lib/types'

export const Avatar = ({ member }: { member: Tag }) => (
  <span className="avatar" style={{ background: member.color }} title={member.name}>
    {initials(member.name)}
  </span>
)

interface Props {
  task: Task
  members: Tag[]
  labels: Tag[]
}

const TICK = 'M4.8 8.3 7 10.5l4.3-4.8'

const Labels = ({ tags }: { tags: Tag[] }) => tags.length > 0 && (
  <span className="card-labels">
    {tags.map((l) => (
      <span key={l.id} className="label"><i style={{ background: l.color }} />{l.name}</span>
    ))}
  </span>
)

/**
 * The clickable circle beside a title. The card is itself a button, so this can't sit inside it. Instead it lies over
 * the card in a click-through layer, under a hidden copy of the label row that pushes it level with the title.
 */
export function DoneToggle({ task, labels, onToggle }: { task: Task; labels: Tag[]; onToggle: (byKeyboard: boolean) => void }) {
  const done = task.status === 'done'
  return (
    <span className="card-layer">
      <Labels tags={labels.filter((l) => task.labelIds.includes(l.id))} />
      <button
        className="done-toggle"
        role="checkbox"
        aria-checked={done}
        aria-label={`${task.title}, done`}
        title={done ? 'Mark as not done' : 'Mark as done'}
        onClick={(e) => onToggle(e.detail === 0)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d={TICK} /></svg>
      </button>
    </span>
  )
}

export function TaskCard({ task, members, labels }: Props) {
  const due = urgency(task)
  const people = members.filter((m) => task.assigneeIds.includes(m.id))
  const tags = labels.filter((l) => task.labelIds.includes(l.id))
  const hasMeta = due || task.priority !== 'normal' || task.description || people.length > 0
  return (
    <>
      <Labels tags={tags} />
      <span className="card-title">
        {task.status === 'done' ? (
          <svg className="tick" viewBox="0 0 16 16" aria-label="Done">
            <circle cx="8" cy="8" r="7.5" />
            <path d={TICK} pathLength="1" />
          </svg>
        ) : (
          <svg className="tick open" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" /></svg>
        )}
        {task.title}
      </span>
      {hasMeta && (
        <span className="card-meta">
          {due && task.due_date && (
            <span className={`due ${due}`}>
              <CalendarClock size={13} aria-hidden /> {formatDue(task.due_date, task.status === 'done')}
            </span>
          )}
          {task.priority === 'high' && <span className="priority high"><ChevronUp size={14} strokeWidth={3} aria-hidden /> High</span>}
          {task.priority === 'low' && <span className="priority"><ChevronDown size={14} strokeWidth={3} aria-hidden /> Low</span>}
          {task.description && <AlignLeft className="has-note" size={14} aria-label="Has a description" />}
          {people.length > 0 && <span className="avatars">{people.map((m) => <Avatar key={m.id} member={m} />)}</span>}
        </span>
      )}
    </>
  )
}
