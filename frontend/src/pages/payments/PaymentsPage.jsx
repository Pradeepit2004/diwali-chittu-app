import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { fetchLoanSummary } from '../../api/loans.js'
import { listMembers } from '../../api/members.js'
import { listPayments } from '../../api/payments.js'
import { fetchSummary } from '../../api/reports.js'
import Banner from '../../components/Banner.jsx'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { displayName, formatDate, formatMoney, formatRupees } from '../../utils/format.js'

const loadBase = () =>
  Promise.all([listMembers(), fetchSummary(), fetchLoanSummary()]).then(([members, summary, loans]) => ({
    members,
    summary,
    loans,
  }))

// Payments screen: "By week" (who paid / who is pending) and "History" (all records, filter by member)
export default function PaymentsPage() {
  const { t } = useLanguage()
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'history' ? 'history' : 'week'
  const [flash, setFlash] = useState(null)

  // Members and scheme totals are needed by both tabs
  const base = useApiData(loadBase)

  // Success message passed from the payment forms, shown once
  useEffect(() => {
    if (location.state?.flash) {
      setFlash(location.state.flash)
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
    }
  }, [location.state, location.pathname, location.search, navigate])

  const updateParams = (changes) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        Object.entries(changes).forEach(([key, value]) => {
          if (value === null || value === '' || value === undefined) next.delete(key)
          else next.set(key, String(value))
        })
        return next
      },
      { replace: true },
    )

  if (base.loading && !base.data) return <LoadingScreen />
  if (base.error && !base.data) return <ErrorPanel error={base.error} onRetry={base.reload} />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-maroon-800">{t('payments.title')}</h2>
        <Link
          to="/payments/new"
          className="flex min-h-12 items-center rounded-2xl bg-maroon-800 px-4 font-semibold text-gold-300 shadow-soft active:scale-[0.98]"
        >
          + {t('payments.record')}
        </Link>
      </div>

      <Banner tone="success" onClose={() => setFlash(null)}>
        {flash ? t(flash.key, flash.vars) : ''}
      </Banner>

      {/* Total payments breakdown showing Chittu collected, loan interest earned, given for loan, and cash in hand */}
      <section className="rounded-2xl bg-white p-4 shadow-soft">
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          <div className="rounded-xl bg-cream-100 p-2.5">
            <p className="text-[11px] font-medium text-maroon-700/80">{t('payments.totalCollected')}</p>
            <p className="mt-0.5 text-sm font-bold text-maroon-900 sm:text-base">
              {formatMoney(base.data.summary.totalCollected)}
            </p>
          </div>
          <Link to="/loans" className="rounded-xl bg-emerald-50 p-2.5 transition active:scale-[0.98]">
            <p className="text-[11px] font-medium text-emerald-800">{t('payments.interestEarned')}</p>
            <p className="mt-0.5 text-sm font-bold text-emerald-700 sm:text-base">
              +{formatMoney(base.data.loans.totalInterestEarned)}
            </p>
          </Link>
          <Link to="/loans" className="rounded-xl bg-saffron-100/80 p-2.5 transition active:scale-[0.98]">
            <p className="text-[11px] font-medium text-maroon-800">{t('payments.givenForLoan')}</p>
            <p className="mt-0.5 text-sm font-bold text-saffron-600 sm:text-base">
              {formatMoney(base.data.loans.activePrincipalOutstanding)}
            </p>
          </Link>
          <div className="rounded-xl bg-gold-100/80 p-2.5">
            <p className="text-[11px] font-medium text-maroon-900">{t('payments.cashBalance')}</p>
            <p className="mt-0.5 text-sm font-bold text-plum-700 sm:text-base">
              {formatMoney(base.data.loans.availableCashInHand)}
            </p>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="grid grid-cols-2 rounded-2xl bg-white p-1 shadow-soft">
        {[
          { key: 'week', label: t('payments.tabWeek') },
          { key: 'history', label: t('payments.tabHistory') },
        ].map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => updateParams({ tab: key === 'week' ? null : key })}
            aria-pressed={tab === key}
            className={`min-h-11 rounded-xl text-sm font-semibold transition ${
              tab === key ? 'bg-maroon-800 text-gold-300' : 'text-maroon-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'week' ? (
        <WeekView base={base.data} params={params} updateParams={updateParams} />
      ) : (
        <HistoryView members={base.data.members} params={params} updateParams={updateParams} />
      )}
    </div>
  )
}

const FILTERS = ['all', 'paid', 'pending']

// One week at a time: every active member with a Paid / Pending badge
function WeekView({ base, params, updateParams }) {
  const { t, lang } = useLanguage()
  const { members, summary } = base
  const totalWeeks = summary.totalWeeks
  const currentWeek = summary.currentWeek
  const requested = Number(params.get('week'))
  const week = requested >= 1 && requested <= totalWeeks ? requested : Math.max(1, currentWeek)
  const [filter, setFilter] = useState('all')

  const { data: payments, error, loading, reload } = useApiData(() => listPayments({ weekNumber: week }), [week])

  const rows = useMemo(() => {
    const byMember = new Map((payments ?? []).map((p) => [p.memberId, p]))
    const baseWeekly = Number(summary.weeklyAmount) || 0
    // Active members, plus any inactive member who still has a payment for this week
    return members
      .filter((m) => m.active || byMember.has(m.id))
      .map((m) => {
        const payment = byMember.get(m.id) || null
        const expected = (m.chittuCount || 1) * baseWeekly
        const paidAmount = payment ? Number(payment.amount) : 0
        const fullyPaid = Boolean(payment) && paidAmount >= expected
        const partial = Boolean(payment) && paidAmount < expected
        const dueAmount = Math.max(0, expected - paidAmount)
        return { member: m, payment, expected, fullyPaid, partial, dueAmount }
      })
  }, [members, payments, summary.weeklyAmount])

  const paidRows = rows.filter((r) => r.fullyPaid)
  const pendingRows = rows.filter((r) => !r.fullyPaid)
  const visible = filter === 'paid' ? paidRows : filter === 'pending' ? pendingRows : rows
  const collected = (payments ?? []).reduce((sum, p) => sum + Number(p.amount), 0)

  const goTo = (next) => updateParams({ week: next })

  return (
    <div className="space-y-4">
      {/* Week picker: arrows + dropdown */}
      <section className="flex items-center gap-2 rounded-2xl bg-white p-2 shadow-soft">
        <button
          type="button"
          onClick={() => goTo(week - 1)}
          disabled={week <= 1}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cream-100 text-2xl text-maroon-800 disabled:opacity-40"
          aria-label={t('payments.prevWeek')}
        >
          ‹
        </button>
        <div className="min-w-0 flex-1 text-center">
          <select
            value={week}
            onChange={(e) => goTo(Number(e.target.value))}
            className="w-full appearance-none bg-transparent text-center text-lg font-bold text-maroon-800 outline-none"
            aria-label={t('payments.weekLabel')}
          >
            {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w}>
                {t('payments.week', { week: w })}
              </option>
            ))}
          </select>
          <p className="text-xs font-semibold">
            {week === currentWeek ? (
              <span className="text-saffron-600">{t('payments.currentTag')}</span>
            ) : week > currentWeek ? (
              <span className="text-maroon-700/60">{t('payments.upcomingTag')}</span>
            ) : (
              <span>&nbsp;</span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => goTo(week + 1)}
          disabled={week >= totalWeeks}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cream-100 text-2xl text-maroon-800 disabled:opacity-40"
          aria-label={t('payments.nextWeek')}
        >
          ›
        </button>
      </section>

      {error && <ErrorPanel error={error} onRetry={reload} />}

      {!error && (
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <p className="text-sm text-maroon-700/80">{t('payments.collectedWeek')}</p>
            <p className="text-xl font-bold text-emerald-700">{loading && !payments ? '…' : formatRupees(collected)}</p>
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            {FILTERS.map((key) => {
              const count = key === 'paid' ? paidRows.length : key === 'pending' ? pendingRows.length : rows.length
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
                  {t(`payments.filter${key[0].toUpperCase()}${key.slice(1)}`)} ({count})
                </button>
              )
            })}
          </div>

          {loading && !payments ? (
            <p className="py-4 text-center text-maroon-700/70">{t('common.loading')}</p>
          ) : rows.length === 0 ? (
            <p className="py-4 text-sm text-maroon-700/80">{t('payments.noActiveMembers')}</p>
          ) : visible.length === 0 ? (
            <p className="py-4 text-sm text-maroon-700/80">{t('payments.noneInFilter')}</p>
          ) : (
            <>
              <p className="mb-2 text-xs text-maroon-700/65">{t('payments.tapToRecord')}</p>
              <ul className="divide-y divide-cream-200">
                {visible.map(({ member, payment, expected, fullyPaid, partial, dueAmount }) => {
                  // Paid or partial -> edit that payment; unpaid -> record it for this member and week
                  const to = payment
                    ? `/payments/${payment.id}/edit`
                    : `/payments/new?memberId=${member.id}&week=${week}`
                  return (
                    <li key={member.id}>
                      <Link to={to} className="flex min-h-14 items-center justify-between gap-3 py-3">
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
                            {member.memberCode}
                            {partial
                              ? ` · ${t('payments.partialBalance', {
                                  paid: formatMoney(payment.amount),
                                  due: formatMoney(dueAmount),
                                })}`
                              : payment
                                ? ` · ${formatRupees(payment.amount)} · ${t(`payments.mode${payment.paymentMode}`)}`
                                : (member.chittuCount || 1) > 1
                                  ? ` · ${t('members.weeklyAmountShort', { amount: formatMoney(expected) })}`
                                  : ''}
                            {!member.active && ` · ${t('payments.inactiveTag')}`}
                          </p>
                        </div>
                        <StatusBadge paid={fullyPaid} partial={partial} />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  )
}

const PAGE_SIZE = 50

// All payment records, newest first, optionally for one member
function HistoryView({ members, params, updateParams }) {
  const { t, lang } = useLanguage()
  const memberId = params.get('memberId') || ''
  const [limit, setLimit] = useState(PAGE_SIZE)

  const { data, error, loading, reload } = useApiData(() => listPayments({ memberId: memberId || undefined }), [memberId])

  useEffect(() => setLimit(PAGE_SIZE), [memberId])

  const membersById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])
  const sorted = useMemo(
    () =>
      [...(data ?? [])].sort(
        (a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.weekNumber - a.weekNumber || b.id - a.id,
      ),
    [data],
  )
  const total = sorted.reduce((sum, p) => sum + Number(p.amount), 0)

  return (
    <div className="space-y-4">
      <select
        value={memberId}
        onChange={(e) => updateParams({ memberId: e.target.value })}
        className="min-h-12 w-full rounded-2xl border-2 border-cream-200 bg-white px-4 text-base shadow-soft outline-none focus:border-gold-400"
        aria-label={t('payments.member')}
      >
        <option value="">{t('payments.allMembers')}</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.memberCode} · {displayName(m, lang)}
            {m.active ? '' : ` (${t('payments.inactiveTag')})`}
          </option>
        ))}
      </select>

      {error && <ErrorPanel error={error} onRetry={reload} />}

      {!error && (
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          {loading && !data ? (
            <p className="py-4 text-center text-maroon-700/70">{t('common.loading')}</p>
          ) : sorted.length === 0 ? (
            <p className="py-4 text-sm text-maroon-700/80">{t('payments.noPayments')}</p>
          ) : (
            <>
              <p className="mb-2 text-sm font-semibold text-maroon-800">
                {t('payments.historyTotal', { count: sorted.length, amount: formatRupees(total) })}
              </p>
              <ul className="divide-y divide-cream-200">
                {sorted.slice(0, limit).map((p) => {
                  const member = membersById.get(p.memberId)
                  return (
                    <li key={p.id}>
                      <Link to={`/payments/${p.id}/edit`} className="flex min-h-14 items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {member ? displayName(member, lang) : p.memberName}{' '}
                            <span className="text-maroon-700/60">· {t('payments.week', { week: p.weekNumber })}</span>
                          </p>
                          <p className="text-xs text-maroon-700/70">
                            {p.memberCode} · {formatDate(p.paymentDate, lang)} · {t(`payments.mode${p.paymentMode}`)}
                          </p>
                        </div>
                        <span className="shrink-0 font-bold text-emerald-700">{formatRupees(p.amount)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
              {sorted.length > limit && (
                <button
                  type="button"
                  onClick={() => setLimit((n) => n + PAGE_SIZE)}
                  className="mt-3 min-h-12 w-full rounded-2xl border-2 border-gold-400 font-semibold text-maroon-800"
                >
                  {t('payments.showMore')}
                </button>
              )}
            </>
          )}
        </section>
      )}
    </div>
  )
}
