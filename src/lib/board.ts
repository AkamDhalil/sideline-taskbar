import type { Priority, Status, Task } from './types'

/** Pure board logic. Nothing here touches React or the network. */

const GAP = 1024
const MIN_GAP = 1e-6

export const byPosition = (a: Task, b: Task) =>
  a.position - b.position || a.created_at.localeCompare(b.created_at)

export const columnTasks = (tasks: Task[], status: Status) =>
  tasks.filter((t) => t.status === status).sort(byPosition)

export const endPosition = (tasks: Task[], status: Status) =>
  (columnTasks(tasks, status).at(-1)?.position ?? 0) + GAP

export interface Move {
  id: string
  status: Status
  position: number
}

/**
 * Works out which rows change when a task is dropped before `beforeId` (null = end of column).
 * A drop normally writes one row: the task takes the midpoint between its new neighbours.
 * Only when repeated drops have used up the gap does the whole column get renumbered.
 */
export function planMove(tasks: Task[], id: string, status: Status, beforeId: string | null): Move[] {
  const task = tasks.find((t) => t.id === id)
  if (!task || beforeId === id) return []

  const column = columnTasks(tasks, status)
  const others = column.filter((t) => t.id !== id)
  const found = beforeId === null ? -1 : others.findIndex((t) => t.id === beforeId)
  const index = found === -1 ? others.length : found
  if (task.status === status && column.indexOf(task) === index) return []

  const prev = others[index - 1]?.position
  const next = others[index]?.position
  if (next === undefined) return [{ id, status, position: (prev ?? 0) + GAP }]
  if (prev === undefined) return [{ id, status, position: next - GAP }]
  if (next - prev > MIN_GAP) return [{ id, status, position: (prev + next) / 2 }]

  return others.toSpliced(index, 0, task).map((t, i) => ({ id: t.id, status, position: (i + 1) * GAP }))
}

export interface Filters {
  query: string
  priority: Priority | null
  memberId: string | null
  labelId: string | null
}
export const NO_FILTERS: Filters = { query: '', priority: null, memberId: null, labelId: null }

export const isFiltering = (f: Filters) =>
  Boolean(f.query.trim() || f.priority || f.memberId || f.labelId)

export function matches(task: Task, f: Filters) {
  return (
    task.title.toLowerCase().includes(f.query.trim().toLowerCase()) &&
    (!f.priority || task.priority === f.priority) &&
    (!f.memberId || task.assigneeIds.includes(f.memberId)) &&
    (!f.labelId || task.labelIds.includes(f.labelId))
  )
}

export type Urgency = 'overdue' | 'soon' | 'later'

/** Whole days from today to a YYYY-MM-DD date, in the viewer's own time zone. */
export function daysUntil(due: string, now = new Date()) {
  const [y = 0, m = 1, d = 1] = due.split('-').map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5)
}

/** Due within two days counts as soon. Finished tasks are never urgent. */
export function urgency(task: Pick<Task, 'due_date' | 'status'>, now = new Date()): Urgency | null {
  if (!task.due_date) return null
  if (task.status === 'done') return 'later'
  const days = daysUntil(task.due_date, now)
  return days < 0 ? 'overdue' : days <= 2 ? 'soon' : 'later'
}

export function summarize(tasks: Task[], now = new Date()) {
  return {
    total: tasks.length,
    done: tasks.filter((t) => t.status === 'done').length,
    overdue: tasks.filter((t) => urgency(t, now) === 'overdue').length,
  }
}
