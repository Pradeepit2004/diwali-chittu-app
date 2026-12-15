// Coloured message strip. tone: "success" (green), "error" (maroon) or "info" (gold)
const TONES = {
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  error: 'bg-maroon-50 text-maroon-700 border-maroon-200',
  info: 'bg-gold-100 text-maroon-800 border-gold-200',
}

export default function Banner({ tone = 'info', children, onClose }) {
  if (!children) {
    return null
  }
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${TONES[tone]}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <span>{children}</span>
      {onClose && (
        <button type="button" onClick={onClose} className="-my-1 shrink-0 px-2 text-lg leading-none" aria-label="Close">
          ×
        </button>
      )}
    </div>
  )
}
