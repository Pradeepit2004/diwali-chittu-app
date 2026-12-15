import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { listMembers } from '../../api/members.js'
import { createPayment, listPayments } from '../../api/payments.js'
import { fetchSummary } from '../../api/reports.js'
import Banner from '../../components/Banner.jsx'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import { Field, inputClass } from '../../components/FormField.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import PaymentModeButtons from '../../components/PaymentModeButtons.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { displayName, formatMoney, formatRupees, todayIso } from '../../utils/format.js'
import { paymentFieldErrors, paymentSaveError } from '../../utils/paymentErrors.js'

const AMOUNT_PATTERN = /^\d{1,8}(\.\d{1,2})?$/

const loadBase = () => Promise.all([listMembers(), fetchSummary()]).then(([members, summary]) => ({ members, summary }))

// Record payment (/payments/new?memberId=&week=).
// Several weeks can be ticked at once; each week is saved as its own record (one per member per week).
export default function PaymentFormPage() {
  const { t, lang } = useLanguage()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const initialWeek = Number(params.get('week')) || null

  const base = useApiData(loadBase)
  const [memberId, setMemberId] = useState(params.get('memberId') || '')
  const [selected, setSelected] = useState(() => new Set(initialWeek ? [initialWeek] : []))
  const [amount, setAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(todayIso())
  const [mode, setMode] = useState('CASH')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [progress, setProgress] = useState(null) // { done, count } while saving

  // Weeks this member has already paid (shown green and locked)
  const paid = useApiData(() => (memberId ? listPayments({ memberId }) : Promise.resolve([])), [memberId])
  const paidWeeks = useMemo(() => new Set((paid.data ?? []).map((p) => p.weekNumber)), [paid.data])

  // Default amount = member's chittuCount x weekly amount from settings (e.g. 2 chittus -> Rs.500)
  useEffect(() => {
    if (!base.data) return
    const selectedMember = base.data.members.find((m) => String(m.id) === String(memberId))
    const chittus = selectedMember?.chittuCount || 1
    setAmount(String(Number(base.data.summary.weeklyAmount) * chittus))
  }, [base.data, memberId])

  // Untick any week that turns out to be already paid
  useEffect(() => {
    if (!paid.data) return
    const taken = new Set(paid.data.map((p) => p.weekNumber))
    setSelected((current) => {
      const next = new Set([...current].filter((w) => !taken.has(w)))
      return next.size === current.size ? current : next
    })
  }, [paid.data])

  if (base.loading && !base.data) return <LoadingScreen />
  if (base.error && !base.data) return <ErrorPanel error={base.error} onRetry={base.reload} />

  const { members, summary } = base.data
  const activeMembers = members.filter((m) => m.active)
  const selectedMember = activeMembers.find((m) => String(m.id) === String(memberId)) || null
  const selectedChittuCount = selectedMember?.chittuCount || 1
  const totalWeeks = summary.totalWeeks
  const currentWeek = summary.currentWeek
  const weeks = [...selected].sort((a, b) => a - b)
  const amountNumber = Number(amount)
  const amountValid = AMOUNT_PATTERN.test(amount) && amountNumber > 0
  const saving = progress !== null

  const clearError = (field) => setErrors((current) => ({ ...current, [field]: undefined }))

  const toggleWeek = (week) => {
    if (paidWeeks.has(week)) return
    clearError('weeks')
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(week)) next.delete(week)
      else next.add(week)
      return next
    })
  }

  // Tick every unpaid week from 1 up to the current week (late payments)
  const selectAllPending = () => {
    clearError('weeks')
    const pending = []
    for (let w = 1; w <= currentWeek; w++) if (!paidWeeks.has(w)) pending.push(w)
    setSelected(new Set(pending))
  }

  function validate() {
    const next = {}
    if (!memberId) next.memberId = 'payments.validation.memberRequired'
    if (weeks.length === 0) next.weeks = 'payments.validation.weeksRequired'
    if (!amountValid) next.amount = 'payments.validation.amountInvalid'
    if (!paymentDate) next.paymentDate = 'payments.validation.dateRequired'
    else if (paymentDate > todayIso()) next.paymentDate = 'payments.validation.dateFuture'
    if (notes.trim().length > 255) next.notes = 'payments.validation.notesTooLong'
    return next
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    const problems = validate()
    if (Object.keys(problems).length > 0) {
      setErrors(problems)
      return
    }

    // Save one week at a time, stopping at the first failure
    const saved = []
    let failure = null
    setProgress({ done: 0, count: weeks.length })
    for (const week of weeks) {
      try {
        await createPayment({
          memberId: Number(memberId),
          weekNumber: week,
          amount: amountNumber,
          paymentDate,
          paymentMode: mode,
          notes: notes.trim() || null,
        })
        saved.push(week)
        setProgress({ done: saved.length, count: weeks.length })
      } catch (err) {
        failure = { week, err }
        break
      }
    }
    setProgress(null)

    if (!failure) {
      navigate(`/payments?week=${weeks[0]}`, {
        replace: true,
        state: {
          flash: {
            key: 'payments.savedMany',
            vars: { count: saved.length, amount: formatRupees(amountNumber * saved.length) },
          },
        },
      })
      return
    }

    const reason = paymentSaveError(failure.err, t, failure.week)
    setErrors((current) => ({ ...current, ...paymentFieldErrors(failure.err) }))
    if (saved.length > 0) {
      // Some weeks went through: say which, untick them and refresh the paid weeks
      setFormError(t('payments.partial', { saved: saved.join(', '), week: failure.week, reason }))
      setSelected((current) => new Set([...current].filter((w) => !saved.includes(w))))
      paid.reload()
    } else {
      setFormError(reason)
      // e.g. someone else recorded that week meanwhile: refresh the green weeks
      if (failure.err?.status === 409) paid.reload()
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          to="/payments"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-xl text-maroon-800 shadow-soft"
          aria-label={t('common.back')}
        >
          ‹
        </Link>
        <h2 className="text-xl font-bold text-maroon-800">{t('payments.newTitle')}</h2>
      </div>

      <Banner tone="error" onClose={() => setFormError('')}>
        {formError}
      </Banner>

      <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-2xl bg-white p-5 shadow-soft">
        {/* Member */}
        <Field id="member" label={t('payments.member')} error={errors.memberId ? t(errors.memberId) : ''}>
          <select
            id="member"
            value={memberId}
            onChange={(e) => {
              setMemberId(e.target.value)
              clearError('memberId')
            }}
            disabled={saving}
            className={inputClass(errors.memberId)}
          >
            <option value="">{t('payments.chooseMember')}</option>
            {activeMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.memberCode} · {displayName(m, lang)}
                {(m.chittuCount || 1) > 1 ? ` (${t('members.chittuBadge', { count: m.chittuCount })})` : ''}
              </option>
            ))}
          </select>
        </Field>

        {/* Weeks grid */}
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-maroon-800">{t('payments.weeks')}</p>
            {selected.size > 0 && (
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="text-sm font-semibold text-plum-700"
              >
                {t('payments.clearWeeks')}
              </button>
            )}
          </div>
          <p className="mb-2 text-xs text-maroon-700/65">{t('payments.weeksHint')}</p>

          {memberId && currentWeek > 0 && (
            <button
              type="button"
              onClick={selectAllPending}
              disabled={saving || paid.loading}
              className="mb-3 min-h-10 rounded-full bg-gold-100 px-4 text-sm font-semibold text-maroon-800 disabled:opacity-50"
            >
              {t('payments.selectPending', { week: currentWeek })}
            </button>
          )}

          <div className={`grid grid-cols-7 gap-1.5 sm:grid-cols-13 ${paid.loading ? 'opacity-50' : ''}`}>
            {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((week) => {
              const isPaid = paidWeeks.has(week)
              const isSelected = selected.has(week)
              const isDue = week <= currentWeek
              const style = isPaid
                ? 'bg-emerald-500 text-white cursor-not-allowed'
                : isSelected
                  ? 'bg-maroon-800 text-gold-300 ring-2 ring-gold-400'
                  : isDue
                    ? 'bg-saffron-100 text-saffron-600 ring-1 ring-saffron-400'
                    : 'bg-cream-100 text-maroon-700/60'
              return (
                <button
                  key={week}
                  type="button"
                  onClick={() => toggleWeek(week)}
                  disabled={isPaid || saving || paid.loading}
                  aria-pressed={isSelected}
                  aria-label={`${t('payments.weekLabel')} ${week}`}
                  className={`flex aspect-square items-center justify-center rounded-lg text-sm font-semibold transition ${style}`}
                >
                  {isPaid ? '✓' : week}
                </button>
              )
            })}
          </div>
          {errors.weeks && <p className="mt-2 text-sm font-medium text-maroon-700">{t(errors.weeks)}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            id="amount"
            label={t('payments.amountPerWeek')}
            hint={
              selectedChittuCount > 1
                ? t('payments.chittuAmountHint', {
                    count: selectedChittuCount,
                    weekly: formatMoney(summary.weeklyAmount),
                    total: formatMoney(selectedChittuCount * Number(summary.weeklyAmount)),
                  })
                : ''
            }
            error={errors.amount ? t(errors.amount) : ''}
          >
            <input
              id="amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value.trim())
                clearError('amount')
              }}
              disabled={saving}
              className={inputClass(errors.amount)}
            />
          </Field>

          <Field id="paymentDate" label={t('payments.paymentDate')} error={errors.paymentDate ? t(errors.paymentDate) : ''}>
            <input
              id="paymentDate"
              type="date"
              max={todayIso()}
              value={paymentDate}
              onChange={(e) => {
                setPaymentDate(e.target.value)
                clearError('paymentDate')
              }}
              disabled={saving}
              className={inputClass(errors.paymentDate)}
            />
          </Field>
        </div>

        <div>
          <p className="mb-1 text-sm font-semibold text-maroon-800">{t('payments.mode')}</p>
          <PaymentModeButtons value={mode} onChange={setMode} />
        </div>

        <Field id="notes" label={t('payments.notes')} error={errors.notes ? t(errors.notes) : ''}>
          <textarea
            id="notes"
            rows={2}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value)
              clearError('notes')
            }}
            disabled={saving}
            className={`${inputClass(errors.notes)} py-3`}
          />
        </Field>

        {/* Running total */}
        {weeks.length > 0 && amountValid && (
          <p className="rounded-xl bg-gold-100 px-4 py-3 text-center font-semibold text-maroon-900">
            {t('payments.total', { amount: formatRupees(amountNumber * weeks.length), count: weeks.length })}
            <span className="block text-xs font-normal text-maroon-700/80">
              {t('payments.weeks')}: {weeks.join(', ')}
            </span>
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Link
            to="/payments"
            className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-cream-200 bg-white font-semibold text-maroon-800"
          >
            {t('payments.cancel')}
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="min-h-14 rounded-2xl bg-maroon-800 px-2 text-base font-semibold text-gold-300 shadow-soft active:scale-[0.98] disabled:opacity-70 sm:text-lg"
          >
            {saving
              ? t('payments.savingProgress', { done: progress.done, count: progress.count })
              : weeks.length > 1
                ? t('payments.saveMany', { count: weeks.length })
                : t('payments.saveOne')}
          </button>
        </div>
      </form>
    </div>
  )
}
