import { useLanguage } from '../context/LanguageContext.jsx'
import { errorMessage } from '../utils/errorMessage.js'

// Card shown when a screen could not load, with a "Try again" button
export default function ErrorPanel({ error, onRetry }) {
  const { t } = useLanguage()

  return (
    <section className="rounded-2xl bg-white p-6 text-center shadow-soft" role="alert">
      <p className="mb-4 font-medium text-maroon-700">{errorMessage(error, t)}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-12 rounded-2xl bg-maroon-800 px-6 font-semibold text-gold-300 shadow-soft"
        >
          {t('common.retry')}
        </button>
      )}
    </section>
  )
}
