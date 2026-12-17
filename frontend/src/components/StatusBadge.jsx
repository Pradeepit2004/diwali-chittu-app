import { useLanguage } from '../context/LanguageContext.jsx'

// Green "Paid", amber "Partial", or orange "Pending" pill
export default function StatusBadge({ paid, partial = false }) {
  const { t } = useLanguage()

  if (paid) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700">
        ✓ {t('status.paid')}
      </span>
    )
  }

  if (partial) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold-200 px-3 py-1 text-sm font-semibold text-maroon-900">
        ◐ {t('status.partial')}
      </span>
    )
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-saffron-100 px-3 py-1 text-sm font-semibold text-saffron-600">
      ● {t('status.pending')}
    </span>
  )
}
