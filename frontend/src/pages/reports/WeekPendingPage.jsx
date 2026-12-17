import { Link, useNavigate, useParams } from 'react-router'
import { fetchWeekReminders, logReminderSent } from '../../api/reminders.js'
import { fetchSummary, fetchWeekPending } from '../../api/reports.js'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { displayName, formatMoney, formatRupees } from '../../utils/format.js'

// Who has not paid a given week (/reports/weeks/:week), with Call and Record buttons for follow-up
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
  // e.g. /reports/weeks/60 -> backend says "Week number must be between 1 and 52"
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
      <div className="flex items-center gap-3">
        <Link
          to="/reports"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-xl text-maroon-800 shadow-soft print:hidden"
          aria-label={t('reports.backToReports')}
        >
          ‹
        </Link>
        <h2 className="min-w-0 text-xl font-bold text-maroon-800">{t('reports.pendingTitle', { week })}</h2>
      </div>

      {/* Previous / next week */}
      <div className="grid grid-cols-2 gap-3 print:hidden">
        <button
          type="button"
          onClick={() => navigate(`/reports/weeks/${week - 1}`)}
          disabled={week <= 1}
          className="min-h-11 rounded-2xl bg-white font-semibold text-maroon-800 shadow-soft disabled:opacity-40"
        >
          ‹ {t('payments.prevWeek')}
        </button>
        <button
          type="button"
          onClick={() => navigate(`/reports/weeks/${week + 1}`)}
          disabled={week >= totalWeeks}
          className="min-h-11 rounded-2xl bg-white font-semibold text-maroon-800 shadow-soft disabled:opacity-40"
        >
          {t('payments.nextWeek')} ›
        </button>
      </div>

      {!report.due && (
        <p className="rounded-xl bg-gold-100 px-4 py-3 text-sm font-medium text-maroon-800">{t('reports.notDueYet')}</p>
      )}

      {report.pendingCount === 0 ? (
        <p className="rounded-2xl bg-emerald-50 p-6 text-center font-semibold text-emerald-800 shadow-soft">
          ✓ {t('reports.everyonePaid')}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-saffron-100 px-4 py-3 text-sm font-semibold text-maroon-900">
            <span>
              {t('reports.pendingSummary', {
                count: report.pendingCount,
                total: report.activeMembers,
                amount: formatRupees(report.pendingAmount),
              })}
            </span>
            <Link
              to={`/reminders?week=${week}`}
              className="text-xs font-bold text-emerald-800 underline print:hidden"
            >
              💬 {t('reports.openReminders')} ›
            </Link>
          </div>

          <ul className="space-y-2">
            {report.members.map((m) => {
              const rem = reminderByMember.get(m.id)
              const isPartial = Number(m.paidAmount) > 0 && m.paymentId
              return (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-soft print:break-inside-avoid print:shadow-none"
                >
                  <Link to={`/members/${m.id}`} className="min-w-0">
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
                      {isPartial
                        ? ` · ${t('payments.partialBalance', {
                            paid: formatMoney(m.paidAmount),
                            due: formatMoney(m.pendingAmount),
                          })}`
                        : (m.chittuCount || 1) > 1 && m.memberWeeklyAmount
                          ? ` · ${formatMoney(m.memberWeeklyAmount)}`
                          : ''}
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
                      className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-gold-400 bg-white text-lg"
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
                      className="flex h-11 items-center rounded-xl bg-maroon-800 px-3 text-sm font-semibold text-gold-300"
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
