import { useLanguage } from '../context/LanguageContext.jsx'

// English / தமிழ் switch. variant="dark" for the maroon header, "light" for cream pages.
export default function LanguageToggle({ variant = 'dark' }) {
  const { lang, setLang } = useLanguage()

  const track = variant === 'dark' ? 'bg-white/15' : 'bg-maroon-100'
  const idle = variant === 'dark' ? 'text-white' : 'text-maroon-800'

  return (
    <div className={`flex rounded-full p-1 ${track}`} role="group" aria-label="Language">
      {[
        { code: 'EN', label: 'English' },
        { code: 'TA', label: 'தமிழ்' },
      ].map(({ code, label }) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          className={`min-h-10 rounded-full px-3 text-sm font-semibold transition sm:px-4 ${
            lang === code ? 'bg-gold-400 text-maroon-900 shadow' : idle
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
