import { Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import * as api from '../lib/api'
import { describe, timeAgo } from '../lib/format'
import {
  PRIORITIES, PRIORITY_NAME, STATUSES, STATUS_NAME,
  type Activity, type Comment, type Priority, type Status, type TagKind, type Task, type TaskDraft,
} from '../lib/types'
import { reason, type Board } from '../lib/useBoard'
import { Dialog } from './Dialog'
import { Avatar } from './TaskCard'

interface FieldsProps {
  value: TaskDraft
  board: Board
  onChange: (patch: Partial<Pick<TaskDraft, 'status' | 'priority' | 'due_date'>>) => void
  onToggle: (kind: TagKind, id: string) => void
  onManage: (kind: TagKind) => void
}

/** The fields shared by the new-task form and the detail panel. */
function Fields({ value, board, onChange, onToggle, onManage }: FieldsProps) {
  const { members, labels } = board.data
  return (
    <>
      <div className="field-row">
        <label className="field">Status
          <select value={value.status} onChange={(e) => onChange({ status: e.target.value as Status })}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_NAME[s]}</option>)}
          </select>
        </label>
        <label className="field">Priority
          <select value={value.priority} onChange={(e) => onChange({ priority: e.target.value as Priority })}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_NAME[p]}</option>)}
          </select>
        </label>
        <label className="field">Due date
          <input type="date" value={value.due_date ?? ''} onChange={(e) => onChange({ due_date: e.target.value || null })} />
        </label>
      </div>
      <fieldset className="field">
        <legend>Assigned to</legend>
        <div className="chips">
          {members.map((m) => (
            <button type="button" key={m.id} className="chip" aria-pressed={value.assigneeIds.includes(m.id)} onClick={() => onToggle('members', m.id)}>
              <Avatar member={m} /> {m.name}
            </button>
          ))}
          <button type="button" className="chip add" onClick={() => onManage('members')}>{members.length ? 'Edit team' : 'Add a teammate'}</button>
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>Labels</legend>
        <div className="chips">
          {labels.map((l) => (
            <button type="button" key={l.id} className="chip" aria-pressed={value.labelIds.includes(l.id)} onClick={() => onToggle('labels', l.id)}>
              <i style={{ background: l.color }} /> {l.name}
            </button>
          ))}
          <button type="button" className="chip add" onClick={() => onManage('labels')}>{labels.length ? 'Edit labels' : 'Add a label'}</button>
        </div>
      </fieldset>
    </>
  )
}

interface NewProps {
  board: Board
  onClose: () => void
  onManage: (kind: TagKind) => void
}

export function NewTaskDialog({ board, onClose, onManage }: NewProps) {
  const [draft, setDraft] = useState<TaskDraft>({
    title: '', description: '', status: 'todo', priority: 'normal', due_date: null, assigneeIds: [], labelIds: [],
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const patch = (p: Partial<TaskDraft>) => setDraft((d) => ({ ...d, ...p }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await board.create(draft)
      onClose()
    } catch (err) {
      setError(`The task wasn’t created. ${reason(err)}`)
      setSaving(false)
    }
  }

  return (
    <Dialog title="New task" onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <label className="field">Title
          <input data-autofocus required maxLength={200} pattern=".*\S.*" title="Enter a title" value={draft.title} onChange={(e) => patch({ title: e.target.value })} />
        </label>
        <label className="field">Description
          <textarea rows={3} maxLength={5000} value={draft.description} onChange={(e) => patch({ description: e.target.value })} />
        </label>
        <Fields
          value={draft}
          board={board}
          onChange={patch}
          onManage={onManage}
          onToggle={(kind, id) => {
            const field = kind === 'members' ? 'assigneeIds' : 'labelIds'
            patch({ [field]: draft[field].includes(id) ? draft[field].filter((x) => x !== id) : [...draft[field], id] })
          }}
        />
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="dialog-foot">
          <button type="button" className="btn quiet" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={saving}>{saving ? 'Creating…' : 'Create task'}</button>
        </div>
      </form>
    </Dialog>
  )
}

export function TaskDetail({ task, board, onClose, onManage }: NewProps & { task: Task }) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description)
  const [confirming, setConfirming] = useState(false)

  function saveTitle() {
    const next = title.trim()
    if (!next) setTitle(task.title)
    else if (next !== task.title) board.update(task.id, { title: next })
  }

  return (
    <Dialog title="Task details" className="sheet" onClose={onClose}>
      <div className="stack">
        <textarea
          className="title-input"
          aria-label="Title"
          rows={1}
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value.replaceAll('\n', ' '))}
          onBlur={saveTitle}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            e.currentTarget.blur()
          }}
        />
        <Fields
          value={task}
          board={board}
          onManage={onManage}
          onToggle={(kind, id) => board.toggleTag(kind, task.id, id)}
          onChange={(patch) => (patch.status ? board.move(task.id, patch.status, null) : board.update(task.id, patch))}
        />
        <label className="field">Description
          <textarea
            rows={4}
            maxLength={5000}
            placeholder="Add details, links or steps"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={() => description !== task.description && board.update(task.id, { description })}
          />
        </label>
        <History taskId={task.id} savedAt={board.savedAt} />
        <div className="dialog-foot">
          {confirming ? (
            <>
              <span>Delete this task and its comments?</span>
              <button className="btn quiet" onClick={() => setConfirming(false)}>Keep it</button>
              <button className="btn danger" autoFocus onClick={() => { board.remove(task.id); onClose() }}>Delete</button>
            </>
          ) : (
            <button className="btn quiet" onClick={() => setConfirming(true)}><Trash2 size={15} aria-hidden /> Delete task</button>
          )}
        </div>
      </div>
    </Dialog>
  )
}

function History({ taskId, savedAt }: { taskId: string; savedAt: number }) {
  const [tab, setTab] = useState<'comments' | 'activity'>('comments')
  const [comments, setComments] = useState<Comment[] | null>(null)
  const [activity, setActivity] = useState<Activity[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    Promise.all([api.loadComments(taskId), api.loadActivity(taskId)]).then(
      ([c, a]) => {
        if (!current) return
        setComments(c)
        setActivity(a)
        setError('')
      },
      (e) => current && setError(reason(e)),
    )
    return () => {
      current = false
    }
  }, [taskId, savedAt, attempt])

  return (
    <section className="history">
      <div className="tabs" role="group" aria-label="Task history">
        <button aria-pressed={tab === 'comments'} onClick={() => setTab('comments')}>
          Comments {comments && comments.length > 0 && <span className="count">{comments.length}</span>}
        </button>
        <button aria-pressed={tab === 'activity'} onClick={() => setTab('activity')}>Activity</button>
      </div>
      {error ? (
        <p className="field-error" role="alert">
          {error} <button className="link" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </p>
      ) : !comments || !activity ? (
        <p className="muted">Loading…</p>
      ) : tab === 'comments' ? (
        <Comments taskId={taskId} comments={comments} onAdded={(added) => setComments([...comments, ...added])} />
      ) : (
        <ol className="timeline">
          {activity.map((a) => (
            <li key={a.id}>{describe(a)} <time dateTime={a.created_at} title={new Date(a.created_at).toLocaleString()}>{timeAgo(a.created_at)}</time></li>
          ))}
        </ol>
      )}
    </section>
  )
}

function Comments({ taskId, comments, onAdded }: { taskId: string; comments: Comment[]; onAdded: (c: Comment[]) => void }) {
  const [body, setBody] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    setSaving(true)
    setError('')
    try {
      onAdded(await api.insertComment(taskId, body.trim()))
      setBody('')
    } catch (err) {
      setError(`The comment wasn’t posted. ${reason(err)}`)
    }
    setSaving(false)
  }

  return (
    <>
      {comments.length > 0 && (
        <ol className="comments">
          {comments.map((c) => (
            <li key={c.id}>
              <time dateTime={c.created_at} title={new Date(c.created_at).toLocaleString()}>{timeAgo(c.created_at)}</time>
              <p>{c.body}</p>
            </li>
          ))}
        </ol>
      )}
      <form className="comment-form" onSubmit={submit}>
        <textarea rows={2} maxLength={2000} placeholder="Write a comment" aria-label="Write a comment" value={body} onChange={(e) => setBody(e.target.value)} />
        <button className="btn" disabled={saving || !body.trim()}>Comment</button>
      </form>
      {error && <p className="field-error" role="alert">{error}</p>}
    </>
  )
}
