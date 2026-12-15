import { useEffect } from 'react'

// Simple "Are you sure?" pop-up. Closes with the Cancel button or the Escape key.
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, busy, onCancel])

  if (!open) {
    return null
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-maroon-900/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-cream-50 p-6 shadow-soft">
        <h2 id="confirm-title" className="text-lg font-bold text-maroon-800">
          {title}
        </h2>
        <p className="mt-2 text-sm text-maroon-700/85">{message}</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-12 rounded-2xl border-2 border-cream-200 bg-white font-semibold text-maroon-800 disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`min-h-12 rounded-2xl font-semibold shadow-soft disabled:opacity-60 ${
              danger ? 'bg-maroon-700 text-white' : 'bg-maroon-800 text-gold-300'
            }`}
          >
            {busy ? '…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
