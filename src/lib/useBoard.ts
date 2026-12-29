import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as api from './api'
import { columnTasks, endPosition, planMove } from './board'
import { createSampleBoard } from './sample'
import type { BoardData, Status, Tag, TagKind, Task, TaskDraft, TaskFields } from './types'

type Phase = { name: 'loading' } | { name: 'ready' } | { name: 'error'; message: string }
export interface Problem {
  message: string
  retry?: () => void
}

const reason = (e: unknown) => {
  const text = e instanceof Error ? e.message : String(e)
  return /failed to fetch|networkerror|load failed/i.test(text) ? 'Can’t reach the server. Check your connection.' : text
}

/**
 * Board state. Edits show at once, then save in the background one at a time, in order.
 * If a save fails, the board goes back to what the server has and offers a retry.
 */
export function useBoard() {
  const [phase, setPhase] = useState<Phase>({ name: 'loading' })
  const [data, setData] = useState<BoardData>({ tasks: [], members: [], labels: [] })
  const [problem, setProblem] = useState<Problem | null>(null)
  const [savedAt, setSavedAt] = useState(0) // bumps after each save, so open panels can refresh
  const latest = useRef(data)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const pending = useRef(0)

  const show = useCallback((next: BoardData) => {
    latest.current = next
    setData(next)
  }, [])

  const load = useCallback(async () => {
    setPhase({ name: 'loading' })
    try {
      await api.ensureGuest()
      show(await api.loadBoard())
      setPhase({ name: 'ready' })
    } catch (e) {
      setPhase({ name: 'error', message: reason(e) })
    }
  }, [show])

  useEffect(() => void load(), [load])

  /** Quietly picks up edits made in another tab. Skipped while a save is in flight. */
  const refresh = useCallback(async () => {
    if (pending.current) return
    const before = latest.current
    const next = await api.loadBoard().catch(() => null)
    if (next && !pending.current && latest.current === before) show(next)
  }, [show])

  useEffect(() => {
    if (phase.name !== 'ready') return
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [phase.name, refresh])

  /** Runs saves in order so two quick edits can't land the wrong way round. */
  const enqueue = useCallback(<T,>(work: () => Promise<T>): Promise<T> => {
    pending.current++
    const result = queue.current.then(work)
    queue.current = result.catch(() => {})
    return result
      .then((value) => {
        setSavedAt((n) => n + 1)
        return value
      })
      .finally(() => pending.current--)
  }, [])

  const mutate = useCallback(
    (change: (d: BoardData) => BoardData, save: () => Promise<unknown>, failed: string) => {
      const before = latest.current
      const mine = change(before)
      show(mine)
      enqueue(save).catch(async (e) => {
        if (latest.current === mine) show(before)
        setProblem({ message: `${failed} ${reason(e)}`, retry: () => mutate(change, save, failed) })
        await queue.current
        void refresh()
      })
    },
    [enqueue, refresh, show],
  )

  const actions = useMemo(() => {
    const patchTasks = (d: BoardData, fix: (t: Task) => Task): BoardData => ({ ...d, tasks: d.tasks.map(fix) })

    const update = (id: string, patch: Partial<TaskFields>) =>
      mutate(
        (d) => patchTasks(d, (t) => (t.id === id ? { ...t, ...patch } : t)),
        () => api.updateTask(id, patch),
        'The change wasn’t saved.',
      )

    return {
      update,
      move(id: string, status: Status, beforeId: string | null) {
        const moves = planMove(latest.current.tasks, id, status, beforeId)
        if (moves.length === 0) return
        mutate(
          (d) => patchTasks(d, (t) => ({ ...t, ...moves.find((m) => m.id === t.id) })),
          () => Promise.all(moves.map((m) => api.updateTask(m.id, { status: m.status, position: m.position }))),
          'The task wasn’t moved.',
        )
      },
      async create(draft: TaskDraft) {
        const { assigneeIds, labelIds, ...fields } = draft
        await enqueue(async () => {
          const position = endPosition(latest.current.tasks, draft.status)
          const [task] = await api.insertTasks([{ ...fields, title: fields.title.trim(), position }])
          if (!task) throw new Error('The task wasn’t created.')
          show({ ...latest.current, tasks: [...latest.current.tasks, task] })
          if (assigneeIds.length) await api.link('members', assigneeIds.map((tagId) => ({ taskId: task.id, tagId })))
          if (labelIds.length) await api.link('labels', labelIds.map((tagId) => ({ taskId: task.id, tagId })))
          show(patchTasks(latest.current, (t) => (t.id === task.id ? { ...t, assigneeIds, labelIds } : t)))
        })
      },
      remove(id: string) {
        mutate(
          (d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }),
          () => api.deleteTask(id),
          'The task wasn’t deleted.',
        )
      },
      toggleTag(kind: TagKind, taskId: string, tagId: string) {
        const field = kind === 'members' ? 'assigneeIds' : 'labelIds'
        const on = !latest.current.tasks.find((t) => t.id === taskId)?.[field].includes(tagId)
        mutate(
          (d) => patchTasks(d, (t) =>
            t.id === taskId ? { ...t, [field]: on ? [...t[field], tagId] : t[field].filter((x) => x !== tagId) } : t),
          () => (on ? api.link(kind, [{ taskId, tagId }]) : api.unlink(kind, taskId, tagId)),
          'The change wasn’t saved.',
        )
      },
      async addTag(kind: TagKind, tag: Omit<Tag, 'id'>) {
        await enqueue(async () => {
          const added = await api.insertTags(kind, [tag])
          show({ ...latest.current, [kind]: [...latest.current[kind], ...added] })
        })
      },
      removeTag(kind: TagKind, id: string) {
        const field = kind === 'members' ? 'assigneeIds' : 'labelIds'
        mutate(
          (d) => ({
            ...patchTasks(d, (t) => ({ ...t, [field]: t[field].filter((x) => x !== id) })),
            [kind]: d[kind].filter((x) => x.id !== id),
          }),
          () => api.deleteTag(kind, id),
          'It wasn’t removed.',
        )
      },
      async loadSample() {
        try {
          await enqueue(createSampleBoard)
          show(await api.loadBoard())
        } catch (e) {
          setProblem({ message: `The example board didn’t load. ${reason(e)}` })
          void refresh()
        }
      },
    }
  }, [enqueue, mutate, refresh, show])

  const column = useCallback((status: Status) => columnTasks(data.tasks, status), [data.tasks])

  return { phase, data, column, problem, clearProblem: () => setProblem(null), savedAt, load, ...actions }
}
export type Board = ReturnType<typeof useBoard>
export { reason }
