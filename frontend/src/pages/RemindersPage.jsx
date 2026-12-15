import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { fetchReminderLogs, fetchWeekReminders, logReminderSent } from '../api/reminders.js'
import Banner from '../components/Banner.jsx'
import ErrorPanel from '../components/ErrorPanel.jsx'
import LoadingScreen from '../components/LoadingScreen.jsx'
import ProgressBar from '../components/ProgressBar.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'
import { useApiData } from '../hooks/useApiData.js'
import { displayName, formatMoney } from '../utils/format.js'
import { buildWhatsAppUrl, formatDateTime } from '../utils/whatsapp.js'

const TABS = ['pending', 'notReminded', 'all', 'history']

// 1-Tap WhatsApp Reminders screen (/reminders) using official wa.me links + MySQL notification_logs
export default function RemindersPage() {
  const { t, lang } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const weekParam = searchParams.get('week')
  const requestedWeek = weekParam && Number(weekParam) > 0 ? Number(weekParam) : null

  const { data, error, loading, reload, setData } = useApiData(
    () => fetchWeekReminders(requestedWeek),
    [requestedWeek],
  )

  const [tab, setTab] = useState('pending')
  const [logAllWeeks, setLogAllWeeks] = useState(false)
  const [logs, setLogs] = useState([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsError, setLogsError] = useState('')
  const [bannerError, setBannerError] = useState('')
  const [copiedId, setCopiedId] = useState(null)

  const week = data?.weekNumber ?? requestedWeek ?? 1
  const totalWeeks = data?.totalWeeks ?? 52
  const rows = data?.members ?? []

  // Load notification_logs when the History tab is opened or filter changes
  useEffect(() => {
    if (tab !== 'history' || !data) {
      return undefined
    }
    let cancelled = false
    setLogsLoading(true)
    setLogsError('')
    fetchReminderLogs(logAllWeeks ? null : data.weekNumber)
      .then((list) => {
        if (!cancelled) setLogs(list)
      })
      .catch(() => {
        if (!cancelled) setLogsError(t('errors.server'))
      })
      .finally(() => {
        if (!cancelled) setLogsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [tab, logAllWeeks, data?.weekNumber, t])

  const counts = useMemo(() => {
    const pending = rows.filter((r) => !r.paidThisWeek).length
    const notReminded = rows.filter((r) => !r.reminded).length
    return { pending, notReminded, all: rows.length }
  }, [rows])

  const visibleRows = useMemo(() => {
    if (tab === 'pending') return rows.filter((r) => !r.paidThisWeek)
    if (tab === 'notReminded') return rows.filter((r) => !r.reminded)
    return rows
  }, [rows, tab])

  function changeWeek(nextWeek) {
    const clamped = Math.max(1, Math.min(totalWeeks, Number(nextWeek)))
    setSearchParams({ week: String(clamped) })
  }

  // Triggered alongside opening the native wa.me link — logs SENT in notification_logs
  async function handleSendTap(row) {
    setBannerError('')
    try {
      const saved = await logReminderSent({
        memberId: row.memberId,
        weekNumber: row.weekNumber,
        message: row.message,
      })
      setData((current) => {
        if (!current) return current
        const nextMembers = current.members.map((m) =>
          m.memberId === row.memberId ? { ...m, reminded: true, lastSentAt: saved.sentAt } : m,
        )
        const nextRemindedCount = nextMembers.filter((m) => m.reminded).length
        return { ...current, remindedCount: nextRemindedCount, members: nextMembers }
      })
      setLogs((current) => [saved, ...current])
    } catch {
      setBannerError(t('reminders.logError'))
    }
  }

  async function handleCopy(row) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(row.message)
      }
      setCopiedId(row.memberId)
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === row.memberId ? null : cur))
      }, 2000)
    } catch {
      // Clipboard blocked on non-HTTPS LAN URL; ignore silently
    }
  }

  if (loading && !data) return <LoadingScreen />
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />

  const remindedPercent =
    data.totalActiveMembers > 0 ? (data.remindedCount / data.totalActiveMembers) * 100 : 0

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-xl text-maroon-800 shadow-soft"
            aria-label={t('reminders.backHome')}
          >
            ‹
          </Link>
          <h2 className="truncate text-xl font-bold text-maroon-800">💬 {t('reminders.title')}</h2>
        </div>
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="min-h-10 shrink-0 rounded-full border-2 border-gold-400 bg-white px-4 text-sm font-semibold text-maroon-800 disabled:opacity-60"
        >
          {loading ? t('common.loading') : `↻ ${t('common.refresh')}`}
        </button>
      </div>

      {/* Helpful tip */}
      <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        {t('reminders.subtitle')}
      </p>

      <Banner tone="error" onClose={() => setBannerError('')}>
        {bannerError}
      </Banner>

      {/* Week switcher */}
      <section className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3 shadow-soft">
        <button
          type="button"
          onClick={() => changeWeek(week - 1)}
          disabled={week <= 1}
          className="min-h-11 rounded-xl bg-cream-100 px-3 text-sm font-semibold text-maroon-800 disabled:opacity-40"
        >
          ‹ {t('payments.prevWeek')}
        </button>

        <select
          aria-label={t('payments.weekLabel')}
          value={week}
          onChange={(e) => changeWeek(Number(e.target.value))}
          className="min-h-11 rounded-xl border-2 border-gold-300 bg-cream-50 px-3 text-center text-sm font-bold text-maroon-900 focus:border-maroon-700 focus:outline-none"
        >
          {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((w) => (
            <option key={w} value={w}>
              {t('reminders.weekLabel', { week: w, total: totalWeeks })}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => changeWeek(week + 1)}
          disabled={week >= totalWeeks}
          className="min-h-11 rounded-xl bg-cream-100 px-3 text-sm font-semibold text-maroon-800 disabled:opacity-40"
        >
          {t('payments.nextWeek')} ›
        </button>
      </section>

      {/* Progress summary */}
      <section className="rounded-2xl bg-white p-5 shadow-soft">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h3 className="font-semibold text-maroon-800">{t('reminders.progressTitle', { week })}</h3>
          <span className="text-lg font-bold text-emerald-700">
            {data.remindedCount} / {data.totalActiveMembers}
          </span>
        </div>
        <ProgressBar percent={remindedPercent} label={t('reminders.progressTitle', { week })} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-maroon-700/80">
          <span>
            {t('reminders.progressText', { sent: data.remindedCount, total: data.totalActiveMembers })}
          </span>
          <span className="font-semibold text-saffron-600">
            {t('reminders.pendingPaymentHint', { count: data.pendingPaymentCount })}
          </span>
        </div>
      </section>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((key) => {
          const labelKey =
            key === 'pending'
              ? 'reminders.tabPending'
              : key === 'notReminded'
                ? 'reminders.tabNotReminded'
                : key === 'all'
                  ? 'reminders.tabAll'
                  : 'reminders.tabHistory'
          const count = key === 'history' ? null : counts[key]
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-pressed={tab === key}
              className={`min-h-10 rounded-full px-4 text-sm font-semibold transition ${
                tab === key ? 'bg-maroon-800 text-gold-300 shadow-soft' : 'bg-white text-maroon-800 shadow-soft'
              }`}
            >
              {t(labelKey)}
              {count !== null ? ` (${count})` : ''}
            </button>
          )
        })}
      </div>

      {/* History Log view */}
      {tab === 'history' ? (
        <section className="space-y-3 rounded-2xl bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-maroon-800">
              {logAllWeeks ? t('reminders.historyAllTitle') : t('reminders.historyTitle', { week })}
            </h3>
            <button
              type="button"
              onClick={() => setLogAllWeeks((v) => !v)}
              className="min-h-9 rounded-full border border-gold-400 bg-cream-50 px-3 text-xs font-semibold text-maroon-800"
            >
              {logAllWeeks ? t('reminders.showThisWeek', { week }) : t('reminders.showAllWeeks')}
            </button>
          </div>

          {logsError && <p className="text-sm font-medium text-maroon-700">{logsError}</p>}

          {logsLoading ? (
            <p className="py-6 text-center text-sm text-maroon-700/70">{t('common.loading')}</p>
          ) : logs.length === 0 ? (
            <p className="py-6 text-center text-sm text-maroon-700/75">{t('reminders.noLogs')}</p>
          ) : (
            <ul className="divide-y divide-cream-200">
              {logs.map((entry) => (
                <li key={entry.id} className="space-y-2 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-maroon-900">
                        {displayName({ name: entry.memberName, tamilName: entry.memberTamilName }, lang)}
                      </p>
                      <p className="text-xs text-maroon-700/70">
                        {entry.memberCode} · {t('payments.week', { week: entry.weekNumber })} ·{' '}
                        {formatDateTime(entry.sentAt, lang)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          entry.status === 'SENT'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-maroon-100 text-maroon-700'
                        }`}
                      >
                        {entry.status === 'SENT'
                          ? `✓ ${t('reminders.statusSENT')}`
                          : t('reminders.statusFAILED')}
                      </span>
                      <a
                        href={buildWhatsAppUrl(entry.phoneNumber, entry.message)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-base text-white"
                        aria-label={t('reminders.resendWhatsApp')}
                        title={t('reminders.resendWhatsApp')}
                      >
                        💬
                      </a>
                    </div>
                  </div>
                  <p className="whitespace-pre-line rounded-xl bg-cream-50 px-3 py-2 text-xs text-maroon-900/90">
                    {entry.message}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-maroon-700/80 shadow-soft">
          {t('reminders.noActiveMembers')}
        </p>
      ) : visibleRows.length === 0 ? (
        <p className="rounded-2xl bg-emerald-50 p-6 text-center font-semibold text-emerald-800 shadow-soft">
          ✓ {t('reminders.noneInFilter')}
        </p>
      ) : (
        <ul className="space-y-3">
          {visibleRows.map((row) => (
            <li key={row.memberId} className="space-y-3 rounded-2xl bg-white p-4 shadow-soft">
              {/* Member header + badges */}
              <div className="flex items-start justify-between gap-2">
                <Link to={`/members/${row.memberId}`} className="min-w-0">
                  <p className="truncate text-base font-bold text-maroon-900">{displayName(row, lang)}</p>
                  <p className="text-xs text-maroon-700/75">
                    {row.memberCode} · {row.phoneNumber}
                  </p>
                </Link>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                  {(row.chittuCount || 1) > 1 && (
                    <span className="rounded-full bg-gold-200 px-2.5 py-0.5 text-xs font-bold text-maroon-900">
                      {t('members.chittuBadge', { count: row.chittuCount })}
                    </span>
                  )}
                  <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-semibold text-maroon-900">
                    {row.preferredLanguage === 'TA' ? t('reminders.langTA') : t('reminders.langEN')}
                  </span>
                  <StatusBadge paid={row.paidThisWeek} />
                </div>
              </div>

              {/* Quick totals + reminded badge */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-3 text-maroon-800/85">
                  <span>{t('reminders.paidSoFar', { amount: formatMoney(row.totalPaid) })}</span>
                  <span
                    className={
                      Number(row.pendingAmount) > 0 ? 'font-semibold text-saffron-600' : 'text-emerald-700'
                    }
                  >
                    {t('reminders.pendingSoFar', { amount: formatMoney(row.pendingAmount) })}
                  </span>
                </div>
                {row.reminded && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                    ✓ {t('reminders.remindedBadge')}
                    {row.lastSentAt ? ` · ${formatDateTime(row.lastSentAt, lang)}` : ''}
                  </span>
                )}
              </div>

              {/* Pre-filled EN/TA message preview */}
              <div className="whitespace-pre-line rounded-xl border border-gold-200 bg-cream-50 px-3 py-2.5 text-xs leading-relaxed text-maroon-900">
                {row.message}
              </div>

              {/* Action buttons: 1-tap WhatsApp, Copy, Call */}
              <div className="flex items-center gap-2">
                <a
                  href={row.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleSendTap(row)}
                  className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold shadow-soft active:scale-[0.98] ${
                    row.reminded
                      ? 'border-2 border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  <span>💬</span>
                  <span>{row.reminded ? t('reminders.resendWhatsApp') : t('reminders.sendWhatsApp')}</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(row)}
                  className="min-h-12 shrink-0 rounded-2xl border-2 border-gold-300 bg-white px-3 text-xs font-semibold text-maroon-800"
                >
                  {copiedId === row.memberId ? `✓ ${t('reminders.copied')}` : `📋 ${t('reminders.copy')}`}
                </button>
                <a
                  href={`tel:${row.phoneNumber}`}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-gold-300 bg-white text-lg"
                  aria-label={t('members.call')}
                  title={t('members.call')}
                >
                  📞
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
