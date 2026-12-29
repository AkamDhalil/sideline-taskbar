import { Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { TagKind } from '../lib/types'
import { reason, type Board } from '../lib/useBoard'
import { Dialog } from './Dialog'
import { Avatar } from './TaskCard'

/** Dark enough for white initials, distinct enough to tell apart. */
const COLORS = ['#1f5f99', '#1f6f63', '#4c7022', '#a34a1c', '#b3312d', '#8a3f7c', '#6a4fb0', '#55606e']

const COPY = {
  members: { title: 'Team', placeholder: 'Name', add: 'Add teammate', max: 60, empty: 'Add the people you work with, then assign them to tasks.' },
  labels: { title: 'Labels', placeholder: 'Label name', add: 'Add label', max: 30, empty: 'Add labels like Bug or Design to group and filter tasks.' },
}

export function TagManager({ kind, board, onClose }: { kind: TagKind; board: Board; onClose: () => void }) {
  const copy = COPY[kind]
  const tags = board.data[kind]
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [error, setError] = useState('')
  const color = picked ?? COLORS.find((c) => !tags.some((t) => t.color === c)) ?? COLORS[0]!

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    try {
      await board.addTag(kind, { name: name.trim(), color })
      setName('')
      setPicked(null)
      setError('')
    } catch (err) {
      setError(reason(err))
    }
  }

  return (
    <Dialog title={copy.title} className="small" onClose={onClose}>
      {tags.length === 0 ? <p className="muted">{copy.empty}</p> : (
        <ul className="tag-list">
          {tags.map((t) => (
            <li key={t.id}>
              {kind === 'members' ? <Avatar member={t} /> : <i style={{ background: t.color }} />}
              <span>{t.name}</span>
              <button className="icon-btn" aria-label={`Remove ${t.name}`} onClick={() => board.removeTag(kind, t.id)}><Trash2 size={15} aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      <form className="stack" onSubmit={submit}>
        <input data-autofocus maxLength={copy.max} placeholder={copy.placeholder} aria-label={copy.placeholder} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="colors" role="radiogroup" aria-label="Color">
          {COLORS.map((c, i) => (
            <input key={c} type="radio" name="color" aria-label={`Color ${i + 1}`} style={{ background: c }} checked={c === color} onChange={() => setPicked(c)} />
          ))}
        </div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn primary" disabled={!name.trim()}>{copy.add}</button>
      </form>
    </Dialog>
  )
}
