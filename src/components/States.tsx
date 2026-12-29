import { useState } from 'react'
import { STATUSES, STATUS_NAME } from '../lib/types'

export const BoardSkeleton = () => (
  <div className="board" role="status" aria-label="Loading your board">
    {STATUSES.map((s, i) => (
      <section key={s} className="column">
        <h2>{STATUS_NAME[s]}</h2>
        {Array.from({ length: 3 - (i % 3) }, (_, n) => <div key={n} className="skeleton" />)}
      </section>
    ))}
  </div>
)

export const LoadError = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className="notice" role="alert">
    <h2>Your board didn’t load</h2>
    <p>{message}</p>
    <button className="btn primary" onClick={onRetry}>Try again</button>
  </div>
)

export function EmptyBoard({ onNew, onSample }: { onNew: () => void; onSample: () => Promise<void> }) {
  const [loading, setLoading] = useState(false)
  return (
    <div className="notice">
      <h2>Start your board</h2>
      <p>Add your first task, or load an example board to look around. Only you can see what’s here.</p>
      <div className="notice-actions">
        <button className="btn primary" onClick={onNew} disabled={loading}>New task</button>
        <button className="btn" disabled={loading} onClick={() => { setLoading(true); void onSample().finally(() => setLoading(false)) }}>
          {loading ? 'Loading example…' : 'Load example board'}
        </button>
      </div>
    </div>
  )
}
