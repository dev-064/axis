'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export function Modal({
  open,
  onClose,
  label,
  wide = false,
  children,
}: {
  open: boolean
  onClose: () => void
  label: string
  wide?: boolean
  children: React.ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      previous?.focus()
    }
  }, [open, onClose])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className={`dialog-panel${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={label} ref={panel} tabIndex={-1}>
        {children}
      </div>
    </div>,
    document.body,
  )
}
