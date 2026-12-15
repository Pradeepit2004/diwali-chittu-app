// Gold-to-orange progress bar. `percent` is 0-100.
export default function ProgressBar({ percent, label }) {
  const value = Math.min(100, Math.max(0, Number(percent) || 0))

  return (
    <div
      className="h-4 overflow-hidden rounded-full bg-cream-200"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
    >
      <div
        className={`h-full rounded-full bg-gradient-to-r from-gold-400 to-saffron-500 transition-[width] duration-700 ${
          value > 0 ? 'min-w-2' : ''
        }`}
        style={{ width: `${value}%` }}
      />
    </div>
  )
}
