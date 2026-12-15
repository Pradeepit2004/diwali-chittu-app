// Shared form pieces: a labelled field with hint / error, and the input style

export function Field({ id, label, hint, error, children }) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="mb-1 block text-sm font-semibold text-maroon-800">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1 text-sm font-medium text-maroon-700">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-maroon-700/65">{hint}</p>
      )}
    </div>
  )
}

export const inputClass = (hasError) =>
  `min-h-12 w-full rounded-xl border-2 bg-white px-4 text-base outline-none transition focus:border-gold-400 ${
    hasError ? 'border-maroon-600' : 'border-cream-200'
  }`
