import { Link } from 'react-router'
import { useLanguage } from '../context/LanguageContext.jsx'

// Shown for any URL that does not match a screen
export default function NotFoundPage() {
  const { t } = useLanguage()

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-cream-100 px-4 text-center">
      <div className="text-6xl">🪔</div>
      <h1 className="text-2xl font-bold text-maroon-800">{t('notFound.title')}</h1>
      <Link
        to="/"
        className="flex min-h-12 items-center rounded-2xl bg-maroon-800 px-6 font-semibold text-gold-300 shadow-soft"
      >
        {t('notFound.back')}
      </Link>
    </div>
  )
}
