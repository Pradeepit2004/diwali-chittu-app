import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { translations } from '../i18n/translations.js'

// Holds the chosen language (EN / TA) and the t() lookup function for the whole app
const LanguageContext = createContext(null)
const STORAGE_KEY = 'chittu.lang'

function readSavedLanguage() {
  const saved = localStorage.getItem(STORAGE_KEY)
  return saved === 'TA' ? 'TA' : 'EN'
}

// Finds "login.title" inside a nested object
function lookup(dictionary, key) {
  return key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), dictionary)
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(readSavedLanguage)

  // Remember the choice and update <html lang> (Tamil gets extra line height in index.css)
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang)
    document.documentElement.lang = lang === 'TA' ? 'ta' : 'en'
  }, [lang])

  const setLang = useCallback((next) => setLangState(next === 'TA' ? 'TA' : 'EN'), [])

  // t('dashboard.welcome', { name: 'Admin' }) -> "Welcome, Admin"; falls back to English, then to the key
  const t = useCallback(
    (key, values) => {
      let text = lookup(translations[lang], key) ?? lookup(translations.EN, key) ?? key
      if (values && typeof text === 'string') {
        Object.entries(values).forEach(([name, value]) => {
          text = text.replaceAll(`{${name}}`, String(value))
        })
      }
      return text
    },
    [lang],
  )

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error('useLanguage must be used inside <LanguageProvider>')
  }
  return context
}
