import { useLanguage } from '../context/LanguageContext.jsx'

// Green "Paid" or orange "Pending" pill
export default function StatusBadge({ paid }) {
  const { t } = useLanguage()

  return paid ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700">
      ✓ {t('status.paid')}
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-saffron-100 px-3 py-1 text-sm font-semibold text-saffron-600">
      ● {t('status.pending')}
    </span>
  )
}
