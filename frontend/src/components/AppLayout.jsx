import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../context/AuthContext.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'
import LanguageToggle from './LanguageToggle.jsx'

// Main screens. "end" makes Home active only on "/" exactly.
const NAV_ITEMS = [
  { to: '/', labelKey: 'nav.home', icon: '🏠', end: true },
  { to: '/members', labelKey: 'nav.members', icon: '👥' },
  { to: '/payments', labelKey: 'nav.payments', icon: '💰' },
  { to: '/loans', labelKey: 'nav.loans', icon: '🤝' },
  { to: '/reports', labelKey: 'nav.reports', icon: '📊' },
]

// Page frame for logged-in screens: header, content area, and bottom navigation on mobile
export default function AppLayout() {
  const { admin, logout } = useAuth()
  const { t } = useLanguage()

  return (
    <div className="min-h-screen pb-24 md:pb-8">
      <header className="sticky top-0 z-20 bg-gradient-to-r from-maroon-800 via-maroon-700 to-plum-700 text-white shadow-soft print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-gold-300">🪔 {t('common.appName')}</h1>
            {admin?.fullName && <p className="truncate text-xs text-gold-100/80">{admin.fullName}</p>}
          </div>

          {/* Desktop / tablet navigation */}
          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-full px-4 py-2 text-sm font-semibold transition ${
                    isActive ? 'bg-gold-400 text-maroon-900' : 'text-white hover:bg-white/15'
                  }`
                }
              >
                {t(item.labelKey)}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <LanguageToggle variant="dark" />
            <NavLink
              to="/reminders"
              className={({ isActive }) =>
                `flex h-10 w-10 items-center justify-center rounded-full border text-base transition ${
                  isActive
                    ? 'border-emerald-300 bg-emerald-500 text-white'
                    : 'border-gold-300/60 text-gold-200 hover:bg-white/10'
                }`
              }
              aria-label={t('nav.reminders')}
              title={t('nav.reminders')}
            >
              💬
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) =>
                `flex h-10 w-10 items-center justify-center rounded-full border text-base transition ${
                  isActive
                    ? 'border-gold-300 bg-gold-400 text-maroon-900'
                    : 'border-gold-300/60 text-gold-200 hover:bg-white/10'
                }`
              }
              aria-label={t('nav.settings')}
              title={t('nav.settings')}
            >
              ⚙️
            </NavLink>
            <button
              type="button"
              onClick={() => logout()}
              className="min-h-10 rounded-full border border-gold-300/60 px-3 text-sm font-semibold text-gold-200 hover:bg-white/10"
              aria-label={t('common.logout')}
              title={t('common.logout')}
            >
              <span className="sm:hidden">⏻</span>
              <span className="hidden sm:inline">{t('common.logout')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 print:max-w-none print:p-0">
        <Outlet />
      </main>

      {/* Bottom navigation (mobile only) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-gold-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-soft backdrop-blur md:hidden print:hidden">
        <ul className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition ${
                    isActive ? 'text-maroon-800' : 'text-maroon-700/55'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`flex h-8 w-12 items-center justify-center rounded-full text-lg ${
                        isActive ? 'bg-gold-200' : ''
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="max-w-full truncate px-1">{t(item.labelKey)}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
