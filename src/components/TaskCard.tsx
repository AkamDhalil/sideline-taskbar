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

export function TaskCard({ task, members, labels }: Props) {
  const due = urgency(task)
  const people = members.filter((m) => task.assigneeIds.includes(m.id))
  const tags = labels.filter((l) => task.labelIds.includes(l.id))
  const hasMeta = due || task.priority !== 'normal' || task.description || people.length > 0
  return (
    <>
      {tags.length > 0 && (
        <span className="card-labels">
          {tags.map((l) => (
            <span key={l.id} className="label"><i style={{ background: l.color }} />{l.name}</span>
          ))}
        </span>
      )}
      <span className="card-title">
        {task.status === 'done' && (
          <svg className="tick" viewBox="0 0 16 16" aria-label="Done">
            <circle cx="8" cy="8" r="7.5" />
            <path d="M4.8 8.3 7 10.5l4.3-4.8" pathLength="1" />
          </svg>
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
