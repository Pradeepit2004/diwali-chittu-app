import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { fetchLoanSummary, listLoans } from '../../api/loans.js'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import StatCard from '../../components/StatCard.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { displayName, formatDate, formatMoney, formatRate } from '../../utils/format.js'

const FILTERS = [
  { key: 'ACTIVE', labelKey: 'loans.filterActive' },
  { key: 'CLOSED', labelKey: 'loans.filterClosed' },
  { key: 'ALL', labelKey: 'loans.filterAll' },
]

const normalise = (value) => String(value || '').toLowerCase().replace(/[\s-]/g, '')

const loadLoansScreen = () =>
  Promise.all([fetchLoanSummary(), listLoans()]).then(([summary, loans]) => ({ summary, loans }))

// Loans & Interest list: summary totals, search, Active/Closed/All filter
export default function LoansPage() {
  const { t, lang } = useLanguage()
  const { data, error, loading, reload } = useApiData(loadLoansScreen)
  const [filter, setFilter] = useState('ACTIVE')
  const [search, setSearch] = useState('')

  const loans = data?.loans ?? []
  const counts = {
    ACTIVE: loans.filter((l) => l.status === 'ACTIVE').length,
    CLOSED: loans.filter((l) => l.status === 'CLOSED').length,
    ALL: loans.length,
  }

  const visible = useMemo(() => {
    const query = normalise(search)
    return (data?.loans ?? []).filter((loan) => {
      if (filter !== 'ALL' && loan.status !== filter) return false
      if (!query) return true
      return [loan.memberName, loan.memberTamilName, loan.memberCode, loan.memberPhone].some((field) =>
        normalise(field).includes(query),
      )
    })
  }, [data, filter, search])

  if (loading && !data) return <LoadingScreen />
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />

  const { summary } = data

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-maroon-800">{t('loans.title')}</h2>
        <Link
          to="/loans/new"
          className="flex min-h-12 items-center rounded-2xl bg-maroon-800 px-4 font-semibold text-gold-300 shadow-soft active:scale-[0.98]"
        >
          + {t('loans.giveLoan')}
        </Link>
      </div>

      {/* Summary totals */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t('loans.loanedOut')}
          value={formatMoney(summary.activePrincipalOutstanding)}
          hint={t('dashboard.activeLoansHint', { count: summary.activeLoanCount })}
          accent="text-saffron-600"
        />
        <StatCard
          label={t('loans.interestEarned')}
          value={formatMoney(summary.totalInterestEarned)}
          accent="text-emerald-700"
        />
        <StatCard
          label={t('loans.expectedMonthly')}
          value={formatMoney(summary.expectedMonthlyInterest)}
          accent="text-plum-700"
        />
        <StatCard
          label={t('loans.cashInHand')}
          value={formatMoney(summary.availableCashInHand)}
          accent={Number(summary.availableCashInHand) < 0 ? 'text-maroon-700' : 'text-emerald-700'}
        />
      </section>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('loans.searchPlaceholder')}
        className="min-h-12 w-full rounded-2xl border-2 border-cream-200 bg-white px-4 text-base shadow-soft outline-none focus:border-gold-400"
      />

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

      {loans.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-maroon-700/80 shadow-soft">{t('loans.empty')}</p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-maroon-700/80 shadow-soft">{t('loans.noMatch')}</p>
      ) : (
        <ul className="space-y-3">
          {visible.map((loan) => {
            const memberDisplay = displayName({ name: loan.memberName, tamilName: loan.memberTamilName }, lang)
            const active = loan.status === 'ACTIVE'
            return (
              <li key={loan.id}>
                <Link
                  to={`/loans/${loan.id}`}
                  className={`block rounded-2xl bg-white p-4 shadow-soft transition active:scale-[0.99] ${
                    active ? '' : 'opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold text-maroon-900">{memberDisplay}</p>
                        {!loan.chittuMember && (
                          <span className="shrink-0 rounded-full bg-plum-100 px-2 py-0.5 text-[11px] font-semibold text-plum-700">
                            {t('loans.nonChittuBadge')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-maroon-700/70">
                        {loan.chittuMember ? `${loan.memberCode} · ` : `${loan.memberPhone} · `}
                        {formatDate(loan.loanDate, lang)} ·{' '}
                        {t('loans.monthsShort', { months: loan.durationMonths })}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                        active ? 'bg-saffron-100 text-saffron-600' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {active ? t('loans.statusActive') : `✓ ${t('loans.statusClosed')}`}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-base font-bold text-maroon-900">
                      {active
                        ? t('loans.remainingOf', {
                            remaining: formatMoney(loan.remainingPrincipal),
                            principal: formatMoney(loan.principalAmount),
                          })
                        : formatMoney(loan.principalAmount)}
                    </p>
                    <p className="text-xs font-semibold text-emerald-700">
                      {t('loans.afterMonthsPayable', {
                        months: loan.durationMonths,
                        amount: formatMoney(loan.plannedTotalPayable),
                      })}
                    </p>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-maroon-700/75">
                    <span>
                      {active
                        ? t('loans.ratePerMonth', {
                            rate: formatRate(loan.monthlyInterestRate),
                            amount: formatMoney(loan.monthlyInterestAmount),
                          })
                        : t('loans.closedOn', { date: formatDate(loan.closedDate, lang) })}
                    </span>
                    {active && (
                      <span className="font-semibold text-saffron-600">
                        {t('loans.payableToday')}: {formatMoney(loan.totalPayableUpToDate)}
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
