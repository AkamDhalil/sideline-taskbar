import {
  defaultDropAnimationSideEffects, DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable,
  useSensor, useSensors, type DragMoveEvent, type DropAnimation, type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { Plus } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { STATUSES, STATUS_NAME, type Status, type Tag, type Task } from '../lib/types'
import { reason, type Board } from '../lib/useBoard'
import { GLIDE, reducedMotion, useFlip } from '../lib/useFlip'
import { DoneToggle, TaskCard } from './TaskCard'

/** Where the held card would land: which column, and in front of which card (null = at the end). */
interface Slot {
  status: Status
  beforeId: string | null
}

const SETTLE_MS = 260
const settle: DropAnimation = {
  duration: SETTLE_MS,
  easing: GLIDE,
  sideEffects: (args) => {
    // The card straightens and loses its lift while it travels to its slot.
    args.dragOverlay.node.querySelector('.card')?.classList.add('settling')
    return defaultDropAnimationSideEffects({ styles: { active: { opacity: '' } } })(args)
  },
}

const INSTRUCTIONS =
  'Press Enter to open. Press Space to pick up, arrow keys to move, Space again to drop, Escape to cancel.'

interface Props {
  board: Board
  visible: Set<string>
  filtering: boolean
  onOpen: (id: string) => void
}

export function BoardView({ board, visible, filtering, onOpen }: Props) {
  const boardRef = useRef<HTMLDivElement>(null)
  const [heldId, setHeldId] = useState<string | null>(null)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [landedId, setLandedId] = useState<string | null>(null)
  const [spoken, setSpoken] = useState('')
  const { members, labels, tasks } = board.data
  const held = tasks.find((t) => t.id === heldId)

  /** Cards in a column as currently drawn, with the held card shown in its slot. */
  function cardsIn(status: Status): Task[] {
    const cards = board.column(status).filter((t) => visible.has(t.id) || t.id === heldId)
    if (!held || !slot) return cards
    const rest = cards.filter((t) => t.id !== held.id)
    if (slot.status !== status) return rest
    const at = slot.beforeId ? rest.findIndex((t) => t.id === slot.beforeId) : -1
    return rest.toSpliced(at === -1 ? rest.length : at, 0, held)
  }
  const others = (status: Status) => cardsIn(status).filter((t) => t.id !== heldId)

  function changeSlot(next: Slot) {
    if (next.status === slot?.status && next.beforeId === slot.beforeId) return
    setSlot(next)
    const place = next.beforeId ? others(next.status).findIndex((t) => t.id === next.beforeId) + 1 : others(next.status).length + 1
    setSpoken(`${STATUS_NAME[next.status]}, position ${place} of ${others(next.status).length + 1}`)
  }

  useFlip(boardRef, heldId)

  /** Pointer drags: nearest column by x, then the first card whose middle is below the held card's. */
  function onDragMove({ active, activatorEvent }: DragMoveEvent) {
    const rect = active.rect.current.translated
    if (!rect || !boardRef.current || activatorEvent instanceof KeyboardEvent) return
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    let nearest = { status: STATUSES[0] as Status, gap: Infinity }
    for (const el of boardRef.current.querySelectorAll<HTMLElement>('[data-column]')) {
      const r = el.getBoundingClientRect()
      const gap = Math.abs(x - (r.left + r.width / 2))
      if (gap < nearest.gap) nearest = { status: el.dataset.column as Status, gap }
    }
    const below = others(nearest.status).find((t) => {
      const el = boardRef.current!.querySelector<HTMLElement>(`[data-flip="${t.id}"]`)
      if (!el) return false
      // Subtract any running glide, so moving cards are judged by where they are going.
      const r = el.getBoundingClientRect()
      const glide = new DOMMatrixReadOnly(getComputedStyle(el).transform).m42
      return y < r.top - glide + r.height / 2
    })
    changeSlot({ status: nearest.status, beforeId: below?.id ?? null })
  }

  /** Keyboard drags: arrows step the slot, then the held card is sent to wherever the slot is drawn. */
  const stepSlot: KeyboardCoordinateGetter = (event) => {
    if (!slot || !heldId) return
    const list = others(slot.status)
    const at = slot.beforeId ? list.findIndex((t) => t.id === slot.beforeId) : list.length
    const column = STATUSES.indexOf(slot.status)
    let next: Slot | undefined
    if (event.code === 'ArrowUp' && at > 0) next = { ...slot, beforeId: list[at - 1]!.id }
    if (event.code === 'ArrowDown' && at < list.length) next = { ...slot, beforeId: list[at + 1]?.id ?? null }
    const sideways = event.code === 'ArrowLeft' ? column - 1 : event.code === 'ArrowRight' ? column + 1 : -1
    const status = STATUSES[sideways]
    if (status) next = { status, beforeId: others(status)[at]?.id ?? null }
    if (!event.code.startsWith('Arrow')) return
    event.preventDefault()
    if (!next) return
    flushSync(() => changeSlot(next))
    const el = boardRef.current?.querySelector(`[data-flip="${heldId}"]`)
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const r = el?.getBoundingClientRect()
    return r && { x: r.left, y: r.top }
  }

  // dnd-kit keeps the getter it was given at pick-up, so route it through a ref to the current render's version.
  const latestStep = useRef(stepSlot)
  useLayoutEffect(() => {
    latestStep.current = stepSlot
  })

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }), // a quick swipe still scrolls
    useSensor(KeyboardSensor, {
      coordinateGetter: (event, args) => latestStep.current(event, args),
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )

  /** Where each task was before its circle was clicked, so a second click puts it back. */
  const cameFrom = useRef(new Map<string, Slot>())
  const refocus = useRef<{ id: string; byKeyboard: boolean } | null>(null)

  function toggleDone(task: Task, byKeyboard: boolean) {
    refocus.current = { id: task.id, byKeyboard }
    if (task.status === 'done') {
      const back = cameFrom.current.get(task.id) ?? { status: 'todo', beforeId: null }
      cameFrom.current.delete(task.id)
      const stillThere = board.column(back.status).some((t) => t.id === back.beforeId)
      board.move(task.id, back.status, stillThere ? back.beforeId : null)
      setLandedId(null)
      setSpoken(`${task.title} moved back to ${STATUS_NAME[back.status]}`)
    } else {
      const column = board.column(task.status)
      cameFrom.current.set(task.id, { status: task.status, beforeId: column[column.indexOf(task) + 1]?.id ?? null })
      board.move(task.id, 'done', board.column('done')[0]?.id ?? null)
      setLandedId(task.id)
      setSpoken(`${task.title} is done`)
    }
  }

  // The card is redrawn in its new column, so hand focus to its circle there.
  useLayoutEffect(() => {
    const target = refocus.current
    if (!target) return
    refocus.current = null
    boardRef.current?.querySelector<HTMLElement>(`[data-flip="${target.id}"] .done-toggle`)?.focus({ preventScroll: !target.byKeyboard })
  }, [tasks])

  function finish(cancelled: boolean) {
    if (held && slot && !cancelled) {
      board.move(held.id, slot.status, slot.beforeId)
      cameFrom.current.delete(held.id)
      setSpoken(`Dropped ${held.title} in ${STATUS_NAME[slot.status]}`)
      setLandedId(slot.status === 'done' && held.status !== 'done' ? held.id : null)
    } else setSpoken('Move cancelled')
    setHeldId(null)
    setSlot(null)
  }

  return (
    <DndContext
      sensors={sensors}
      accessibility={{
        screenReaderInstructions: { draggable: INSTRUCTIONS },
        announcements: { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined },
      }}
      onDragStart={({ active }) => {
        const task = tasks.find((t) => t.id === active.id)
        if (!task) return
        const column = board.column(task.status).filter((t) => visible.has(t.id))
        setHeldId(task.id)
        setLandedId(null)
        setSlot({ status: task.status, beforeId: column[column.indexOf(task) + 1]?.id ?? null })
        setSpoken(`Picked up ${task.title}`)
      }}
      onDragMove={onDragMove}
      onDragEnd={() => finish(false)}
      onDragCancel={() => finish(true)}
    >
      <div className="board" ref={boardRef}>
        {STATUSES.map((status) => {
          const cards = cardsIn(status)
          return (
            <section key={status} className={`column${slot?.status === status ? ' target' : ''}`} data-column={status} aria-label={STATUS_NAME[status]}>
              <h2>
                <StageMark status={status} /> {STATUS_NAME[status]} <span className="count">{cards.length}</span>
              </h2>
              <ul>
                {cards.map((t) => (
                  <Draggable key={t.id} task={t} members={members} labels={labels} landed={t.id === landedId} onOpen={onOpen} onToggle={toggleDone} />
                ))}
              </ul>
              {cards.length === 0 && <p className="column-empty">{filtering ? 'No matches here' : EMPTY[status]}</p>}
              <QuickAdd status={status} board={board} />
            </section>
          )
        })}
      </div>
      <DragOverlay dropAnimation={reducedMotion() ? null : settle}>
        {held && <div className="card lifted"><TaskCard task={held} members={members} labels={labels} /></div>}
      </DragOverlay>
      <p className="sr-only" role="status">{spoken}</p>
    </DndContext>
  )
}

const EMPTY: Record<Status, string> = {
  todo: 'Nothing waiting. Add a task below.',
  in_progress: 'Drag a task here when work starts.',
  in_review: 'Drag a task here when it needs a second look.',
  done: 'Finished tasks land here.',
}

/** A ring that fills as work moves along: empty, half, most, full. */
function StageMark({ status }: { status: Status }) {
  const filled = { todo: 0, in_progress: 0.5, in_review: 0.75, done: 1 }[status]
  return (
    <svg className="stage" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.75" className="stage-ring" />
      <circle cx="8" cy="8" r="2.25" className="stage-fill" pathLength="1" strokeDasharray={`${filled} 1`} transform="rotate(-90 8 8)" />
    </svg>
  )
}

interface DraggableProps {
  task: Task
  members: Tag[]
  labels: Tag[]
  landed: boolean
  onOpen: (id: string) => void
  onToggle: (task: Task, byKeyboard: boolean) => void
}

function Draggable({ task, landed, onOpen, onToggle, ...rest }: DraggableProps) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: task.id })
  return (
    <li data-flip={task.id} className={isDragging ? 'slot' : ''}>
      <button
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        className={`card${landed ? ' landed' : ''}`}
        onClick={() => onOpen(task.id)}
        onKeyDown={(e) => {
          // Space picks the card up. Enter opens it, through the normal click.
          if (e.code !== 'Enter' || isDragging) listeners?.onKeyDown?.(e)
        }}
      >
        <TaskCard task={task} {...rest} />
      </button>
      {!isDragging && <DoneToggle task={task} labels={rest.labels} onToggle={(byKeyboard) => onToggle(task, byKeyboard)} />}
    </li>
  )
}

function QuickAdd({ status, board }: { status: Status; board: Board }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const text = title.trim()
    if (!text) return
    setTitle('')
    setError('')
    try {
      await board.create({ title: text, status, description: '', priority: 'normal', due_date: null, assigneeIds: [], labelIds: [] })
    } catch (err) {
      setTitle(text)
      setError(reason(err))
    }
  }

  if (!open) {
    return (
      <button className="quick-add" onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden /> Add task
      </button>
    )
  }
  return (
    <form className="quick-form" onSubmit={submit}>
      <input
        autoFocus
        maxLength={200}
        placeholder="Task title, then Enter"
        aria-label={`New task in ${STATUS_NAME[status]}`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        onBlur={() => !title.trim() && setOpen(false)}
      />
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  )
}
