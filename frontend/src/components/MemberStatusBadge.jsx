import { useLanguage } from '../context/LanguageContext.jsx'

// Green "Active" / grey "Inactive" pill for members
export default function MemberStatusBadge({ active }) {
  const { t } = useLanguage()

  return active ? (
    <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
      {t('members.active')}
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center rounded-full bg-stone-200 px-3 py-1 text-xs font-semibold text-stone-600">
      {t('members.inactive')}
    </span>
  )
}
