import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { deactivateMember, getMember, reactivateMember } from '../../api/members.js'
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
        {flash ? t(flash) : ''}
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
            <StatCard label={t('members.weeksPaid')} value={`${report.weeksPaid} / ${totalWeeks}`} accent="text-plum-700" />
            <StatCard label={t('members.totalPaid')} value={formatRupees(report.totalPaid)} accent="text-emerald-700" />
            <StatCard
              label={t('members.pendingWeeks')}
              value={report.pendingCount}
              accent={report.pendingCount > 0 ? 'text-saffron-600' : 'text-emerald-700'}
            />
            <StatCard
              label={t('members.pendingAmount')}
              value={formatRupees(report.pendingAmount)}
              accent={report.pendingCount > 0 ? 'text-saffron-600' : 'text-emerald-700'}
            />
          </section>

          {/* Week grid: green = paid, orange = due but unpaid, grey = upcoming */}
          <section className="rounded-2xl bg-white p-5 shadow-soft">
            <h3 className="mb-3 font-semibold text-maroon-800">{t('members.weekGrid', { total: totalWeeks })}</h3>
            <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-13">
              {Array.from({ length: totalWeeks }, (_, index) => index + 1).map((week) => {
                const paid = paidWeeks.has(week)
                const due = week <= dueUpTo
                const style = paid
                  ? 'bg-emerald-500 text-white'
                  : due
                    ? 'bg-saffron-100 text-saffron-600 ring-1 ring-saffron-400'
                    : 'bg-cream-100 text-maroon-700/50'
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
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-maroon-700/80">
              <span className="flex items-center gap-1">
                <span className="h-3 w-3 rounded bg-emerald-500" /> {t('members.legendPaid')}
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
    </div>
  )
}
