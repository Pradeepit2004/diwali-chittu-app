import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { fetchMemberReports, fetchSummary, fetchWeekReports } from '../../api/reports.js'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import MemberStatusBadge from '../../components/MemberStatusBadge.jsx'
import ProgressBar from '../../components/ProgressBar.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { displayName, formatMoney, formatRupees } from '../../utils/format.js'

// Reports: "Week-wise" (collection per week) and "Member-wise dues" (who owes how much)
export default function ReportsPage() {
  const { t } = useLanguage()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'members' ? 'members' : 'weeks'
  const summary = useApiData(fetchSummary)

  if (summary.loading && !summary.data) return <LoadingScreen />
  if (summary.error && !summary.data) return <ErrorPanel error={summary.error} onRetry={summary.reload} />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-maroon-800">{t('reports.title')}</h2>
        {/* Print / save as PDF from the browser (best on a computer) */}
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-10 rounded-full border-2 border-gold-400 bg-white px-4 text-sm font-semibold text-maroon-800 print:hidden"
        >
          🖨 {t('reports.print')}
        </button>
      </div>

      <div className="grid grid-cols-2 rounded-2xl bg-white p-1 shadow-soft print:hidden">
        {[
          { key: 'weeks', label: t('reports.tabWeeks') },
          { key: 'members', label: t('reports.tabMembers') },
        ].map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setParams(key === 'weeks' ? {} : { tab: key }, { replace: true })}
            aria-pressed={tab === key}
            className={`min-h-11 rounded-xl px-2 text-sm font-semibold transition ${
              tab === key ? 'bg-maroon-800 text-gold-300' : 'text-maroon-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'weeks' ? <WeeksReport summary={summary.data} /> : <MembersDuesReport summary={summary.data} />}
    </div>
  )
}

// Weeks 1..52: collected vs expected, paid and pending counts. Tap a week to see who has not paid.
function WeeksReport({ summary }) {
  const { t } = useLanguage()
  const { data, error, loading, reload } = useApiData(fetchWeekReports)
  const [showUpcoming, setShowUpcoming] = useState(false)

  if (loading && !data) return <LoadingScreen />
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />

  const dueWeeks = data.weeks.filter((w) => w.due)
  const visible = showUpcoming ? data.weeks : dueWeeks
  const collectedDue = dueWeeks.reduce((sum, w) => sum + Number(w.totalCollected), 0)
  const expectedDue = dueWeeks.reduce((sum, w) => sum + Number(w.expectedAmount), 0)

  return (
    <div className="space-y-4">
      {summary.currentWeek > 0 ? (
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <p className="mb-2 text-sm font-semibold text-maroon-800">
            {t('reports.totalsDue', {
              week: summary.currentWeek,
              collected: formatRupees(collectedDue),
              expected: formatRupees(expectedDue),
            })}
          </p>
          <ProgressBar percent={expectedDue > 0 ? (collectedDue / expectedDue) * 100 : 0} label={t('reports.tabWeeks')} />
        </section>
      ) : (
        <p className="rounded-xl bg-gold-100 px-4 py-3 text-sm font-medium text-maroon-800">{t('reports.notStarted')}</p>
      )}

      <ul className="space-y-2">
        {visible.map((w) => {
          const percent = Number(w.expectedAmount) > 0 ? (Number(w.totalCollected) / Number(w.expectedAmount)) * 100 : 0
          return (
            <li key={w.weekNumber}>
              <Link
                to={`/reports/weeks/${w.weekNumber}`}
                className={`block rounded-2xl bg-white p-4 shadow-soft transition active:scale-[0.99] print:break-inside-avoid print:shadow-none ${
                  w.due ? '' : 'opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-maroon-900">
                    {t('payments.week', { week: w.weekNumber })}
                    {w.weekNumber === summary.currentWeek && (
                      <span className="ml-2 rounded-full bg-gold-100 px-2 py-0.5 text-xs font-semibold text-saffron-600">
                        {t('payments.currentTag')}
                      </span>
                    )}
                    {!w.due && <span className="ml-2 text-xs font-normal text-maroon-700/60">{t('reports.upcoming')}</span>}
                  </p>
                  {w.due &&
                    (w.pendingCount === 0 ? (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                        ✓ {t('reports.allPaid')}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-saffron-100 px-3 py-1 text-xs font-semibold text-saffron-600">
                        {t('status.pending')} {w.pendingCount}
                      </span>
                    ))}
                </div>
                <p className="mt-1 text-sm text-maroon-700/80">
                  {t('reports.collectedOfExpected', {
                    collected: formatRupees(w.totalCollected),
                    expected: formatRupees(w.expectedAmount),
                  })}{' '}
                  · {t('reports.paidPending', { paid: w.paidCount, pending: w.pendingCount })}
                </p>
                <div className="mt-2">
                  <ProgressBar percent={percent} label={t('payments.week', { week: w.weekNumber })} />
                </div>
              </Link>
            </li>
          )
        })}
      </ul>

      {data.weeks.length > dueWeeks.length && (
        <button
          type="button"
          onClick={() => setShowUpcoming((v) => !v)}
          className="min-h-12 w-full rounded-2xl border-2 border-gold-400 bg-white font-semibold text-maroon-800 print:hidden"
        >
          {showUpcoming ? t('reports.hideUpcoming') : t('reports.showUpcoming')}
        </button>
      )}
    </div>
  )
}

// Each member's paid weeks, total paid and pending weeks up to a chosen week
function MembersDuesReport({ summary }) {
  const { t, lang } = useLanguage()
  const totalWeeks = summary.totalWeeks
  const [upToWeek, setUpToWeek] = useState(Math.max(1, summary.currentWeek))
  const [includeInactive, setIncludeInactive] = useState(false)
  const [onlyWithDues, setOnlyWithDues] = useState(true)

  const { data, error, loading, reload } = useApiData(
    () => fetchMemberReports({ activeOnly: !includeInactive, upToWeek }),
    [upToWeek, includeInactive],
  )

  // Biggest dues first, then by member code
  const rows = useMemo(() => {
    const list = [...(data?.members ?? [])].sort(
      (a, b) => b.pendingCount - a.pendingCount || a.memberCode.localeCompare(b.memberCode),
    )
    return onlyWithDues ? list.filter((m) => m.pendingCount > 0) : list
  }, [data, onlyWithDues])

  const owing = (data?.members ?? []).filter((m) => m.pendingCount > 0)
  const totalPending = owing.reduce((sum, m) => sum + Number(m.pendingAmount), 0)

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-soft print:hidden">
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-maroon-800">{t('reports.upToWeek')}</span>
          <select
            value={upToWeek}
            onChange={(e) => setUpToWeek(Number(e.target.value))}
            className="min-h-11 rounded-xl border-2 border-cream-200 bg-white px-3 text-base outline-none focus:border-gold-400"
          >
            {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w}>
                {t('payments.week', { week: w })}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-10 items-center gap-3 text-sm text-maroon-800">
          <input
            type="checkbox"
            checked={onlyWithDues}
            onChange={(e) => setOnlyWithDues(e.target.checked)}
            className="h-5 w-5 accent-maroon-700"
          />
          {t('reports.onlyWithDues')}
        </label>
        <label className="flex min-h-10 items-center gap-3 text-sm text-maroon-800">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
            className="h-5 w-5 accent-maroon-700"
          />
          {t('reports.includeInactive')}
        </label>
      </section>

      {error && !data ? (
        <ErrorPanel error={error} onRetry={reload} />
      ) : loading && !data ? (
        <LoadingScreen />
      ) : (
        <>
          <p className="rounded-xl bg-gold-100 px-4 py-3 text-sm font-semibold text-maroon-900">
            {t('reports.totalPending', { amount: formatRupees(totalPending), count: owing.length })}
            <span className="block text-xs font-normal text-maroon-700/80">
              {t('reports.upToWeek')}: {t('payments.week', { week: upToWeek })}
            </span>
          </p>

          {rows.length === 0 ? (
            <p className="rounded-2xl bg-white p-6 text-center text-maroon-700/80 shadow-soft">{t('reports.noMembersDue')}</p>
          ) : (
            <ul className={`space-y-2 ${loading ? 'opacity-60' : ''}`}>
              {rows.map((m) => (
                <li key={m.id}>
                  <Link
                    to={`/members/${m.id}`}
                    className="block rounded-2xl bg-white p-4 shadow-soft transition active:scale-[0.99] print:break-inside-avoid print:shadow-none"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-semibold text-maroon-900">{displayName(m, lang)}</p>
                          {(m.chittuCount || 1) > 1 && (
                            <span className="shrink-0 rounded-full bg-gold-200 px-2 py-0.5 text-[11px] font-bold text-maroon-900">
                              {t('members.chittuBadge', { count: m.chittuCount })}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-maroon-700/70">
                          {m.memberCode} · {m.phoneNumber}
                          {(m.chittuCount || 1) > 1 && m.memberWeeklyAmount
                            ? ` · ${t('members.weeklyAmountShort', { amount: formatMoney(m.memberWeeklyAmount) })}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        {m.pendingCount > 0 ? (
                          <span className="text-lg font-bold text-saffron-600">{formatRupees(m.pendingAmount)}</span>
                        ) : (
                          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                            ✓ {t('reports.noDues')}
                          </span>
                        )}
                        {m.status !== 'ACTIVE' && <MemberStatusBadge active={false} />}
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-maroon-700/80">
                      {t('reports.weeksPaid', { paid: m.weeksPaid, amount: formatRupees(m.totalPaid) })}
                    </p>
                    {m.pendingCount > 0 && (
                      <p className="mt-1 text-sm font-medium text-saffron-600">
                        {t('reports.pendingWeeksList', { weeks: m.pendingWeeks.join(', ') })}
                      </p>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
