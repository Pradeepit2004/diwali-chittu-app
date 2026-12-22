import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { fetchMemberReports, fetchSummary, fetchWeekReports } from '../../api/reports.js'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import MemberStatusBadge from '../../components/MemberStatusBadge.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { downloadCsv } from '../../utils/exportCsv.js'
import { displayName, formatMoney, formatPercent, formatRupees } from '../../utils/format.js'

const normalise = (value) => String(value || '').toLowerCase().replace(/[\s-]/g, '')

// Circular SVG completion ring inside the Royal Peacock-Teal hero banner
function CompletionRing({ percent, label }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0))
  const radius = 34
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (clamped / 100) * circumference

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center" aria-label={label}>
      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 84 84">
        <circle cx="42" cy="42" r={radius} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="7" />
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke="#f0c14b"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-base font-extrabold text-gold-300">{formatPercent(clamped)}</span>
      </div>
    </div>
  )
}

// Teal-to-emerald ledger progress bar unique to Reports
function LedgerBar({ percent, tone = 'teal' }) {
  const width = Math.max(0, Math.min(100, Number(percent) || 0))
  const fill =
    tone === 'emerald'
      ? 'from-emerald-600 to-emerald-400'
      : tone === 'amber'
        ? 'from-saffron-500 to-gold-400'
        : 'from-peacock-700 via-peacock-600 to-emerald-500'
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-peacock-100">
      <div className={`h-full rounded-full bg-gradient-to-r ${fill} transition-all duration-500`} style={{ width: `${width}%` }} />
    </div>
  )
}

// Executive Financial Reports: unique Royal Peacock-Teal & Gold Ledger theme
// Supports Member-wise Report (default) and Weekly Report, with Print and CSV export
export default function ReportsPage() {
  const { t, lang } = useLanguage()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'weeks' ? 'weeks' : 'members'
  const summary = useApiData(fetchSummary)
  const exportHandlerRef = useRef(null)

  if (summary.loading && !summary.data) return <LoadingScreen />
  if (summary.error && !summary.data) return <ErrorPanel error={summary.error} onRetry={summary.reload} />

  const s = summary.data
  const schemeTitle = lang === 'TA' ? s.schemeNameTa || t('common.appName') : s.schemeNameEn || t('common.appName')
  const activeChittus = s.activeChittus ?? s.activeMembers

  return (
    <div className="space-y-4">
      {/* Unique Royal Peacock-Teal & Gold Executive Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-peacock-900 via-peacock-800 to-peacock-600 p-5 text-white shadow-ledger print:border print:border-peacock-200 print:bg-white print:text-peacock-900 print:shadow-none">
        {/* Subtle decorative gold glow */}
        <div className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-gold-400/15 blur-2xl print:hidden" />

        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-gold-300/90 print:text-peacock-700">
              🪔 {schemeTitle}
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-white print:text-peacock-900">
              {t('reports.title')}
            </h2>
            <p className="text-xs text-peacock-100/90 print:text-peacock-700">
              {t('reports.subtitle', {
                week: s.currentWeek,
                total: s.totalWeeks,
                chittus: activeChittus,
              })}
            </p>

            {/* Export CSV & Print buttons */}
            <div className="flex flex-wrap gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => exportHandlerRef.current?.()}
                className="min-h-9 rounded-full bg-gold-400 px-3.5 text-xs font-bold text-peacock-900 shadow-sm active:scale-[0.98]"
              >
                📥 {t('reports.exportCsv')}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-9 rounded-full border border-gold-300/60 bg-white/10 px-3.5 text-xs font-semibold text-gold-200 backdrop-blur hover:bg-white/15"
              >
                🖨 {t('reports.print')}
              </button>
            </div>
          </div>

          <CompletionRing percent={s.percentCollected} label={t('reports.completionLabel')} />
        </div>

        {/* 3 Frosted KPI Tiles */}
        <div className="relative mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 backdrop-blur print:border-peacock-200 print:bg-peacock-50">
            <p className="text-[11px] font-medium text-peacock-100 print:text-peacock-700">
              {t('reports.heroCollected')}
            </p>
            <p className="mt-0.5 truncate text-sm font-extrabold text-emerald-300 sm:text-base print:text-emerald-700">
              {formatMoney(s.totalCollected)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 backdrop-blur print:border-peacock-200 print:bg-peacock-50">
            <p className="text-[11px] font-medium text-peacock-100 print:text-peacock-700">
              {t('reports.heroPending')}
            </p>
            <p className="mt-0.5 truncate text-sm font-extrabold text-gold-300 sm:text-base print:text-saffron-600">
              {formatMoney(s.pendingUpToCurrentWeek)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 backdrop-blur print:border-peacock-200 print:bg-peacock-50">
            <p className="text-[11px] font-medium text-peacock-100 print:text-peacock-700">
              {t('reports.heroTarget')}
            </p>
            <p className="mt-0.5 truncate text-sm font-extrabold text-white sm:text-base print:text-peacock-900">
              {formatMoney(s.targetAmount)}
            </p>
          </div>
        </div>
      </section>

      {/* Distinct Royal Peacock Pill Switcher: Member-wise Report vs Weekly Report */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-peacock-200 bg-peacock-50 p-1.5 shadow-sm print:hidden">
        {[
          { key: 'members', icon: '👤', label: t('reports.tabMembers') },
          { key: 'weeks', icon: '📅', label: t('reports.tabWeeks') },
        ].map(({ key, icon, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setParams(key === 'members' ? {} : { tab: key }, { replace: true })}
            aria-pressed={tab === key}
            className={`flex min-h-12 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-bold transition ${
              tab === key
                ? 'bg-peacock-800 text-gold-300 shadow-ledger'
                : 'text-peacock-800 hover:bg-white/70'
            }`}
          >
            <span>{icon}</span>
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {tab === 'members' ? (
        <MemberWiseReport summary={s} exportHandlerRef={exportHandlerRef} />
      ) : (
        <WeeklyReport summary={s} exportHandlerRef={exportHandlerRef} />
      )}
    </div>
  )
}

// ============================================================================
// 1. MEMBER-WISE REPORT (Search, Filter, Sort, Progress Bars, Week Chips, CSV)
// ============================================================================
function MemberWiseReport({ summary, exportHandlerRef }) {
  const { t, lang } = useLanguage()
  const totalWeeks = summary.totalWeeks
  const [upToWeek, setUpToWeek] = useState(Math.max(1, summary.currentWeek))
  const [includeInactive, setIncludeInactive] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all') // 'all' | 'dues' | 'paid' | 'partial'
  const [sortBy, setSortBy] = useState('pending') // 'pending' | 'paid' | 'code'
  const [search, setSearch] = useState('')

  const { data, error, loading, reload } = useApiData(
    () => fetchMemberReports({ activeOnly: !includeInactive, upToWeek }),
    [upToWeek, includeInactive],
  )

  const allMembers = data?.members ?? []

  const counts = useMemo(
    () => ({
      all: allMembers.length,
      dues: allMembers.filter((m) => Number(m.pendingAmount) > 0).length,
      paid: allMembers.filter((m) => Number(m.pendingAmount) === 0).length,
      partial: allMembers.filter((m) => (m.partialWeeks?.length ?? 0) > 0).length,
    }),
    [allMembers],
  )

  const rows = useMemo(() => {
    const query = normalise(search)
    const filtered = allMembers.filter((m) => {
      const pendingAmt = Number(m.pendingAmount) || 0
      const hasPartial = (m.partialWeeks?.length ?? 0) > 0
      if (statusFilter === 'dues' && pendingAmt <= 0) return false
      if (statusFilter === 'paid' && pendingAmt > 0) return false
      if (statusFilter === 'partial' && !hasPartial) return false
      if (!query) return true
      return [m.name, m.tamilName, m.memberCode, m.phoneNumber].some((f) => normalise(f).includes(query))
    })

    return filtered.sort((a, b) => {
      if (sortBy === 'paid') {
        return Number(b.totalPaid) - Number(a.totalPaid) || a.memberCode.localeCompare(b.memberCode)
      }
      if (sortBy === 'code') {
        return a.memberCode.localeCompare(b.memberCode)
      }
      return (
        Number(b.pendingAmount) - Number(a.pendingAmount) ||
        b.pendingCount - a.pendingCount ||
        a.memberCode.localeCompare(b.memberCode)
      )
    })
  }, [allMembers, search, statusFilter, sortBy])

  const shownPaidTotal = rows.reduce((sum, m) => sum + Number(m.totalPaid), 0)
  const shownPendingTotal = rows.reduce((sum, m) => sum + Number(m.pendingAmount), 0)

  // Wire up the hero "Export CSV" button to export the currently visible Member-wise report
  exportHandlerRef.current = () => {
    downloadCsv(
      `diwali-chittu-member-report-week-${upToWeek}.csv`,
      [
        'Member Code',
        'Name',
        'Tamil Name',
        'Phone',
        'Status',
        'Chittus',
        'Weekly Amount',
        'Weeks Paid',
        'Partial Weeks',
        'Total Paid',
        'Pending Weeks',
        'Pending Amount',
      ],
      rows.map((m) => [
        m.memberCode,
        m.name,
        m.tamilName || '',
        m.phoneNumber,
        m.status,
        m.chittuCount || 1,
        m.memberWeeklyAmount || summary.weeklyAmount,
        m.weeksPaid,
        (m.partialWeeks ?? []).join(' '),
        m.totalPaid,
        (m.pendingWeeks ?? []).join(' '),
        m.pendingAmount,
      ]),
    )
  }

  return (
    <div className="space-y-4">
      {/* Control Card (Peacock-Teal accents) */}
      <section className="space-y-3 rounded-2xl border border-peacock-100 bg-white p-4 shadow-ledger print:hidden">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('reports.searchPlaceholder')}
          className="min-h-11 w-full rounded-xl border-2 border-peacock-100 bg-peacock-50/40 px-4 text-sm outline-none focus:border-peacock-600 focus:bg-white"
        />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-2 rounded-xl bg-peacock-50/60 px-3 py-2">
            <span className="text-xs font-semibold text-peacock-800">{t('reports.upToWeek')}</span>
            <select
              value={upToWeek}
              onChange={(e) => setUpToWeek(Number(e.target.value))}
              className="min-h-9 rounded-lg border border-peacock-200 bg-white px-2.5 text-sm font-semibold text-peacock-900 outline-none focus:border-peacock-600"
            >
              {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((w) => (
                <option key={w} value={w}>
                  {t('payments.week', { week: w })}
                </option>
              ))}
            </select>
          </label>

          <select
            aria-label="Sort members"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="min-h-11 rounded-xl border border-peacock-200 bg-peacock-50/60 px-3 text-sm font-semibold text-peacock-900 outline-none focus:border-peacock-600"
          >
            <option value="pending">↓ {t('reports.sortPending')}</option>
            <option value="paid">↓ {t('reports.sortPaid')}</option>
            <option value="code">↕ {t('reports.sortCode')}</option>
          </select>
        </div>

        {/* Status Filter Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'all', label: t('reports.filterAll') },
            { key: 'dues', label: t('reports.filterDues') },
            { key: 'paid', label: t('reports.filterPaidUp') },
            ...(counts.partial > 0 ? [{ key: 'partial', label: t('reports.filterPartial') }] : []),
          ].map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              aria-pressed={statusFilter === key}
              className={`min-h-9 rounded-full px-3.5 text-xs font-bold transition ${
                statusFilter === key
                  ? 'bg-peacock-800 text-gold-300 shadow-sm'
                  : 'bg-peacock-50 text-peacock-800 hover:bg-peacock-100'
              }`}
            >
              {label} ({counts[key]})
            </button>
          ))}

          <button
            type="button"
            onClick={() => setIncludeInactive((v) => !v)}
            aria-pressed={includeInactive}
            className={`ml-auto min-h-9 rounded-full border px-3 text-xs font-semibold transition ${
              includeInactive
                ? 'border-peacock-700 bg-peacock-100 text-peacock-900'
                : 'border-peacock-200 bg-white text-peacock-700'
            }`}
          >
            {includeInactive ? '✓ ' : '+ '}
            {t('reports.includeInactive')}
          </button>
        </div>
      </section>

      {error && !data ? (
        <ErrorPanel error={error} onRetry={reload} />
      ) : loading && !data ? (
        <LoadingScreen />
      ) : (
        <>
          {/* 3-Column Mini-Ledger Totals Strip */}
          <section className="grid grid-cols-3 gap-2 rounded-2xl border border-peacock-200 bg-peacock-50/80 p-3 text-center">
            <div className="rounded-xl bg-white px-2 py-2.5 shadow-sm">
              <p className="text-[11px] font-medium text-peacock-700">{t('reports.summaryMembers')}</p>
              <p className="mt-0.5 text-base font-extrabold text-peacock-900">{rows.length}</p>
            </div>
            <div className="rounded-xl bg-white px-2 py-2.5 shadow-sm">
              <p className="text-[11px] font-medium text-emerald-700">{t('reports.summaryPaid')}</p>
              <p className="mt-0.5 truncate text-base font-extrabold text-emerald-700">
                {formatMoney(shownPaidTotal)}
              </p>
            </div>
            <div className="rounded-xl bg-white px-2 py-2.5 shadow-sm">
              <p className="text-[11px] font-medium text-saffron-600">{t('reports.summaryPending')}</p>
              <p className="mt-0.5 truncate text-base font-extrabold text-saffron-600">
                {formatMoney(shownPendingTotal)}
              </p>
            </div>
          </section>

          {rows.length === 0 ? (
            <p className="rounded-2xl border border-peacock-100 bg-white p-8 text-center text-sm text-peacock-700 shadow-sm">
              {t('reports.noMembersDue')}
            </p>
          ) : (
            <ul className={`space-y-3 ${loading ? 'opacity-60' : ''}`}>
              {rows.map((m) => {
                const pendingAmt = Number(m.pendingAmount) || 0
                const partialSet = new Set(m.partialWeeks ?? [])
                const hasPartial = partialSet.size > 0
                const paidPct = upToWeek > 0 ? Math.min(100, (m.weeksPaid / upToWeek) * 100) : 0
                const borderColor =
                  pendingAmt === 0
                    ? 'border-l-emerald-500'
                    : hasPartial
                      ? 'border-l-gold-500'
                      : 'border-l-saffron-500'

                return (
                  <li
                    key={m.id}
                    className={`rounded-2xl border border-peacock-100 border-l-4 ${borderColor} bg-white p-4 shadow-ledger print:break-inside-avoid print:shadow-none`}
                  >
                    {/* Header row */}
                    <div className="flex items-start justify-between gap-3">
                      <Link to={`/members/${m.id}`} className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-peacock-800 px-2 py-0.5 text-[11px] font-bold text-gold-300">
                            {m.memberCode}
                          </span>
                          <p className="truncate text-base font-bold text-peacock-900">{displayName(m, lang)}</p>
                          {(m.chittuCount || 1) > 1 && (
                            <span className="shrink-0 rounded-full bg-gold-200 px-2 py-0.5 text-[11px] font-bold text-maroon-900">
                              {t('members.chittuBadge', { count: m.chittuCount })}
                            </span>
                          )}
                          {m.status !== 'ACTIVE' && <MemberStatusBadge active={false} />}
                        </div>
                        <p className="mt-1 text-xs text-peacock-700/80">
                          {m.phoneNumber} ·{' '}
                          {t('members.weeklyAmountShort', {
                            amount: formatMoney(m.memberWeeklyAmount || summary.weeklyAmount),
                          })}
                        </p>
                      </Link>

                      <div className="flex shrink-0 items-center gap-2">
                        {pendingAmt > 0 ? (
                          <span className="rounded-xl bg-saffron-100 px-2.5 py-1 text-sm font-extrabold text-saffron-600">
                            {formatMoney(pendingAmt)}
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                            ✓ {t('reports.noDues')}
                          </span>
                        )}
                        <a
                          href={`tel:${m.phoneNumber}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-peacock-200 bg-peacock-50 text-sm print:hidden"
                          aria-label={t('members.call')}
                          title={t('members.call')}
                        >
                          📞
                        </a>
                      </div>
                    </div>

                    {/* Progress bar + 3 ledger stats */}
                    <div className="mt-3 space-y-2">
                      <LedgerBar
                        percent={paidPct}
                        tone={pendingAmt === 0 ? 'emerald' : hasPartial ? 'amber' : 'teal'}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-peacock-800">
                          {t('reports.weeksPaid', { paid: m.weeksPaid, total: upToWeek })}
                          {hasPartial && (
                            <span className="ml-1.5 rounded-full bg-gold-200 px-2 py-0.5 text-[11px] font-bold text-maroon-900">
                              {t('members.partialCountHint', { count: partialSet.size })}
                            </span>
                          )}
                        </span>
                        <span className="font-bold text-emerald-700">
                          {t('reports.summaryPaid')}: {formatMoney(m.totalPaid)}
                        </span>
                      </div>
                    </div>

                    {/* Visual Pending / Partial Week Chips */}
                    {m.pendingCount > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {m.pendingWeeks.map((w) => {
                          const isPartial = partialSet.has(w)
                          return (
                            <span
                              key={w}
                              className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                                isPartial
                                  ? 'bg-gold-200 text-maroon-900 ring-1 ring-saffron-400'
                                  : 'bg-saffron-100 text-saffron-600'
                              }`}
                            >
                              {isPartial ? `◐ ${t('reports.partialWeekTag', { week: w })}` : `W${w}`}
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

// ============================================================================
// 2. WEEKLY REPORT (Interactive Bar Chart, Status Filters, Ledger Cards, CSV)
// ============================================================================
function WeeklyReport({ summary, exportHandlerRef }) {
  const { t } = useLanguage()
  const { data, error, loading, reload } = useApiData(fetchWeekReports)
  const [weekFilter, setWeekFilter] = useState('due') // 'due' | 'pending' | 'completed' | 'all'

  const allWeeks = data?.weeks ?? []
  const dueWeeks = useMemo(() => allWeeks.filter((w) => w.due), [allWeeks])

  const counts = useMemo(
    () => ({
      due: dueWeeks.length,
      pending: dueWeeks.filter((w) => w.pendingCount > 0).length,
      completed: dueWeeks.filter((w) => w.pendingCount === 0).length,
      all: allWeeks.length,
    }),
    [allWeeks, dueWeeks],
  )

  const visible = useMemo(() => {
    if (weekFilter === 'pending') return dueWeeks.filter((w) => w.pendingCount > 0)
    if (weekFilter === 'completed') return dueWeeks.filter((w) => w.pendingCount === 0)
    if (weekFilter === 'all') return allWeeks
    return dueWeeks
  }, [allWeeks, dueWeeks, weekFilter])

  // Wire up hero "Export CSV" button for Weekly Report
  exportHandlerRef.current = () => {
    downloadCsv(
      `diwali-chittu-weekly-report.csv`,
      ['Week', 'Due', 'Paid Count', 'Pending Count', 'Total Collected', 'Expected Amount', 'Collection %'],
      visible.map((w) => {
        const pct =
          Number(w.expectedAmount) > 0
            ? ((Number(w.totalCollected) / Number(w.expectedAmount)) * 100).toFixed(1)
            : '0.0'
        return [
          `Week ${w.weekNumber}`,
          w.due ? 'Yes' : 'Upcoming',
          w.paidCount,
          w.pendingCount,
          w.totalCollected,
          w.expectedAmount,
          `${pct}%`,
        ]
      }),
    )
  }

  if (loading && !data) return <LoadingScreen />
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />

  const collectedDue = dueWeeks.reduce((sum, w) => sum + Number(w.totalCollected), 0)
  const expectedDue = dueWeeks.reduce((sum, w) => sum + Number(w.expectedAmount), 0)
  const overallDuePct = expectedDue > 0 ? (collectedDue / expectedDue) * 100 : 0

  return (
    <div className="space-y-4">
      {/* Visual Weekly Collection Bar Chart */}
      {summary.currentWeek > 0 ? (
        <section className="rounded-2xl border border-peacock-100 bg-white p-4 shadow-ledger">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-peacock-900">
                {t('reports.weeklyChartTitle', { week: summary.currentWeek })}
              </h3>
              <p className="text-xs text-peacock-700/75 print:hidden">{t('reports.weeklyChartHint')}</p>
            </div>
            <span className="rounded-full bg-peacock-50 px-3 py-1 text-xs font-extrabold text-peacock-800">
              {formatMoney(collectedDue)} / {formatMoney(expectedDue)} ({formatPercent(overallDuePct)})
            </span>
          </div>

          <div className="mt-3 flex items-end gap-1.5 overflow-x-auto pb-1 pt-4">
            {dueWeeks.map((w) => {
              const pct =
                Number(w.expectedAmount) > 0
                  ? Math.min(100, (Number(w.totalCollected) / Number(w.expectedAmount)) * 100)
                  : 0
              const barColor =
                w.pendingCount === 0
                  ? 'bg-gradient-to-t from-emerald-600 to-emerald-400'
                  : pct >= 50
                    ? 'bg-gradient-to-t from-peacock-700 to-peacock-600'
                    : 'bg-gradient-to-t from-saffron-600 to-gold-400'
              return (
                <Link
                  key={w.weekNumber}
                  to={`/reports/weeks/${w.weekNumber}`}
                  className="group flex min-w-8 flex-1 flex-col items-center gap-1"
                  title={`W${w.weekNumber}: ${formatMoney(w.totalCollected)} / ${formatMoney(w.expectedAmount)}`}
                >
                  <div className="flex h-24 w-full max-w-9 items-end rounded-lg bg-peacock-50 p-0.5">
                    <div
                      className={`w-full rounded-md ${barColor} transition-all group-hover:opacity-85`}
                      style={{ height: `${Math.max(8, pct)}%` }}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-bold ${
                      w.weekNumber === summary.currentWeek ? 'text-saffron-600' : 'text-peacock-800/80'
                    }`}
                  >
                    W{w.weekNumber}
                  </span>
                </Link>
              )
            })}
          </div>
        </section>
      ) : (
        <p className="rounded-2xl border border-gold-300 bg-gold-100 px-4 py-3 text-sm font-medium text-maroon-800">
          {t('reports.notStarted')}
        </p>
      )}

      {/* Week Filter Chips */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {[
          { key: 'due', label: t('reports.weekFilterDue') },
          { key: 'pending', label: t('reports.weekFilterPending') },
          { key: 'completed', label: t('reports.weekFilterCompleted') },
          { key: 'all', label: t('reports.weekFilterAll', { total: summary.totalWeeks }) },
        ].map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setWeekFilter(key)}
            aria-pressed={weekFilter === key}
            className={`min-h-9 rounded-full px-3.5 text-xs font-bold transition ${
              weekFilter === key
                ? 'bg-peacock-800 text-gold-300 shadow-sm'
                : 'border border-peacock-200 bg-white text-peacock-800 hover:bg-peacock-50'
            }`}
          >
            {label} ({counts[key]})
          </button>
        ))}
      </div>

      {/* Ledger Week Cards */}
      {visible.length === 0 ? (
        <p className="rounded-2xl border border-peacock-100 bg-white p-8 text-center text-sm text-peacock-700 shadow-sm">
          {t('reports.noWeeksMatch')}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {visible.map((w) => {
            const percent =
              Number(w.expectedAmount) > 0 ? (Number(w.totalCollected) / Number(w.expectedAmount)) * 100 : 0
            const isComplete = w.due && w.pendingCount === 0
            const borderTone = !w.due
              ? 'border-l-peacock-200 opacity-75'
              : isComplete
                ? 'border-l-emerald-500'
                : 'border-l-saffron-500'

            return (
              <li key={w.weekNumber}>
                <Link
                  to={`/reports/weeks/${w.weekNumber}`}
                  className={`flex items-center gap-3.5 rounded-2xl border border-peacock-100 border-l-4 ${borderTone} bg-white p-4 shadow-ledger transition active:scale-[0.99] print:break-inside-avoid print:shadow-none`}
                >
                  {/* Week Medallion */}
                  <div
                    className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl font-extrabold ${
                      w.weekNumber === summary.currentWeek
                        ? 'bg-gradient-to-br from-peacock-800 to-peacock-600 text-gold-300'
                        : isComplete
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-peacock-50 text-peacock-800'
                    }`}
                  >
                    <span className="text-[10px] leading-none opacity-80">W</span>
                    <span className="text-base leading-tight">{w.weekNumber}</span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-bold text-peacock-900">
                        {t('payments.week', { week: w.weekNumber })}
                        {w.weekNumber === summary.currentWeek && (
                          <span className="ml-2 rounded-full bg-gold-200 px-2 py-0.5 text-[11px] font-bold text-maroon-900">
                            {t('payments.currentTag')}
                          </span>
                        )}
                        {!w.due && (
                          <span className="ml-2 text-xs font-normal text-peacock-700/60">{t('reports.upcoming')}</span>
                        )}
                      </p>

                      {w.due &&
                        (isComplete ? (
                          <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            ✓ {t('reports.allPaid')}
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full bg-saffron-100 px-2.5 py-0.5 text-xs font-bold text-saffron-600">
                            {t('status.pending')} {w.pendingCount}
                          </span>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-peacock-700/85">
                      <span>
                        <strong className="text-peacock-900">{formatRupees(w.totalCollected)}</strong> /{' '}
                        {formatRupees(w.expectedAmount)}
                      </span>
                      <span>
                        {t('reports.paidPending', { paid: w.paidCount, pending: w.pendingCount })} ·{' '}
                        <strong className="text-peacock-800">{formatPercent(percent)}</strong>
                      </span>
                    </div>

                    <LedgerBar percent={percent} tone={isComplete ? 'emerald' : 'teal'} />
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
