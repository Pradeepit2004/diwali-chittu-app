import { Link, useNavigate, useParams } from 'react-router'
import { fetchWeekReminders, logReminderSent } from '../../api/reminders.js'
import { fetchSummary, fetchWeekPending } from '../../api/reports.js'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { displayName, formatMoney, formatRupees } from '../../utils/format.js'

// Who has not paid (or partially paid) a given week (/reports/weeks/:week)
// Styled in the matching Royal Peacock-Teal & Gold Report theme
export default function WeekPendingPage() {
  const { week: weekParam } = useParams()
  const week = Number(weekParam)
  const { t, lang } = useLanguage()
  const navigate = useNavigate()

  const { data, error, loading, reload, setData } = useApiData(
    () =>
      Promise.all([fetchWeekPending(week), fetchSummary(), fetchWeekReminders(week)]).then(
        ([report, summary, reminders]) => ({ report, summary, reminders }),
      ),
    [week],
  )

  if (loading && !data) return <LoadingScreen />
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />

  const { report, summary, reminders } = data
  const totalWeeks = summary.totalWeeks
  const reminderByMember = new Map((reminders?.members ?? []).map((r) => [r.memberId, r]))

  async function handleQuickWhatsApp(row) {
    try {
      const saved = await logReminderSent({
        memberId: row.memberId,
        weekNumber: row.weekNumber,
        message: row.message,
      })
      setData((current) => {
        if (!current?.reminders) return current
        return {
          ...current,
          reminders: {
            ...current.reminders,
            members: current.reminders.members.map((m) =>
              m.memberId === row.memberId ? { ...m, reminded: true, lastSentAt: saved.sentAt } : m,
            ),
          },
        }
      })
    } catch {
      // Non-blocking; WhatsApp tab still opens cleanly
    }
  }

  return (
    <div className="space-y-4">
      {/* Matching Royal Peacock-Teal Hero Header */}
      <section className="rounded-3xl bg-gradient-to-br from-peacock-900 via-peacock-800 to-peacock-600 p-4 text-white shadow-ledger print:border print:border-peacock-200 print:bg-white print:text-peacock-900 print:shadow-none">
        <div className="flex items-center gap-3">
          <Link
            to="/reports?tab=weeks"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-xl text-gold-300 hover:bg-white/25 print:hidden"
            aria-label={t('reports.backToReports')}
          >
            ‹
          </Link>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-extrabold text-white sm:text-xl print:text-peacock-900">
              {t('reports.pendingTitle', { week })}
            </h2>
            <p className="text-xs text-peacock-100/90 print:text-peacock-700">
              {report.pendingCount === 0
                ? t('reports.everyonePaid')
                : t('reports.pendingSummary', {
                    count: report.pendingCount,
                    total: report.activeMembers,
                    amount: formatRupees(report.pendingAmount),
                  })}
            </p>
          </div>
          {report.pendingCount > 0 && (
            <Link
              to={`/reminders?week=${week}`}
              className="hidden shrink-0 rounded-full bg-gold-400 px-3.5 py-2 text-xs font-bold text-peacock-900 sm:inline-flex print:hidden"
            >
              💬 {t('reports.openReminders')}
            </Link>
          )}
        </div>

        {/* Previous / next week inside hero */}
        <div className="mt-3 grid grid-cols-2 gap-2 print:hidden">
          <button
            type="button"
            onClick={() => navigate(`/reports/weeks/${week - 1}`)}
            disabled={week <= 1}
            className="min-h-10 rounded-xl bg-white/15 text-sm font-semibold text-gold-200 hover:bg-white/20 disabled:opacity-35"
          >
            ‹ {t('payments.prevWeek')}
          </button>
          <button
            type="button"
            onClick={() => navigate(`/reports/weeks/${week + 1}`)}
            disabled={week >= totalWeeks}
            className="min-h-10 rounded-xl bg-white/15 text-sm font-semibold text-gold-200 hover:bg-white/20 disabled:opacity-35"
          >
            {t('payments.nextWeek')} ›
          </button>
        </div>
      </section>

      {!report.due && (
        <p className="rounded-xl border border-gold-300 bg-gold-100 px-4 py-3 text-sm font-medium text-maroon-800">
          {t('reports.notDueYet')}
        </p>
      )}

      {report.pendingCount === 0 ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center font-bold text-emerald-800 shadow-sm">
          ✓ {t('reports.everyonePaid')}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-peacock-200 bg-peacock-50 px-4 py-3 text-sm font-semibold text-peacock-900 sm:hidden">
            <span>{formatRupees(report.pendingAmount)}</span>
            <Link to={`/reminders?week=${week}`} className="text-xs font-bold text-peacock-700 underline print:hidden">
              💬 {t('reports.openReminders')} ›
            </Link>
          </div>

          <ul className="space-y-2.5">
            {report.members.map((m) => {
              const rem = reminderByMember.get(m.id)
              const isPartial = Number(m.paidAmount) > 0 && m.paymentId
              return (
                <li
                  key={m.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border border-peacock-100 border-l-4 ${
                    isPartial ? 'border-l-gold-500' : 'border-l-saffron-500'
                  } bg-white p-4 shadow-ledger print:break-inside-avoid print:shadow-none`}
                >
                  <Link to={`/members/${m.id}`} className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-peacock-800 px-2 py-0.5 text-[11px] font-bold text-gold-300">
                        {m.memberCode}
                      </span>
                      <p className="truncate font-bold text-peacock-900">{displayName(m, lang)}</p>
                      {(m.chittuCount || 1) > 1 && (
                        <span className="shrink-0 rounded-full bg-gold-200 px-2 py-0.5 text-[11px] font-bold text-maroon-900">
                          {t('members.chittuBadge', { count: m.chittuCount })}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-peacock-700/80">
                      {m.phoneNumber}
                      {isPartial
                        ? ` · ${t('payments.partialBalance', {
                            paid: formatMoney(m.paidAmount),
                            due: formatMoney(m.pendingAmount),
                          })}`
                        : ` · ${formatMoney(m.pendingAmount || m.memberWeeklyAmount)}`}
                      {rem?.reminded ? ` · ✓ ${t('reminders.remindedBadge')}` : ''}
                    </p>
                  </Link>
                  <div className="flex shrink-0 gap-2 print:hidden">
                    {rem && (
                      <a
                        href={rem.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleQuickWhatsApp(rem)}
                        className={`flex h-11 w-11 items-center justify-center rounded-xl text-lg ${
                          rem.reminded
                            ? 'border-2 border-emerald-600 bg-emerald-50 text-emerald-700'
                            : 'bg-emerald-600 text-white'
                        }`}
                        aria-label={t('reports.whatsapp')}
                        title={t('reports.whatsapp')}
                      >
                        💬
                      </a>
                    )}
                    <a
                      href={`tel:${m.phoneNumber}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-peacock-200 bg-peacock-50 text-lg"
                      aria-label={t('members.call')}
                      title={t('members.call')}
                    >
                      📞
                    </a>
                    <Link
                      to={
                        isPartial
                          ? `/payments/${m.paymentId}/edit`
                          : `/payments/new?memberId=${m.id}&week=${week}`
                      }
                      className="flex h-11 items-center rounded-xl bg-peacock-800 px-3 text-sm font-bold text-gold-300 shadow-sm"
                    >
                      {isPartial ? `✏️ ${t('reports.complete')}` : `+ ${t('reports.record')}`}
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
