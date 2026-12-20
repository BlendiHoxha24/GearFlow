import { useEffect, useRef, type ReactNode } from 'react'
import { Alert } from './Alert'
import { Button } from './Button'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel: string
  /** Label of the button that changes nothing, e.g. "Keep booking". */
  dismissLabel?: string
  busy?: boolean
  error?: string
  onConfirm: () => void
  onClose: () => void
}

/** Accessible confirmation dialog built on the native <dialog> element. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  dismissLabel = 'Cancel',
  busy = false,
  error,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal?.()
    if (!open && dialog.open) dialog.close?.()
  }, [open])

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onClose()
      }}
      aria-labelledby="confirm-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-navy-100 bg-white p-0 shadow-2xl backdrop:bg-navy-950/40 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div className="p-6">
          <h2 id="confirm-title" className="text-lg font-semibold text-navy-900">
            {title}
          </h2>
          <div className="mt-2 text-sm text-navy-600">{description}</div>
          {error && (
            <div className="mt-4">
              <Alert>{error}</Alert>
            </div>
          )}
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {dismissLabel}
            </Button>
            <Button
              onClick={onConfirm}
              loading={busy}
              className="bg-red-600 hover:bg-red-700 disabled:bg-red-600"
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  )
}
