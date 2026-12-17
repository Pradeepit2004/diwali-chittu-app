import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { calculateLoanInterest, getLoan, recordLoanRepayment, settleLoan } from '../../api/loans.js'
import Banner from '../../components/Banner.jsx'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import { Field, inputClass } from '../../components/FormField.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import PaymentModeButtons from '../../components/PaymentModeButtons.jsx'
import ProgressBar from '../../components/ProgressBar.jsx'
import StatCard from '../../components/StatCard.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { displayName, formatDate, formatMoney, formatRate, todayIso } from '../../utils/format.js'
import { loanFieldErrors, loanSaveError } from '../../utils/loanErrors.js'
import { buildLoanReminderMessage, buildWhatsAppUrl } from '../../utils/whatsapp.js'

const AMOUNT_PATTERN = /^\d{1,10}(\.\d{1,2})?$/

function formatElapsed(months, extraDays, t) {
  const m = Number(months) || 0
  const d = Number(extraDays) || 0
  if (m === 0 && d === 0) return t('loans.elapsedToday')
  if (m === 0) return t('loans.elapsedDaysOnly', { days: d })
  if (d === 0) return t('loans.elapsedMonthsOnly', { months: m })
  return t('loans.elapsedMonthsDays', { months: m, days: d })
}

// Single loan page: 2-date interest calculator (loanDate -> closeDate), strict interest caps, flexible repayments
export default function LoanDetailPage() {
  const { id } = useParams()
  const { t, lang } = useLanguage()
  const location = useLocation()
  const navigate = useNavigate()

  const { data, error, loading, reload, setData } = useApiData(() => getLoan(id), [id])

  const [flash, setFlash] = useState(null)
  const [repayType, setRepayType] = useState('SETTLE') // 'SETTLE' | 'INTEREST' | 'PRINCIPAL'

  // Settle & Close state (2 dates: loan.loanDate -> closeDate)
  const [closeDate, setCloseDate] = useState('')
  const [closeCalc, setCloseCalc] = useState(null) // InterestCalculationResponse from backend
  const [calcLoading, setCalcLoading] = useState(false)
  const [settleInterest, setSettleInterest] = useState('')

  // Flexible repayment state
  const [amount, setAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(todayIso())
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [notes, setNotes] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (location.state?.flash) {
      setFlash(location.state.flash)
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.state, location.pathname, navigate])

  // Whenever the admin enters/changes the Close Date, ask backend for exact interest between loanDate and closeDate
  useEffect(() => {
    if (!data?.loan || data.loan.status !== 'ACTIVE' || !closeDate) {
      setCloseCalc(null)
      setSettleInterest('')
      return undefined
    }
    if (closeDate < data.loan.loanDate) {
      setCloseCalc(null)
      setSettleInterest('')
      setFieldErrors((cur) => ({ ...cur, closeDate: t('loans.closeDateBeforeLoan') }))
      return undefined
    }

    let cancelled = false
    setCalcLoading(true)
    setFieldErrors((cur) => ({ ...cur, closeDate: undefined, settleInterest: undefined }))
    calculateLoanInterest(data.loan.id, closeDate)
      .then((calc) => {
        if (cancelled) return
        setCloseCalc(calc)
        setSettleInterest(String(Number(calc.maxInterestPayable)))
      })
      .catch((err) => {
        if (!cancelled) {
          setCloseCalc(null)
          setFormError(loanSaveError(err, t))
        }
      })
      .finally(() => {
        if (!cancelled) setCalcLoading(false)
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeDate, data?.loan?.id, data?.loan?.status, data?.loan?.loanDate, data?.repayments?.length])

  if (loading && !data) return <LoadingScreen />
  if (error && !data) {
    return error.status === 404 ? (
      <div className="space-y-4">
        <Banner tone="error">{t('loans.errors.notFound')}</Banner>
        <Link to="/loans" className="font-semibold text-plum-700 underline">
          {t('loans.backToList')}
        </Link>
      </div>
    ) : (
      <ErrorPanel error={error} onRetry={reload} />
    )
  }

  const { loan, repayments } = data
  const active = loan.status === 'ACTIVE'
  const memberDisplay = displayName({ name: loan.memberName, tamilName: loan.memberTamilName }, lang)
  const repaidPercent =
    Number(loan.principalAmount) > 0 ? (Number(loan.principalRepaid) / Number(loan.principalAmount)) * 100 : 0

  // Strict max interest for standalone Interest-only payment
  const maxInterestTotal = Math.max(Number(loan.interestAccruedUpToDate) || 0, Number(loan.plannedTotalInterest) || 0)
  const maxAllowedInterestOnly = Math.max(0, Number((maxInterestTotal - (Number(loan.interestPaid) || 0)).toFixed(2)))

  // Strict max interest for Settle & Close (exact calculated interest between loanDate and closeDate)
  const maxSettleInterest = closeCalc ? Number(closeCalc.maxInterestPayable) : null

  const clearErr = (field) => setFieldErrors((current) => ({ ...current, [field]: undefined }))

  const settleInterestNum = Number(settleInterest)
  const settleInterestValid =
    closeCalc !== null &&
    AMOUNT_PATTERN.test(settleInterest) &&
    settleInterestNum >= 0 &&
    settleInterestNum <= maxSettleInterest
  const settleExceedsMax =
    closeCalc !== null && AMOUNT_PATTERN.test(settleInterest) && settleInterestNum > maxSettleInterest
  const settleTotal =
    closeCalc !== null && AMOUNT_PATTERN.test(settleInterest) && settleInterestNum >= 0
      ? Number(closeCalc.remainingPrincipal) + settleInterestNum
      : null

  const interestOnlyExceedsMax =
    repayType === 'INTEREST' && AMOUNT_PATTERN.test(amount) && Number(amount) > maxAllowedInterestOnly

  function validateForm() {
    const next = {}
    if (repayType === 'SETTLE') {
      if (!closeDate) {
        next.closeDate = t('loans.closeDateRequired')
      } else if (closeDate < loan.loanDate) {
        next.closeDate = t('loans.closeDateBeforeLoan')
      } else if (!closeCalc) {
        next.closeDate = t('loans.settleCalculating')
      } else if (!(AMOUNT_PATTERN.test(settleInterest) && settleInterestNum >= 0)) {
        next.settleInterest = t('loans.interestCannotBeNegative')
      } else if (settleInterestNum > maxSettleInterest) {
        next.settleInterest = t('loans.interestExceedsCap', { max: formatMoney(maxSettleInterest) })
      }
    } else {
      const num = Number(amount)
      if (!(AMOUNT_PATTERN.test(amount) && num > 0)) {
        next.amount = t('loans.validation.amountInvalid')
      } else if (repayType === 'INTEREST' && num > maxAllowedInterestOnly) {
        next.amount = t('loans.interestExceedsCap', { max: formatMoney(maxAllowedInterestOnly) })
      } else if (repayType === 'PRINCIPAL' && num > Number(loan.remainingPrincipal)) {
        next.amount = t('loans.errors.exceedsPrincipal')
      }

      if (!paymentDate) {
        next.paymentDate = t('loans.validation.dateRequired')
      } else if (paymentDate > todayIso()) {
        next.paymentDate = t('loans.validation.dateFuture')
      } else if (paymentDate < loan.loanDate) {
        next.paymentDate = t('loans.errors.beforeLoanDate')
      }
    }
    if (notes.trim().length > 255) next.notes = t('loans.validation.notesTooLong')
    return next
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    const problems = validateForm()
    if (Object.keys(problems).length > 0) {
      setFieldErrors(problems)
      if (
        (repayType === 'SETTLE' && settleExceedsMax) ||
        (repayType === 'INTEREST' && interestOnlyExceedsMax)
      ) {
        const msg = repayType === 'SETTLE' ? problems.settleInterest : problems.amount
        setFormError(msg)
        window.alert(msg)
      }
      return
    }

    setSaving(true)
    try {
      let updated
      if (repayType === 'SETTLE') {
        updated = await settleLoan(loan.id, {
          closeDate,
          interestAmount: settleInterestNum,
          paymentMode,
          notes: notes.trim() || null,
        })
        setFlash('loans.loanSettledSuccess')
      } else {
        updated = await recordLoanRepayment(loan.id, {
          repaymentType: repayType,
          amount: Number(amount),
          paymentDate,
          paymentMode,
          notes: notes.trim() || null,
        })
        setFlash(updated.loan.status === 'CLOSED' ? 'loans.loanClosedAuto' : 'loans.repaymentSaved')
      }
      setData(updated)
      setAmount('')
      setCloseDate('')
      setCloseCalc(null)
      setNotes('')
      setFieldErrors({})
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      const serverFields = loanFieldErrors(err)
      const translated = {}
      Object.entries(serverFields).forEach(([k, v]) => {
        translated[k] = t(v)
      })
      setFieldErrors((current) => ({ ...current, ...translated }))
      const msg = loanSaveError(err, t)
      setFormError(msg)
      if (err.status === 409 && /exceed/i.test(err.message || '')) {
        window.alert(msg)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          to="/loans"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-xl text-maroon-800 shadow-soft"
          aria-label={t('loans.backToList')}
        >
          ‹
        </Link>
        <h2 className="min-w-0 truncate text-xl font-bold text-maroon-800">{t('loans.detailsTitle')}</h2>
      </div>

      <Banner tone="success" onClose={() => setFlash(null)}>
        {flash ? t(flash) : ''}
      </Banner>
      {!active && (
        <Banner tone="info">{t('loans.closedBanner', { date: formatDate(loan.closedDate, lang) })}</Banner>
      )}

      {/* Member & loan header */}
      <section className="rounded-2xl bg-white p-5 shadow-soft">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {loan.chittuMember && loan.memberId ? (
              <Link to={`/members/${loan.memberId}`} className="text-2xl font-bold text-maroon-900 hover:underline">
                {memberDisplay}
              </Link>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-2xl font-bold text-maroon-900">{memberDisplay}</span>
                <span className="rounded-full bg-plum-100 px-2.5 py-0.5 text-xs font-semibold text-plum-700">
                  {t('loans.nonChittuBadge')}
                </span>
              </div>
            )}
            <p className="mt-1 text-sm text-maroon-700/75">
              {loan.chittuMember ? `${loan.memberCode} · ${loan.memberPhone}` : loan.memberPhone}
            </p>
            <p className="mt-1 text-xs text-maroon-700/70">
              {t('loans.loanDate')}: {formatDate(loan.loanDate, lang)} · {t(`payments.mode${loan.paymentMode}`)} ·{' '}
              {formatRate(loan.monthlyInterestRate)} · {t('loans.monthsShort', { months: loan.durationMonths })}
            </p>
            <p className="mt-0.5 text-xs text-maroon-700/70">
              {t('loans.dueDate')}: {formatDate(loan.dueDate, lang)}
            </p>
            {loan.notes && <p className="mt-2 text-sm text-maroon-800">{loan.notes}</p>}
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
              active ? 'bg-saffron-100 text-saffron-600' : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {active ? t('loans.statusActive') : `✓ ${t('loans.statusClosed')}`}
          </span>
        </div>

        {/* Principal repayment progress */}
        <div className="mt-4">
          <div className="mb-1 flex items-baseline justify-between text-xs font-semibold text-maroon-800">
            <span>{t('loans.principalProgress')}</span>
            <span>
              {t('loans.repaidOf', {
                repaid: formatMoney(loan.principalRepaid),
                principal: formatMoney(loan.principalAmount),
              })}
            </span>
          </div>
          <ProgressBar percent={repaidPercent} label={t('loans.principalProgress')} />
        </div>

        <div className={`mt-4 grid gap-3 ${active ? 'grid-cols-3' : 'grid-cols-1'}`}>
          <a
            href={`tel:${loan.memberPhone}`}
            className="flex min-h-12 items-center justify-center rounded-2xl border-2 border-gold-400 bg-white px-2 text-sm font-semibold text-maroon-800"
          >
            📞 {t('members.call')}
          </a>
          {active && (
            <a
              href={buildWhatsAppUrl(loan.memberPhone, buildLoanReminderMessage(loan))}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 items-center justify-center rounded-2xl bg-emerald-600 px-2 text-sm font-semibold text-white shadow-soft"
            >
              💬 {t('loans.whatsappReminder')}
            </a>
          )}
          {active && (
            <Link
              to={`/loans/${loan.id}/edit`}
              className="flex min-h-12 items-center justify-center rounded-2xl bg-maroon-800 px-2 text-sm font-semibold text-gold-300 shadow-soft"
            >
              ✏️ {t('loans.edit')}
            </Link>
          )}
        </div>
      </section>

      {/* Up-to-date calculation vs Full term plan */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-gold-300 bg-gold-100/70 p-4 shadow-soft">
          <h3 className="text-sm font-bold text-maroon-800">{t('loans.upToDateTitle')}</h3>
          <p className="mt-1 text-xs text-maroon-700/80">
            {t('loans.elapsedLabel', { text: formatElapsed(loan.elapsedMonths, loan.elapsedExtraDays, t) })}
          </p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-maroon-700/80">{t('loans.interestUpToDate')}</dt>
              <dd className="font-semibold text-maroon-900">{formatMoney(loan.interestAccruedUpToDate)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-maroon-700/80">{t('loans.interestDueToday')}</dt>
              <dd className="font-semibold text-saffron-600">{formatMoney(loan.interestDueUpToDate)}</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-gold-300 pt-2 text-base font-bold">
              <dt className="text-maroon-900">{t('loans.payableToday')}</dt>
              <dd className="text-maroon-800">{formatMoney(loan.totalPayableUpToDate)}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-soft">
          <h3 className="text-sm font-bold text-maroon-800">
            {t('loans.termPlanTitle', { months: loan.durationMonths })}
          </h3>
          <p className="mt-1 text-xs text-maroon-700/75">
            {t('loans.dueDate')}: {formatDate(loan.dueDate, lang)}
          </p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-maroon-700/80">{t('loans.originalPrincipal')}</dt>
              <dd className="font-semibold text-maroon-900">{formatMoney(loan.principalAmount)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-maroon-700/80">
                {t('loans.termTotalInterest', { months: loan.durationMonths, amount: '' }).replace(/:\s*$/, '')}
              </dt>
              <dd className="font-semibold text-plum-700">{formatMoney(loan.plannedTotalInterest)}</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-cream-200 pt-2 text-base font-bold">
              <dt className="text-maroon-900">
                {t('loans.afterMonthsPayable', { months: loan.durationMonths, amount: '' }).replace(/:\s*$/, '')}
              </dt>
              <dd className="text-emerald-700">{formatMoney(loan.plannedTotalPayable)}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Loan totals */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t('loans.remainingPrincipal')}
          value={formatMoney(loan.remainingPrincipal)}
          accent={Number(loan.remainingPrincipal) > 0 ? 'text-saffron-600' : 'text-emerald-700'}
        />
        <StatCard
          label={t('loans.monthlyInterest')}
          value={formatMoney(loan.monthlyInterestAmount)}
          hint={`${formatRate(loan.monthlyInterestRate)} / month`}
          accent="text-plum-700"
        />
        <StatCard
          label={t('loans.totalInterestPaid')}
          value={formatMoney(loan.interestPaid)}
          accent="text-emerald-700"
        />
        <StatCard label={t('loans.originalPrincipal')} value={formatMoney(loan.principalAmount)} />
      </section>

      {/* Settle & Close (2-date interest calculator) OR flexible repayment form */}
      {active && (
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h3 className="mb-4 text-lg font-bold text-maroon-800">{t('loans.recordRepayment')}</h3>

          <Banner tone="error" onClose={() => setFormError('')}>
            {formError}
          </Banner>

          <form onSubmit={handleSubmit} noValidate className="mt-3 space-y-4">
            {/* 3 tabs */}
            <div className="grid grid-cols-3 gap-2" role="group" aria-label={t('loans.recordRepayment')}>
              {[
                { key: 'SETTLE', label: t('loans.typeSettle') },
                { key: 'INTEREST', label: t('loans.typeInterest') },
                { key: 'PRINCIPAL', label: t('loans.typePrincipal') },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setRepayType(key)
                    setFieldErrors({})
                    setFormError('')
                  }}
                  aria-pressed={repayType === key}
                  className={`min-h-12 rounded-xl border-2 px-1.5 text-xs font-semibold transition sm:text-sm ${
                    repayType === key
                      ? 'border-gold-400 bg-gold-100 text-maroon-900'
                      : 'border-cream-200 bg-white text-maroon-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {repayType === 'SETTLE' ? (
              <div className="space-y-4">
                {/* Two dates: 1. Payment date (given) + 2. Payment close date */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-1 text-sm font-semibold text-maroon-800">{t('loans.settleLoanDateLabel')}</p>
                    <div className="flex min-h-12 items-center rounded-xl border-2 border-cream-200 bg-cream-100 px-4 font-semibold text-maroon-900">
                      {formatDate(loan.loanDate, lang)}
                    </div>
                  </div>

                  <Field
                    id="closeDate"
                    label={t('loans.settleCloseDateLabel')}
                    error={fieldErrors.closeDate || ''}
                  >
                    <input
                      id="closeDate"
                      type="date"
                      min={loan.loanDate}
                      value={closeDate}
                      onChange={(e) => {
                        setCloseDate(e.target.value)
                        clearErr('closeDate')
                        setFormError('')
                      }}
                      disabled={saving}
                      className={inputClass(fieldErrors.closeDate)}
                    />
                  </Field>
                </div>

                {/* Quick 1-tap close date chips */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCloseDate(todayIso())}
                    className="min-h-9 rounded-full bg-cream-200 px-3 text-xs font-semibold text-maroon-900"
                  >
                    {t('loans.settleTodayChip')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCloseDate(loan.dueDate)}
                    className="min-h-9 rounded-full bg-gold-100 px-3 text-xs font-semibold text-maroon-900"
                  >
                    {t('loans.settleDueDateChip', { date: formatDate(loan.dueDate, lang) })}
                  </button>
                </div>

                {!closeDate ? (
                  <p className="rounded-xl bg-cream-100 px-4 py-3 text-center text-sm font-medium text-maroon-800">
                    {t('loans.settleEnterCloseDate')}
                  </p>
                ) : calcLoading ? (
                  <p className="rounded-xl bg-cream-100 px-4 py-3 text-center text-sm text-maroon-700">
                    {t('loans.settleCalculating')}
                  </p>
                ) : (
                  closeCalc && (
                    <>
                      {/* Calculated interest summary box for loanDate -> closeDate */}
                      <div className="space-y-1.5 rounded-2xl border border-gold-300 bg-gold-100/80 p-4 text-sm text-maroon-900">
                        <p className="font-bold text-maroon-800">
                          {t('loans.settleCalculatedTitle', {
                            from: formatDate(closeCalc.loanDate, lang),
                            to: formatDate(closeCalc.closeDate, lang),
                          })}
                        </p>
                        <p className="text-xs text-maroon-700/85">
                          {t('loans.elapsedLabel', {
                            text: formatElapsed(closeCalc.elapsedMonths, closeCalc.elapsedExtraDays, t),
                          })}
                        </p>
                        <div className="flex justify-between pt-1">
                          <span>{t('loans.settlePrincipalFixed')}</span>
                          <span className="font-bold">{formatMoney(closeCalc.remainingPrincipal)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>{t('loans.interestUpToDate')}</span>
                          <span className="font-bold text-plum-700">{formatMoney(closeCalc.calculatedInterest)}</span>
                        </div>
                        {Number(closeCalc.interestAlreadyPaid) > 0 && (
                          <div className="flex justify-between text-xs text-emerald-800">
                            <span>{t('loans.totalInterestPaid')}</span>
                            <span className="font-semibold">−{formatMoney(closeCalc.interestAlreadyPaid)}</span>
                          </div>
                        )}
                      </div>

                      <Field
                        id="settleInterest"
                        label={t('loans.settleInterestLabel')}
                        hint={t('loans.settleMaxInterestHint', { amount: formatMoney(maxSettleInterest) })}
                        error={
                          fieldErrors.settleInterest ||
                          (settleExceedsMax
                            ? t('loans.interestExceedsCap', { max: formatMoney(maxSettleInterest) })
                            : '')
                        }
                      >
                        <input
                          id="settleInterest"
                          type="text"
                          inputMode="decimal"
                          value={settleInterest}
                          onChange={(e) => {
                            setSettleInterest(e.target.value.trim())
                            clearErr('settleInterest')
                          }}
                          disabled={saving}
                          className={inputClass(fieldErrors.settleInterest || settleExceedsMax)}
                        />
                      </Field>

                      {settleInterestValid && settleTotal !== null && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center">
                          <p className="text-sm font-bold text-emerald-800">
                            {t('loans.settleSummary', {
                              total: formatMoney(settleTotal),
                              principal: formatMoney(closeCalc.remainingPrincipal),
                              interest: formatMoney(settleInterestNum),
                            })}
                          </p>
                          <p className="mt-1 text-xs text-emerald-700">{t('loans.settleAddedNote')}</p>
                        </div>
                      )}
                    </>
                  )
                )}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {repayType === 'INTEREST' ? (
                    <>
                      {Number(loan.interestDueUpToDate) > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setAmount(String(Number(loan.interestDueUpToDate)))
                            clearErr('amount')
                          }}
                          className="min-h-9 rounded-full bg-saffron-100 px-4 text-xs font-semibold text-saffron-600"
                        >
                          {t('loans.fillUpToDateInterest', { amount: formatMoney(loan.interestDueUpToDate) })}
                        </button>
                      )}
                      {maxAllowedInterestOnly > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const fill = Math.min(Number(loan.monthlyInterestAmount), maxAllowedInterestOnly)
                            setAmount(String(Number(fill.toFixed(2))))
                            clearErr('amount')
                          }}
                          className="min-h-9 rounded-full bg-gold-100 px-4 text-xs font-semibold text-maroon-900"
                        >
                          {t('loans.fillMonthlyInterest', {
                            amount: formatMoney(Math.min(Number(loan.monthlyInterestAmount), maxAllowedInterestOnly)),
                          })}
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAmount(String(Number(loan.remainingPrincipal)))
                        clearErr('amount')
                      }}
                      className="min-h-9 rounded-full bg-gold-100 px-4 text-xs font-semibold text-maroon-900"
                    >
                      {t('loans.fillFullPrincipal', { amount: formatMoney(loan.remainingPrincipal) })}
                    </button>
                  )}
                </div>

                {repayType === 'PRINCIPAL' && (
                  <p className="text-xs text-maroon-700/75">{t('loans.willCloseHint')}</p>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    id="repayAmount"
                    label={t('loans.amount')}
                    hint={
                      repayType === 'INTEREST'
                        ? t('loans.interestMaxHint', { amount: formatMoney(maxAllowedInterestOnly) })
                        : ''
                    }
                    error={
                      fieldErrors.amount ||
                      (interestOnlyExceedsMax
                        ? t('loans.interestExceedsCap', { max: formatMoney(maxAllowedInterestOnly) })
                        : '')
                    }
                  >
                    <input
                      id="repayAmount"
                      type="text"
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value.trim())
                        clearErr('amount')
                      }}
                      disabled={saving}
                      className={inputClass(fieldErrors.amount || interestOnlyExceedsMax)}
                    />
                  </Field>

                  <Field
                    id="repayDate"
                    label={t('loans.paymentDate')}
                    error={fieldErrors.paymentDate || ''}
                  >
                    <input
                      id="repayDate"
                      type="date"
                      min={loan.loanDate}
                      max={todayIso()}
                      value={paymentDate}
                      onChange={(e) => {
                        setPaymentDate(e.target.value)
                        clearErr('paymentDate')
                      }}
                      disabled={saving}
                      className={inputClass(fieldErrors.paymentDate)}
                    />
                  </Field>
                </div>
              </>
            )}

            <div>
              <p className="mb-1 text-sm font-semibold text-maroon-800">{t('loans.paymentMode')}</p>
              <PaymentModeButtons value={paymentMode} onChange={setPaymentMode} />
            </div>

            <Field id="repayNotes" label={t('loans.notes')} error={fieldErrors.notes || ''}>
              <input
                id="repayNotes"
                type="text"
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value)
                  clearErr('notes')
                }}
                disabled={saving}
                className={inputClass(fieldErrors.notes)}
              />
            </Field>

            <button
              type="submit"
              disabled={saving || (repayType === 'SETTLE' && (!closeCalc || calcLoading))}
              className="min-h-14 w-full rounded-2xl bg-maroon-800 text-lg font-semibold text-gold-300 shadow-soft active:scale-[0.98] disabled:opacity-60"
            >
              {saving
                ? t('loans.saving')
                : repayType === 'SETTLE' && settleTotal !== null
                  ? t('loans.settleButton', { total: formatMoney(settleTotal) })
                  : t('loans.saveRepayment')}
            </button>
          </form>
        </section>
      )}

      {/* Repayment history */}
      <section className="rounded-2xl bg-white p-5 shadow-soft">
        <h3 className="mb-3 font-semibold text-maroon-800">{t('loans.historyTitle')}</h3>
        {repayments.length === 0 ? (
          <p className="py-3 text-sm text-maroon-700/75">{t('loans.noRepayments')}</p>
        ) : (
          <ul className="divide-y divide-cream-200">
            {repayments.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      r.repaymentType === 'INTEREST'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-gold-100 text-maroon-900'
                    }`}
                  >
                    {t(`loans.type${r.repaymentType}`)}
                  </span>
                  <p className="mt-1 text-xs text-maroon-700/75">
                    {formatDate(r.paymentDate, lang)} · {t(`payments.mode${r.paymentMode}`)}
                    {r.notes ? ` · ${r.notes}` : ''}
                  </p>
                </div>
                <span className="shrink-0 font-bold text-emerald-700">{formatMoney(r.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
