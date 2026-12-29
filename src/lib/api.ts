import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Activity, BoardData, Comment, Tag, TagKind, Task, TaskFields } from './types'

/** The only file that talks to Supabase. Row-level security decides what each guest can reach. */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

let client: SupabaseClient | undefined
function db() {
  if (!url || !key) throw new Error('Supabase is not set up. Copy .env.example to .env and add your project URL and key.')
  return (client ??= createClient(url, key))
}

async function run<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data as T
}

let signingIn: Promise<void> | undefined

/** Reuses this browser's guest session, or creates one on first launch. */
export function ensureGuest() {
  // Shared promise: React may call this twice, and that must not create two guests.
  signingIn ??= (async () => {
    const { data, error } = await db().auth.getSession()
    if (error) throw new Error(error.message)
    if (data.session) return
    const res = await db().auth.signInAnonymously()
    if (res.error) throw new Error(res.error.message)
  })().catch((e) => {
    signingIn = undefined
    throw e
  })
  return signingIn
}

type TaskRow = Omit<Task, 'assigneeIds' | 'labelIds'>

export async function loadBoard(): Promise<BoardData> {
  const [tasks, members, labels, assignees, taskLabels] = await Promise.all([
    run<TaskRow[]>(db().from('tasks').select('*')),
    run<Tag[]>(db().from('members').select('*').order('created_at')),
    run<Tag[]>(db().from('labels').select('*').order('created_at')),
    run<{ task_id: string; member_id: string }[]>(db().from('task_assignees').select('*')),
    run<{ task_id: string; label_id: string }[]>(db().from('task_labels').select('*')),
  ])
  const memberIds = Map.groupBy(assignees, (a) => a.task_id)
  const labelIds = Map.groupBy(taskLabels, (l) => l.task_id)
  return {
    members,
    labels,
    tasks: tasks.map((t) => ({
      ...t,
      assigneeIds: memberIds.get(t.id)?.map((a) => a.member_id) ?? [],
      labelIds: labelIds.get(t.id)?.map((l) => l.label_id) ?? [],
    })),
  }
}

export async function insertTasks(fields: TaskFields[]): Promise<Task[]> {
  const rows = await run<TaskRow[]>(db().from('tasks').insert(fields).select())
  return rows.map((r) => ({ ...r, assigneeIds: [], labelIds: [] }))
}

export async function updateTask(id: string, patch: Partial<TaskFields>) {
  const rows = await run<TaskRow[]>(db().from('tasks').update(patch).eq('id', id).select())
  if (rows.length === 0) throw new Error('This task no longer exists')
}

export const deleteTask = (id: string) => run(db().from('tasks').delete().eq('id', id))

const LINK = {
  members: { table: 'task_assignees', column: 'member_id' },
  labels: { table: 'task_labels', column: 'label_id' },
} as const

export const link = (kind: TagKind, pairs: { taskId: string; tagId: string }[]) =>
  run(db().from(LINK[kind].table).insert(pairs.map((p) => ({ task_id: p.taskId, [LINK[kind].column]: p.tagId }))))

export const unlink = (kind: TagKind, taskId: string, tagId: string) =>
  run(db().from(LINK[kind].table).delete().eq('task_id', taskId).eq(LINK[kind].column, tagId))

export const insertTags = (kind: TagKind, tags: Omit<Tag, 'id'>[]) =>
  run<Tag[]>(db().from(kind).insert(tags).select())

export const deleteTag = (kind: TagKind, id: string) => run(db().from(kind).delete().eq('id', id))

export const loadComments = (taskId: string) =>
  run<Comment[]>(db().from('comments').select('*').eq('task_id', taskId).order('created_at'))

export const insertComment = (taskId: string, body: string) =>
  run<Comment[]>(db().from('comments').insert({ task_id: taskId, body }).select())

export const loadActivity = (taskId: string) =>
  run<Activity[]>(db().from('activity').select('*').eq('task_id', taskId).order('id', { ascending: false }))
