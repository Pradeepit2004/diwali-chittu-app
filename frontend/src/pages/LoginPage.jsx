import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import LanguageToggle from '../components/LanguageToggle.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'
import { errorMessage } from '../utils/errorMessage.js'

// Admin login screen (members do not log in)
export default function LoginPage() {
  const { isAuthenticated, login, notice } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = location.state?.from || '/'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Already logged in -> go straight to the app
  if (isAuthenticated) {
    return <Navigate to={returnTo} replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!username.trim() || !password) {
      setError(t('login.required'))
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await login(username.trim(), password)
      navigate(returnTo, { replace: true })
    } catch (err) {
      if (err.status === 401) {
        setError(t('login.invalid'))
      } else if (err.status === 403) {
        setError(t('errors.disabled'))
      } else if (err.status === 400) {
        setError(t('login.required'))
      } else {
        setError(errorMessage(err, t))
      }
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-maroon-800 via-maroon-700 to-plum-800">
      <div className="flex justify-end p-4">
        <LanguageToggle variant="dark" />
      </div>

      <div className="flex flex-1 items-start justify-center px-4 pb-10 pt-4 sm:items-center">
        <div className="w-full max-w-sm">
          <div className="mb-6 text-center">
            <div className="text-5xl">🪔</div>
            <h1 className="mt-2 text-3xl font-bold text-gold-300">{t('common.appName')}</h1>
          </div>

          <form onSubmit={handleSubmit} noValidate className="rounded-3xl bg-cream-50 p-6 shadow-soft">
            <h2 className="text-xl font-bold text-maroon-800">{t('login.title')}</h2>
            <p className="mb-5 text-sm text-maroon-700/75">{t('login.subtitle')}</p>

            {notice && !error && (
              <p className="mb-4 rounded-xl bg-gold-100 px-4 py-3 text-sm font-medium text-maroon-800" role="status">
                {t(notice)}
              </p>
            )}
            {error && (
              <p className="mb-4 rounded-xl bg-maroon-50 px-4 py-3 text-sm font-medium text-maroon-700" role="alert">
                {error}
              </p>
            )}

            <label htmlFor="username" className="mb-1 block text-sm font-semibold text-maroon-800">
              {t('login.username')}
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={submitting}
              className="mb-4 min-h-12 w-full rounded-xl border-2 border-cream-200 bg-white px-4 text-base outline-none transition focus:border-gold-400"
            />

            <label htmlFor="password" className="mb-1 block text-sm font-semibold text-maroon-800">
              {t('login.password')}
            </label>
            <div className="relative mb-6">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                className="min-h-12 w-full rounded-xl border-2 border-cream-200 bg-white px-4 pr-20 text-base outline-none transition focus:border-gold-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-2 my-auto h-9 rounded-lg px-3 text-sm font-semibold text-plum-700 hover:bg-cream-200"
              >
                {showPassword ? t('login.hide') : t('login.show')}
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-14 w-full rounded-2xl bg-maroon-800 text-lg font-semibold text-gold-300 shadow-soft transition active:scale-[0.98] disabled:opacity-70"
            >
              {submitting ? t('login.submitting') : t('login.submit')}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
