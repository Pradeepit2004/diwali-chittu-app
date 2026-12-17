import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { deactivateMember, getMember, reactivateMember } from '../../api/members.js'
import { deleteMemberWeekPayments } from '../../api/payments.js'
import { fetchMemberReports, fetchSummary } from '../../api/reports.js'
import Banner from '../../components/Banner.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import MemberStatusBadge from '../../components/MemberStatusBadge.jsx'
import StatCard from '../../components/StatCard.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { memberSaveError } from '../../utils/memberErrors.js'
import { paymentSaveError } from '../../utils/paymentErrors.js'
import { displayName, formatDate, formatMoney, formatRupees } from '../../utils/format.js'

// Member profile + payment summary + week-by-week grid + deactivate / reactivate
export default function MemberDetailPage() {
  const { id } = useParams()
  const memberId = Number(id)
  const { t, lang } = useLanguage()
  const location = useLocation()
  const navigate = useNavigate()

  // Member, their paid/pending weeks, and the scheme totals (current week, total weeks)
  const { data, error, loading, reload } = useApiData(
    () =>
      Promise.all([getMember(memberId), fetchMemberReports({ activeOnly: false }), fetchSummary()]).then(
        ([member, reports, summary]) => ({
          member,
          report: reports.members.find((row) => row.id === memberId) || null,
          summary,
        }),
      ),
    [memberId],
  )

  const [flash, setFlash] = useState(null)
  const [actionError, setActionError] = useState('')
  const [confirm, setConfirm] = useState(null) // 'deactivate' | 'reactivate' | null
  const [busy, setBusy] = useState(false)
  const [deleteMode, setDeleteMode] = useState(false)
  const [weeksToDelete, setWeeksToDelete] = useState(() => new Set())
  const [confirmDeleteWeeks, setConfirmDeleteWeeks] = useState(false)
  const [deletingWeeks, setDeletingWeeks] = useState(false)

  // Show "Member saved." once after coming back from the form, then clear it from history
  useEffect(() => {
    if (location.state?.flash) {
      setFlash(location.state.flash)
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.state, location.pathname, navigate])

  async function runAction() {
    setBusy(true)
    setActionError('')
    try {
      if (confirm === 'deactivate') {
        await deactivateMember(memberId)
        setFlash('members.deactivated')
      } else {
        await reactivateMember(memberId)
        setFlash('members.reactivated')
      }
      setConfirm(null)
      reload()
    } catch (err) {
      setConfirm(null)
      setActionError(memberSaveError(err, t))
    } finally {
      setBusy(false)
    }
  }

  function toggleWeekForDelete(week) {
    setWeeksToDelete((current) => {
      const next = new Set(current)
      if (next.has(week)) next.delete(week)
      else next.add(week)
      return next
    })
  }

  async function runDeleteSelectedWeeks() {
    const list = [...weeksToDelete].sort((a, b) => a - b)
    if (list.length === 0) return
    setDeletingWeeks(true)
    setActionError('')
    try {
      const result = await deleteMemberWeekPayments(memberId, list)
      setConfirmDeleteWeeks(false)
      setDeleteMode(false)
      setWeeksToDelete(new Set())
      setFlash({ key: 'payments.deletedMany', vars: { count: result?.deletedCount ?? list.length } })
      reload()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setConfirmDeleteWeeks(false)
      setActionError(paymentSaveError(err, t))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setDeletingWeeks(false)
    }
  }

  if (loading && !data) return <LoadingScreen />
  if (error && !data) {
    return error.status === 404 ? (
      <div className="space-y-4">
        <Banner tone="error">{t('members.notFound')}</Banner>
        <Link to="/members" className="font-semibold text-plum-700 underline">
          {t('members.backToList')}
        </Link>
      </div>
    ) : (
      <ErrorPanel error={error} onRetry={reload} />
    )
  }

  const { member, report, summary } = data
  const name = displayName(member, lang)
  const totalWeeks = summary.totalWeeks
  const dueUpTo = report?.upToWeek ?? summary.currentWeek
  const paidWeeks = new Set(report?.paidWeeks ?? [])
  const partialWeeks = new Set(report?.partialWeeks ?? [])
  const hasAnyRecordedWeeks = paidWeeks.size + partialWeeks.size > 0

  return (
    <div className="space-y-4">
      {/* Title row */}
      <div className="flex items-center gap-3">
        <Link
          to="/members"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-xl text-maroon-800 shadow-soft"
          aria-label={t('members.backToList')}
        >
          ‹
        </Link>
        <h2 className="min-w-0 truncate text-xl font-bold text-maroon-800">{t('members.details')}</h2>
      </div>

      <Banner tone="success" onClose={() => setFlash(null)}>
        {flash ? (typeof flash === 'string' ? t(flash) : t(flash.key, flash.vars)) : ''}
      </Banner>
      <Banner tone="error" onClose={() => setActionError('')}>
        {actionError}
      </Banner>

      {/* Profile card */}
      <section className="rounded-2xl bg-white p-5 shadow-soft">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-2xl font-bold text-maroon-900">{name}</p>
            {member.tamilName && (
              <p className="text-maroon-700/80">{lang === 'TA' ? member.name : member.tamilName}</p>
            )}
            <p className="mt-1 text-sm text-maroon-700/70">{member.memberCode}</p>
          </div>
          <MemberStatusBadge active={member.active} />
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-maroon-700/70">{t('members.phone')}</dt>
            <dd className="font-medium">{member.phoneNumber}</dd>
          </div>
          <div>
            <dt className="text-maroon-700/70">{t('members.language')}</dt>
            <dd className="font-medium">{member.preferredLanguage === 'TA' ? 'தமிழ்' : 'English'}</dd>
          </div>
          <div>
            <dt className="text-maroon-700/70">{t('members.chittuCount')}</dt>
            <dd className="font-semibold text-maroon-900">
              {(member.chittuCount || 1) > 1
                ? t('members.chittuBadge', { count: member.chittuCount })
                : t('members.chittuSingle')}{' '}
              · {t('members.weeklyAmountShort', { amount: formatMoney((member.chittuCount || 1) * Number(summary.weeklyAmount)) })}
            </dd>
          </div>
          <div>
            <dt className="text-maroon-700/70">{t('members.joinDate')}</dt>
            <dd className="font-medium">{formatDate(member.joinDate, lang)}</dd>
          </div>
          {member.address && (
            <div>
              <dt className="text-maroon-700/70">{t('members.address').replace(/\s*\(.*\)$/, '')}</dt>
              <dd className="font-medium">{member.address}</dd>
            </div>
          )}
        </dl>

        {/* Actions */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <a
            href={`tel:${member.phoneNumber}`}
            className="flex min-h-12 items-center justify-center rounded-2xl border-2 border-gold-400 bg-white font-semibold text-maroon-800"
          >
            📞 {t('members.call')}
          </a>
          <Link
            to={`/members/${member.id}/edit`}
            className="flex min-h-12 items-center justify-center rounded-2xl bg-maroon-800 font-semibold text-gold-300 shadow-soft"
          >
            ✏️ {t('members.edit')}
          </Link>
          <button
            type="button"
            onClick={() => setConfirm(member.active ? 'deactivate' : 'reactivate')}
            className={`col-span-2 min-h-12 rounded-2xl border-2 font-semibold sm:col-span-1 ${
              member.active
                ? 'border-maroon-200 bg-maroon-50 text-maroon-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {member.active ? t('members.deactivate') : t('members.reactivate')}
          </button>
        </div>
      </section>

      {/* Payment summary */}
      {report && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <h3 className="font-semibold text-maroon-800">{t('members.paymentSummary')}</h3>
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/payments?tab=history&memberId=${member.id}`}
                className="flex min-h-10 items-center rounded-full border-2 border-gold-400 bg-white px-4 text-sm font-semibold text-maroon-800"
              >
                {t('payments.viewHistory')}
              </Link>
              {member.active && (
                <>
                  <Link
                    to={`/payments/new?memberId=${member.id}`}
                    className="flex min-h-10 items-center rounded-full bg-maroon-800 px-4 text-sm font-semibold text-gold-300 shadow-soft"
                  >
                    + {t('payments.record')}
                  </Link>
                  <Link
                    to={`/loans/new?memberId=${member.id}`}
                    className="flex min-h-10 items-center rounded-full bg-plum-700 px-4 text-sm font-semibold text-gold-200 shadow-soft"
                  >
                    🤝 {t('loans.giveLoan')}
                  </Link>
                </>
              )}
            </div>
          </div>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label={t('members.weeksPaid')}
              value={`${report.weeksPaid} / ${totalWeeks}`}
              hint={partialWeeks.size > 0 ? t('members.partialCountHint', { count: partialWeeks.size }) : undefined}
              accent="text-plum-700"
            />
            <StatCard label={t('members.totalPaid')} value={formatRupees(report.totalPaid)} accent="text-emerald-700" />
            <StatCard
              label={t('members.pendingWeeks')}
              value={report.pendingCount}
              accent={report.pendingCount > 0 ? 'text-saffron-600' : 'text-emerald-700'}
            />
            <StatCard
              label={t('members.pendingAmount')}
              value={formatMoney(report.pendingAmount)}
              accent={Number(report.pendingAmount) > 0 ? 'text-saffron-600' : 'text-emerald-700'}
            />
          </section>

          {/* Week grid: green = paid, gold = partial, orange = due but unpaid, cream = upcoming */}
          <section className="rounded-2xl bg-white p-5 shadow-soft">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-maroon-800">{t('members.weekGrid', { total: totalWeeks })}</h3>
              {hasAnyRecordedWeeks && (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteMode((v) => !v)
                    setWeeksToDelete(new Set())
                  }}
                  className={`min-h-9 rounded-full px-3 text-xs font-semibold transition ${
                    deleteMode
                      ? 'bg-maroon-800 text-gold-300'
                      : 'border border-maroon-200 bg-maroon-50 text-maroon-700'
                  }`}
                >
                  {deleteMode ? t('payments.cancelRemove') : `🗑️ ${t('payments.removeWrongWeeks')}`}
                </button>
              )}
            </div>

            {deleteMode && (
              <p className="mb-3 rounded-xl bg-maroon-50 px-3 py-2 text-xs font-medium text-maroon-800">
                {t('payments.tapGreenToDelete')}
              </p>
            )}

            <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-13">
              {Array.from({ length: totalWeeks }, (_, index) => index + 1).map((week) => {
                const paid = paidWeeks.has(week)
                const partial = partialWeeks.has(week)
                const hasPayment = paid || partial
                const due = week <= dueUpTo
                const markedForDelete = deleteMode && weeksToDelete.has(week)
                const style = markedForDelete
                  ? 'bg-maroon-700 text-white ring-2 ring-maroon-900'
                  : paid
                    ? 'bg-emerald-500 text-white'
                    : partial
                      ? 'bg-gold-200 text-maroon-900 ring-2 ring-saffron-500'
                      : due
                        ? 'bg-saffron-100 text-saffron-600 ring-1 ring-saffron-400'
                        : 'bg-cream-100 text-maroon-700/50'

                if (deleteMode && hasPayment) {
                  return (
                    <button
                      key={week}
                      type="button"
                      onClick={() => toggleWeekForDelete(week)}
                      aria-pressed={markedForDelete}
                      className={`flex aspect-square items-center justify-center rounded-lg text-xs font-bold transition ${style}`}
                      title={`${week}`}
                    >
                      {markedForDelete ? `✕` : week}
                    </button>
                  )
                }

                return (
                  <div
                    key={week}
                    className={`flex aspect-square items-center justify-center rounded-lg text-xs font-semibold ${style}`}
                    title={`${week}`}
                  >
                    {week}
                  </div>
                )
              })}
            </div>

            {deleteMode && weeksToDelete.size > 0 && (
              <button
                type="button"
                onClick={() => setConfirmDeleteWeeks(true)}
                disabled={deletingWeeks}
                className="mt-4 min-h-12 w-full rounded-2xl bg-maroon-700 font-semibold text-white shadow-soft active:scale-[0.99] disabled:opacity-60"
              >
                🗑️ {t('payments.deleteSelectedWeeks', { count: weeksToDelete.size })}
              </button>
            )}

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-maroon-700/80">
              <span className="flex items-center gap-1">
                <span className="h-3 w-3 rounded bg-emerald-500" /> {t('members.legendPaid')}
              </span>
              <span className="flex items-center gap-1">
                <span className="h-3 w-3 rounded bg-gold-200 ring-1 ring-saffron-500" /> {t('members.legendPartial')}
              </span>
              <span className="flex items-center gap-1">
                <span className="h-3 w-3 rounded bg-saffron-100 ring-1 ring-saffron-400" /> {t('members.legendPending')}
              </span>
              <span className="flex items-center gap-1">
                <span className="h-3 w-3 rounded bg-cream-100 ring-1 ring-cream-200" /> {t('members.legendUpcoming')}
              </span>
            </div>
          </section>
        </>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm === 'deactivate'
            ? t('members.confirmDeactivateTitle', { name })
            : t('members.confirmReactivateTitle', { name })
        }
        message={confirm === 'deactivate' ? t('members.confirmDeactivateText') : t('members.confirmReactivateText')}
        confirmLabel={confirm === 'deactivate' ? t('members.deactivate') : t('members.reactivate')}
        cancelLabel={t('members.cancel')}
        danger={confirm === 'deactivate'}
        busy={busy}
        onConfirm={runAction}
        onCancel={() => setConfirm(null)}
      />

      <ConfirmDialog
        open={confirmDeleteWeeks}
        title={t('payments.confirmDeleteWeeksTitle', { count: weeksToDelete.size, name })}
        message={t('payments.confirmDeleteWeeksText', {
          weeks: [...weeksToDelete].sort((a, b) => a - b).join(', '),
        })}
        confirmLabel={deletingWeeks ? t('payments.deleting') : t('payments.delete')}
        cancelLabel={t('payments.cancel')}
        danger
        busy={deletingWeeks}
        onConfirm={runDeleteSelectedWeeks}
        onCancel={() => setConfirmDeleteWeeks(false)}
      />
    </div>
  )
}
