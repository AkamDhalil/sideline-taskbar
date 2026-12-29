import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  className?: string
  onClose: () => void
  children: ReactNode
}

/** Native dialog: the browser handles focus trapping, Escape and making the page behind inert. */
export function Dialog({ title, className = '', onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || el.open) return
    el.showModal()
    el.querySelector<HTMLElement>('[data-autofocus]')?.focus()
  }, [])
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={title}
      onClose={(e) => e.target === ref.current && onClose()}
      onMouseDown={(e) => e.target === ref.current && ref.current?.close()}
    >
      <div className="dialog-body">
        <div className="dialog-head">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={() => ref.current?.close()}><X size={18} aria-hidden /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
