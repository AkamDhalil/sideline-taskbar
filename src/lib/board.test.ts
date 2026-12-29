import { describe, expect, it } from 'vitest'
import { columnTasks, daysUntil, matches, NO_FILTERS, planMove, summarize, urgency } from './board'
import { formatDue, timeAgo } from './format'
import type { Status, Task } from './types'

const task = (id: string, position: number, extra: Partial<Task> = {}): Task => ({
  id, position, title: id, description: '', status: 'todo', priority: 'normal', due_date: null,
  created_at: '2027-01-01T00:00:00Z', assigneeIds: [], labelIds: [], ...extra,
})
const apply = (tasks: Task[], id: string, status: Status, before: string | null) => {
  const moves = planMove(tasks, id, status, before)
  return { moves, tasks: tasks.map((t) => ({ ...t, ...moves.find((m) => m.id === t.id) })) }
}
const order = (tasks: Task[], status: Status = 'todo') => columnTasks(tasks, status).map((t) => t.id).join('')

describe('planMove', () => {
  const tasks = [task('a', 1024), task('b', 2048), task('c', 3072), task('d', 1024, { status: 'done' })]

  it('moves within a column in both directions', () => {
    expect(order(apply(tasks, 'c', 'todo', 'a').tasks)).toBe('cab')
    expect(order(apply(tasks, 'a', 'todo', 'c').tasks)).toBe('bac')
    expect(order(apply(tasks, 'a', 'todo', null).tasks)).toBe('bca')
  })
  it('moves between columns and into an empty one', () => {
    expect(order(apply(tasks, 'b', 'done', 'd').tasks, 'done')).toBe('bd')
    expect(order(apply(tasks, 'b', 'in_review', null).tasks, 'in_review')).toBe('b')
  })
  it('writes one row for a normal drop and none when nothing moved', () => {
    expect(planMove(tasks, 'c', 'todo', 'b')).toHaveLength(1)
    expect(planMove(tasks, 'a', 'todo', 'b')).toEqual([])
    expect(planMove(tasks, 'c', 'todo', null)).toEqual([])
    expect(planMove(tasks, 'missing', 'todo', null)).toEqual([])
  })
  it('keeps the order right through hundreds of drops into the same gap', () => {
    let current = [task('a', 1), task('b', 2), task('c', 3)]
    let renumbered = false
    for (let i = 0; i < 300; i++) {
      const [, second, third] = columnTasks(current, 'todo')
      const step = apply(current, third!.id, 'todo', second!.id)
      renumbered ||= step.moves.length > 1
      current = step.tasks
      expect(order(current)).toBe(i % 2 ? 'abc' : 'acb')
    }
    expect(renumbered).toBe(true)
  })
})

describe('due dates', () => {
  const now = new Date(2027, 0, 10, 23, 30)
  const due = (due_date: string, status: Status = 'todo') => urgency({ due_date, status }, now)

  it('ranks urgency from the local calendar day', () => {
    expect(due('2027-01-09')).toBe('overdue')
    expect(due('2027-01-10')).toBe('soon')
    expect(due('2027-01-12')).toBe('soon')
    expect(due('2027-01-13')).toBe('later')
  })
  it('never marks finished tasks as urgent', () => expect(due('2026-01-01', 'done')).toBe('later'))
  it('counts days across a clock change', () => expect(daysUntil('2027-03-15', new Date(2027, 2, 13))).toBe(2))
  it('reads naturally', () => {
    expect(formatDue('2027-01-09', false, now)).toBe('1 day late')
    expect(formatDue('2027-01-11', false, now)).toBe('Due tomorrow')
    expect(timeAgo('2027-01-01T00:00:00Z', Date.parse('2027-01-01T02:10:00Z'))).toBe('2 hours ago')
  })
  it('summarizes the board', () => {
    const tasks = [task('a', 1, { due_date: '2027-01-01' }), task('b', 2, { status: 'done', due_date: '2027-01-01' })]
    expect(summarize(tasks, now)).toEqual({ total: 2, done: 1, overdue: 1 })
  })
})

describe('matches', () => {
  const t = task('a', 1, { title: 'Fix the Score', priority: 'high', assigneeIds: ['m'], labelIds: ['l'] })
  it('combines every filter', () => {
    expect(matches(t, NO_FILTERS)).toBe(true)
    expect(matches(t, { query: ' score ', priority: 'high', memberId: 'm', labelId: 'l' })).toBe(true)
    expect(matches(t, { ...NO_FILTERS, query: 'score', labelId: 'other' })).toBe(false)
  })
})
