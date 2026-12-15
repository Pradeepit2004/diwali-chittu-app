import { useLanguage } from '../context/LanguageContext.jsx'

// Full-height loading indicator in the Diwali colours
export default function LoadingScreen() {
  const { t } = useLanguage()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-cream-100">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-gold-200 border-t-maroon-700" />
      <p className="font-medium text-maroon-700">{t('common.loading')}</p>
    </div>
  )
}
