import { daysUntil } from './board'
import { PRIORITY_NAME, STATUS_NAME, type Activity, type Priority, type Status } from './types'

export function formatDate(date: string, now = new Date()) {
  const [y = 0, m = 1, d = 1] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: y === now.getFullYear() ? undefined : 'numeric',
  })
}

export function formatDue(due: string, finished: boolean, now = new Date()) {
  const days = daysUntil(due, now)
  if (finished) return formatDate(due, now)
  if (days < -1) return `${-days} days late`
  if (days === -1) return '1 day late'
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  return `Due ${formatDate(due, now)}`
}

export function timeAgo(iso: string, now = Date.now()) {
  const minutes = Math.floor((now - Date.parse(iso)) / 6e4)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}

export function describe({ kind, detail: d }: Activity) {
  switch (kind) {
    case 'created':
      return `Created in ${STATUS_NAME[d.status ?? 'todo']}`
    case 'status':
      return `Moved from ${STATUS_NAME[d.from as Status]} to ${STATUS_NAME[d.to as Status]}`
    case 'title':
      return `Renamed from “${d.from}”`
    case 'description':
      return 'Edited the description'
    case 'priority':
      return `Priority changed from ${PRIORITY_NAME[d.from as Priority]} to ${PRIORITY_NAME[d.to as Priority]}`
    case 'due_date':
      return d.to ? `Due date set to ${formatDate(d.to)}` : 'Due date removed'
    case 'assignee_added':
      return `Assigned to ${d.name}`
    case 'assignee_removed':
      return d.name ? `Unassigned ${d.name}` : 'Unassigned someone who left the team'
    case 'label_added':
      return `Added label ${d.name}`
    case 'label_removed':
      return d.name ? `Removed label ${d.name}` : 'Removed a deleted label'
    default:
      return 'Updated'
  }
}

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
