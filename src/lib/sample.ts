import * as api from './api'
import type { Priority, Status, TaskFields } from './types'

/** An example board for a small team shipping a sports-rules game. */

const MEMBERS = [
  { name: 'Maya Torres', color: '#8a3f7c' },
  { name: 'Jordan Lee', color: '#1f6f63' },
  { name: 'Sam Okafor', color: '#a34a1c' },
]
const LABELS = [
  { name: 'Bug', color: '#b3312d' },
  { name: 'Feature', color: '#1f5f99' },
  { name: 'Design', color: '#7a4a9e' },
]

type Row = [title: string, status: Status, priority: Priority, dueIn: number | null, members: number[], labels: number[], description?: string]
const TASKS: Row[] = [
  ['Write the offside lesson for soccer', 'todo', 'high', 1, [0], [1], 'Use the freeze-frame format from the basketball traveling lesson. Kids pick the moment the pass is played, then see the line.'],
  ['Test the penalty quiz with five second graders', 'todo', 'normal', 6, [0, 2], [2]],
  ['Add volleyball rotation rules', 'todo', 'low', null, [], [1]],
  ['Fix the score resetting after a replay', 'in_progress', 'high', -2, [1], [0], 'Happens when a player hits replay before the results animation ends.'],
  ['Draw referee signal cards', 'in_progress', 'normal', 4, [2], [2]],
  ['Tune shot timing for younger players', 'in_review', 'normal', 0, [1, 2], [1]],
  ['Bigger tap targets on phones', 'in_review', 'low', 9, [2], [2, 0]],
  ['Ship the pickleball kitchen rule', 'done', 'normal', -4, [0], [1]],
  ['Record whistle sounds', 'done', 'low', null, [1], []],
]

const pad = (n: number) => String(n).padStart(2, '0')
function dateIn(days: number) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export async function createSampleBoard() {
  const members = await api.insertTags('members', MEMBERS)
  const labels = await api.insertTags('labels', LABELS)
  const fields: TaskFields[] = TASKS.map(([title, status, priority, dueIn, , , description = ''], i) => ({
    title, status, priority, description, position: (i + 1) * 1024, due_date: dueIn === null ? null : dateIn(dueIn),
  }))
  const tasks = await api.insertTasks(fields)
  const pairs = (tags: { id: string; name: string }[], names: { name: string }[], pick: (r: Row) => number[]) =>
    TASKS.flatMap((row) =>
      pick(row).map((n) => ({
        taskId: tasks.find((t) => t.title === row[0])!.id,
        tagId: tags.find((t) => t.name === names[n]!.name)!.id,
      })),
    )
  await api.link('members', pairs(members, MEMBERS, (r) => r[4]))
  await api.link('labels', pairs(labels, LABELS, (r) => r[5]))
}
