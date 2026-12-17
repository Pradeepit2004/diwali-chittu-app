import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { fetchLoanSummary } from '../api/loans.js'
import { fetchMemberReports, fetchSummary } from '../api/reports.js'
import LoadingScreen from '../components/LoadingScreen.jsx'
import ProgressBar from '../components/ProgressBar.jsx'
import StatCard from '../components/StatCard.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'
import { useApiData } from '../hooks/useApiData.js'
import { errorMessage } from '../utils/errorMessage.js'
import { displayName, formatDate, formatMoney, formatPercent, formatRupees } from '../utils/format.js'

// Load Chittu summary, weekly member statuses, and Loans & Interest totals together
const loadDashboard = () =>
  Promise.all([fetchSummary(), fetchMemberReports({ activeOnly: true }), fetchLoanSummary()]).then(
    ([summary, members, loans]) => ({
      summary,
      members,
      loans,
    }),
  )

const FILTERS = ['all', 'paid', 'pending']

export default function DashboardPage() {
  const { admin } = useAuth()
  const { t, lang } = useLanguage()
  const { data, error, loading, reload } = useApiData(loadDashboard)
  const [filter, setFilter] = useState('all')

  const summary = data?.summary
  const week = summary?.currentWeek ?? 0

  // Mark each active member as paid / partial / pending for the current week
  const rows = useMemo(() => {
    const members = data?.members?.members ?? []
    return members.map((member) => ({
      ...member,
      paidThisWeek: week > 0 && member.paidWeeks.includes(week),
      partialThisWeek: week > 0 && (member.partialWeeks ?? []).includes(week),
    }))
  }, [data, week])

  const paidCount = rows.filter((row) => row.paidThisWeek).length
  const pendingCount = rows.length - paidCount
  const visibleRows = rows.filter((row) =>
    filter === 'paid' ? row.paidThisWeek : filter === 'pending' ? !row.paidThisWeek : true,
  )

  // First load: full-screen spinner. Later refreshes keep the old numbers visible.
  if (loading && !data) {
    return <LoadingScreen />
  }

  // First load failed: show the error with a retry button
  if (error && !data) {
    return (
      <section className="rounded-2xl bg-white p-6 text-center shadow-soft">
        <p className="mb-4 font-medium text-maroon-700">{errorMessage(error, t)}</p>
        <button
          type="button"
          onClick={reload}
          className="min-h-12 rounded-2xl bg-maroon-800 px-6 font-semibold text-gold-300 shadow-soft"
        >
          {t('common.retry')}
        </button>
      </section>
    )
  }

  return (
    <div className="space-y-4">
      {/* Greeting + refresh */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-maroon-800">
          {t('dashboard.welcome', { name: admin?.fullName || admin?.username || '' })}
        </h2>
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="min-h-10 shrink-0 rounded-full border-2 border-gold-400 bg-white px-4 text-sm font-semibold text-maroon-800 disabled:opacity-60"
        >
          {loading ? t('common.loading') : `↻ ${t('common.refresh')}`}
        </button>
      </div>

      {/* A refresh failed but older numbers are still shown */}
      {error && (
        <p className="rounded-xl bg-maroon-50 px-4 py-3 text-sm font-medium text-maroon-700" role="alert">
          {errorMessage(error, t)}
        </p>
      )}

      {week === 0 && (
        <p className="rounded-xl bg-gold-100 px-4 py-3 text-sm font-medium text-maroon-800">
          {t('dashboard.notStarted', { date: formatDate(summary.startDate, lang) })}
        </p>
      )}

      {/* Progress against the Rs.3,90,000 target + separate loan deduction strip */}
      <section className="rounded-2xl bg-white p-5 shadow-soft">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h3 className="font-semibold text-maroon-800">{t('dashboard.progress')}</h3>
          <span className="text-2xl font-bold text-saffron-600">{formatPercent(summary.percentCollected)}</span>
        </div>
        <ProgressBar percent={summary.percentCollected} label={t('dashboard.progress')} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-maroon-700/80">
            {t('dashboard.ofTarget', {
              collected: formatRupees(summary.totalCollected),
              target: formatRupees(summary.targetAmount),
            })}
          </p>
          <Link to="/settings" className="text-xs font-semibold text-plum-700 hover:underline">
            ⚙️ {t('dashboard.editSettings')}
          </Link>
        </div>
        <p className="mt-1 text-xs text-maroon-700/70">
          {t('dashboard.targetFormula', {
            chittus: summary.activeChittus ?? summary.activeMembers,
            weekly: formatMoney(summary.weeklyAmount),
            weeks: summary.totalWeeks,
            target: formatMoney(summary.targetAmount),
          })}
        </p>
        {data?.loans && Number(data.loans.totalInterestEarned) > 0 && (
          <p className="mt-1 text-sm font-bold text-emerald-700">
            {t('dashboard.totalWithInterest', { amount: formatMoney(data.loans.totalFundAmount) })}
          </p>
        )}
        {data?.loans &&
          (Number(data.loans.activePrincipalOutstanding) > 0 || Number(data.loans.totalInterestEarned) > 0) && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-saffron-100/70 px-3 py-2 text-xs font-semibold text-maroon-900">
              <span>
                🤝 {t('payments.givenForLoan')}:{' '}
                <span className="text-saffron-600">{formatMoney(data.loans.activePrincipalOutstanding)}</span>
              </span>
              <span>
                {t('dashboard.interestEarned')}:{' '}
                <span className="text-emerald-700">+{formatMoney(data.loans.totalInterestEarned)}</span>
              </span>
              <span>
                {t('dashboard.cashInHand')}:{' '}
                <span className="text-plum-700">{formatMoney(data.loans.availableCashInHand)}</span>
              </span>
            </div>
          )}
      </section>

      {/* Totals */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label={t('dashboard.collected')}
          value={formatRupees(summary.totalCollected)}
          accent="text-emerald-700"
        />
        <StatCard
          label={t('dashboard.remaining')}
          value={formatRupees(summary.remainingAmount)}
          accent="text-saffron-600"
        />
        <StatCard
          label={t('dashboard.currentWeek')}
          value={t('dashboard.weekOf', { week, total: summary.totalWeeks })}
          accent="text-maroon-700"
        />
        <StatCard
          label={t('dashboard.activeMembers')}
          value={summary.activeMembers}
          hint={
            summary.activeChittus && summary.activeChittus !== summary.activeMembers
              ? t('dashboard.totalChittusHint', { count: summary.activeChittus })
              : undefined
          }
          accent="text-plum-700"
        />
        <StatCard
          label={t('dashboard.expectedSoFar')}
          value={formatRupees(summary.expectedUpToCurrentWeek)}
          hint={t('dashboard.paymentCount') + ': ' + summary.paymentCount}
        />
        <StatCard
          label={t('dashboard.pendingSoFar')}
          value={formatRupees(summary.pendingUpToCurrentWeek)}
          accent={Number(summary.pendingUpToCurrentWeek) > 0 ? 'text-saffron-600' : 'text-emerald-700'}
        />
      </section>

      {/* Loans & Interest totals alongside Chittu */}
      {data?.loans && (
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-maroon-800">🤝 {t('dashboard.loansSection')}</h3>
            <Link to="/loans" className="text-sm font-semibold text-plum-700 hover:underline">
              {t('dashboard.viewLoans')} ›
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard
              label={t('dashboard.loanedOut')}
              value={formatMoney(data.loans.activePrincipalOutstanding)}
              hint={t('dashboard.activeLoansHint', { count: data.loans.activeLoanCount })}
              accent="text-saffron-600"
            />
            <StatCard
              label={t('dashboard.interestEarned')}
              value={formatMoney(data.loans.totalInterestEarned)}
              hint={t('dashboard.monthlyInterestHint', { amount: formatMoney(data.loans.expectedMonthlyInterest) })}
              accent="text-emerald-700"
            />
            <StatCard
              label={t('dashboard.cashInHand')}
              value={formatMoney(data.loans.availableCashInHand)}
              hint={t('dashboard.cashFormulaHint')}
              accent={Number(data.loans.availableCashInHand) < 0 ? 'text-maroon-700' : 'text-plum-700'}
            />
          </div>
        </section>
      )}

      {/* Quick actions (large touch targets) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link
          to="/payments/new"
          className="flex min-h-14 items-center justify-center rounded-2xl bg-maroon-800 px-3 text-center text-base font-semibold text-gold-300 shadow-soft active:scale-[0.98]"
        >
          + {t('dashboard.addPayment')}
        </Link>
        <Link
          to="/loans/new"
          className="flex min-h-14 items-center justify-center rounded-2xl bg-plum-700 px-3 text-center text-base font-semibold text-gold-200 shadow-soft active:scale-[0.98]"
        >
          🤝 {t('dashboard.giveLoan')}
        </Link>
        <Link
          to="/reminders"
          className="flex min-h-14 items-center justify-center rounded-2xl bg-emerald-700 px-3 text-center text-base font-semibold text-white shadow-soft active:scale-[0.98]"
        >
          💬 {t('dashboard.reminders')}
        </Link>
        <Link
          to="/members"
          className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-gold-400 bg-white px-3 text-center text-base font-semibold text-maroon-800 shadow-soft active:scale-[0.98]"
        >
          👥 {t('dashboard.viewMembers')}
        </Link>
      </section>

      {/* This week's Paid / Pending list */}
      {week > 0 && (
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-semibold text-maroon-800">{t('dashboard.weekStatus', { week })}</h3>
            <Link
              to={`/reminders?week=${week}`}
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              💬 {t('dashboard.sendReminders')} ›
            </Link>
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            {FILTERS.map((key) => {
              const count = key === 'paid' ? paidCount : key === 'pending' ? pendingCount : rows.length
              const label = t(`dashboard.filter${key[0].toUpperCase()}${key.slice(1)}`)
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  aria-pressed={filter === key}
                  className={`min-h-10 rounded-full px-4 text-sm font-semibold transition ${
                    filter === key ? 'bg-maroon-800 text-gold-300' : 'bg-cream-100 text-maroon-800'
                  }`}
                >
                  {label} ({count})
                </button>
              )
            })}
          </div>

          {rows.length === 0 ? (
            <p className="py-4 text-sm text-maroon-700/80">{t('dashboard.noMembers')}</p>
          ) : visibleRows.length === 0 ? (
            <p className="py-4 text-sm text-maroon-700/80">{t('dashboard.noneInFilter')}</p>
          ) : (
            <ul className="divide-y divide-cream-200">
              {visibleRows.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-medium">{displayName(member, lang)}</p>
                      {(member.chittuCount || 1) > 1 && (
                        <span className="shrink-0 rounded-full bg-gold-200 px-2 py-0.5 text-[11px] font-bold text-maroon-900">
                          {t('members.chittuBadge', { count: member.chittuCount })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-maroon-700/70">
                      {member.memberCode} ·{' '}
                      {member.pendingCount === 0
                        ? t('dashboard.allPaidUp')
                        : member.pendingCount === 1
                          ? t('dashboard.weekPendingOne')
                          : t('dashboard.weeksPendingMany', { count: member.pendingCount })}
                    </p>
                  </div>
                  <StatusBadge paid={member.paidThisWeek} partial={member.partialThisWeek} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
