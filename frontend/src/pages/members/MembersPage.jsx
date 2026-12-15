import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { listMembers } from '../../api/members.js'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import MemberStatusBadge from '../../components/MemberStatusBadge.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { displayName } from '../../utils/format.js'

const FILTERS = [
  { key: 'active', labelKey: 'members.filterActive' },
  { key: 'inactive', labelKey: 'members.filterInactive' },
  { key: 'all', labelKey: 'members.filterAll' },
]

// Lower-case text without spaces, for forgiving search ("ch 001" matches "CH-001")
const normalise = (value) => String(value || '').toLowerCase().replace(/[\s-]/g, '')

// Members list with search and Active / Inactive / All filter.
// All members are loaded once (about 30) and filtered on the phone for instant results.
export default function MembersPage() {
  const { t, lang } = useLanguage()
  const { data, error, loading, reload } = useApiData(listMembers)
  const [filter, setFilter] = useState('active')
  const [search, setSearch] = useState('')

  const members = data ?? []
  const counts = {
    active: members.filter((m) => m.active).length,
    inactive: members.filter((m) => !m.active).length,
    all: members.length,
  }
  const activeChittus = members
    .filter((m) => m.active)
    .reduce((sum, m) => sum + (m.chittuCount || 1), 0)

  const visible = useMemo(() => {
    const query = normalise(search)
    return (data ?? []).filter((m) => {
      if (filter === 'active' && !m.active) return false
      if (filter === 'inactive' && m.active) return false
      if (!query) return true
      return [m.name, m.tamilName, m.memberCode, m.phoneNumber].some((field) => normalise(field).includes(query))
    })
  }, [data, filter, search])

  if (loading && !data) return <LoadingScreen />
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-maroon-800">{t('members.title')}</h2>
        <Link
          to="/members/new"
          className="flex min-h-12 items-center rounded-2xl bg-maroon-800 px-4 font-semibold text-gold-300 shadow-soft active:scale-[0.98]"
        >
          + {t('members.add')}
        </Link>
      </div>

      {/* Search */}
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('members.searchPlaceholder')}
        className="min-h-12 w-full rounded-2xl border-2 border-cream-200 bg-white px-4 text-base shadow-soft outline-none focus:border-gold-400"
      />

      {/* Filter chips with counts */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(({ key, labelKey }) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={`min-h-10 rounded-full px-4 text-sm font-semibold transition ${
              filter === key ? 'bg-maroon-800 text-gold-300' : 'bg-white text-maroon-800 shadow-soft'
            }`}
          >
            {t(labelKey)} ({counts[key]})
          </button>
        ))}
      </div>

      {activeChittus > counts.active && (
        <p className="rounded-xl bg-gold-100/80 px-4 py-2 text-xs font-semibold text-maroon-900">
          {t('members.totalActiveChittus', { members: counts.active, chittus: activeChittus })}
        </p>
      )}

      {members.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-maroon-700/80 shadow-soft">{t('members.empty')}</p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-maroon-700/80 shadow-soft">{t('members.noMatch')}</p>
      ) : (
        <ul className="space-y-3">
          {visible.map((m) => (
            <li key={m.id}>
              <Link
                to={`/members/${m.id}`}
                className={`flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-soft transition active:scale-[0.99] ${
                  m.active ? '' : 'opacity-75'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold text-maroon-900">{displayName(m, lang)}</p>
                    {(m.chittuCount || 1) > 1 && (
                      <span className="shrink-0 rounded-full bg-gold-200 px-2 py-0.5 text-xs font-bold text-maroon-900">
                        {t('members.chittuBadge', { count: m.chittuCount })}
                      </span>
                    )}
                  </div>
                  {/* Show the other-language name underneath when both exist */}
                  {m.tamilName && (
                    <p className="truncate text-sm text-maroon-700/75">{lang === 'TA' ? m.name : m.tamilName}</p>
                  )}
                  <p className="mt-1 text-xs text-maroon-700/70">
                    {m.memberCode} · {m.phoneNumber} · {m.preferredLanguage === 'TA' ? 'தமிழ்' : 'English'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <MemberStatusBadge active={m.active} />
                  <span className="text-xl text-maroon-700/40" aria-hidden="true">
                    ›
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
