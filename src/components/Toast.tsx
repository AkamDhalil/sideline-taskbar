import { X } from 'lucide-react'
import type { Problem } from '../lib/useBoard'

/** Stays until dismissed: a failed save is not something to miss. */
export const Toast = ({ problem, onClose }: { problem: Problem; onClose: () => void }) => (
  <div className="toast" role="alert">
    <p>{problem.message}</p>
    {problem.retry && <button className="btn" onClick={() => { onClose(); problem.retry?.() }}>Try again</button>}
    <button className="icon-btn" aria-label="Dismiss" onClick={onClose}><X size={16} aria-hidden /></button>
  </div>
)
