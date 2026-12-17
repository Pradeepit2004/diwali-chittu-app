import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { createLoan, fetchLoanSummary, getLoan, updateLoan } from '../../api/loans.js'
import { listMembers } from '../../api/members.js'
import Banner from '../../components/Banner.jsx'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import { Field, inputClass } from '../../components/FormField.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import PaymentModeButtons from '../../components/PaymentModeButtons.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { displayName, formatDate, formatMoney, todayIso } from '../../utils/format.js'
import { loanFieldErrors, loanSaveError } from '../../utils/loanErrors.js'

const AMOUNT_PATTERN = /^\d{1,10}(\.\d{1,2})?$/
const RATE_PATTERN = /^\d{1,3}(\.\d{1,2})?$/
const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/
const QUICK_RATES = ['1', '1.5', '2', '3']
const QUICK_MONTHS = ['1', '3', '5', '6', '12']

// Removes spaces/dashes; plain 10-digit Indian mobile gets +91 automatically
function normalisePhone(raw) {
  const cleaned = String(raw || '').replace(/[\s\-()]/g, '')
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`
  }
  return cleaned
}

// Adds N calendar months to an ISO yyyy-MM-dd date string for previewing due date
function addMonthsIso(isoDate, months) {
  if (!isoDate || !months) return ''
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(y, m - 1 + months, d)
  const pad = (n) => String(n).padStart(2, '0')
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`
}

// Give money on monthly interest (/loans/new?memberId=) or edit an active loan (/loans/:id/edit)
export default function LoanFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const [params] = useSearchParams()
  const { t, lang } = useLanguage()
  const navigate = useNavigate()

  const [members, setMembers] = useState([])
  const [existingLoan, setExistingLoan] = useState(null)
  const [availableCash, setAvailableCash] = useState(0)
  const [loadState, setLoadState] = useState({ loading: true, error: null })

  const [form, setForm] = useState({
    borrowerType: 'MEMBER', // 'MEMBER' | 'OUTSIDER'
    memberId: params.get('memberId') || '',
    borrowerName: '',
    borrowerTamilName: '',
    borrowerPhone: '+91',
    borrowerLanguage: lang,
    principalAmount: '',
    monthlyInterestRate: '2',
    durationMonths: '3',
    loanDate: todayIso(),
    paymentMode: 'CASH',
    notes: '',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoadState({ loading: true, error: null })

    if (isEdit) {
      Promise.all([getLoan(id), fetchLoanSummary()])
        .then(([{ loan }, summary]) => {
          if (cancelled) return
          setExistingLoan(loan)
          setAvailableCash(Math.max(0, Number(summary.availableCashInHand) || 0))
          setForm({
            borrowerType: loan.chittuMember ? 'MEMBER' : 'OUTSIDER',
            memberId: loan.memberId ? String(loan.memberId) : '',
            borrowerName: loan.chittuMember ? '' : loan.memberName || '',
            borrowerTamilName: loan.chittuMember ? '' : loan.memberTamilName || '',
            borrowerPhone: loan.chittuMember ? '+91' : loan.memberPhone || '+91',
            borrowerLanguage: loan.memberPreferredLanguage || 'EN',
            principalAmount: String(Number(loan.principalAmount)),
            monthlyInterestRate: String(Number(loan.monthlyInterestRate)),
            durationMonths: String(loan.durationMonths || 1),
            loanDate: loan.loanDate,
            paymentMode: loan.paymentMode,
            notes: loan.notes || '',
          })
          setLoadState({ loading: false, error: null })
        })
        .catch((err) => {
          if (!cancelled) setLoadState({ loading: false, error: err })
        })
    } else {
      Promise.all([listMembers(), fetchLoanSummary()])
        .then(([list, summary]) => {
          if (cancelled) return
          setMembers(list.filter((m) => m.active))
          setAvailableCash(Math.max(0, Number(summary.availableCashInHand) || 0))
          setLoadState({ loading: false, error: null })
        })
        .catch((err) => {
          if (!cancelled) setLoadState({ loading: false, error: err })
        })
    }

    return () => {
      cancelled = true
    }
  }, [id, isEdit])

  const set = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const principalNum = Number(form.principalAmount)
  const rateNum = Number(form.monthlyInterestRate)
  const monthsNum = Number(form.durationMonths)
  const principalValid = AMOUNT_PATTERN.test(form.principalAmount) && principalNum > 0
  const rateValid = RATE_PATTERN.test(form.monthlyInterestRate) && rateNum > 0 && rateNum <= 100
  const monthsValid = Number.isInteger(monthsNum) && monthsNum >= 1 && monthsNum <= 60

  // Maximum principal allowed without making cash in hand negative
  const maxAllowedPrincipal = isEdit
    ? Number(existingLoan?.principalAmount || 0) + availableCash
    : availableCash
  const exceedsBalance = principalValid && principalNum > maxAllowedPrincipal
  const zeroBalanceForNew = !isEdit && availableCash <= 0

  const monthlyInterest = principalValid && rateValid ? (principalNum * rateNum) / 100 : null
  const termInterest = monthlyInterest !== null && monthsValid ? monthlyInterest * monthsNum : null
  const termTotalPayable = termInterest !== null ? principalNum + termInterest : null
  const dueDateIso = monthsValid && form.loanDate ? addMonthsIso(form.loanDate, monthsNum) : ''

  const isOutsider = form.borrowerType === 'OUTSIDER'

  function validate() {
    const next = {}
    if (!isEdit && !isOutsider && !form.memberId) next.memberId = 'loans.validation.memberRequired'
    if (isOutsider) {
      if (form.borrowerName.trim().length < 2) next.borrowerName = 'loans.validation.borrowerNameRequired'
      if (!PHONE_PATTERN.test(normalisePhone(form.borrowerPhone))) {
        next.borrowerPhone = 'loans.validation.borrowerPhoneInvalid'
      }
    }
    if (!principalValid) next.principalAmount = 'loans.validation.principalInvalid'
    else if (principalNum > maxAllowedPrincipal) next.principalAmount = 'loans.errors.noBalance'
    if (!rateValid) next.monthlyInterestRate = 'loans.validation.rateInvalid'
    if (!monthsValid) next.durationMonths = 'loans.validation.durationInvalid'
    if (!form.loanDate) next.loanDate = 'loans.validation.dateRequired'
    else if (form.loanDate > todayIso()) next.loanDate = 'loans.validation.dateFuture'
    if (form.notes.trim().length > 255) next.notes = 'loans.validation.notesTooLong'
    return next
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    const problems = validate()
    if (Object.keys(problems).length > 0) {
      setErrors(problems)
      if (problems.principalAmount === 'loans.errors.noBalance') {
        const msg =
          maxAllowedPrincipal <= 0
            ? t('loans.noBalanceZero')
            : t('loans.noBalanceExceeds', { amount: formatMoney(maxAllowedPrincipal) })
        setFormError(msg)
        window.alert(msg)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
      return
    }

    setSaving(true)
    try {
      const saved = isEdit
        ? await updateLoan(id, {
            ...(isOutsider
              ? {
                  borrowerName: form.borrowerName.trim(),
                  borrowerTamilName: form.borrowerTamilName.trim() || null,
                  borrowerPhone: normalisePhone(form.borrowerPhone),
                  borrowerLanguage: form.borrowerLanguage,
                }
              : {}),
            principalAmount: principalNum,
            monthlyInterestRate: rateNum,
            durationMonths: monthsNum,
            loanDate: form.loanDate,
            paymentMode: form.paymentMode,
            notes: form.notes.trim() || null,
          })
        : await createLoan({
            memberId: isOutsider ? null : Number(form.memberId),
            borrowerName: isOutsider ? form.borrowerName.trim() : null,
            borrowerTamilName: isOutsider ? form.borrowerTamilName.trim() || null : null,
            borrowerPhone: isOutsider ? normalisePhone(form.borrowerPhone) : null,
            borrowerLanguage: isOutsider ? form.borrowerLanguage : null,
            principalAmount: principalNum,
            monthlyInterestRate: rateNum,
            durationMonths: monthsNum,
            loanDate: form.loanDate,
            paymentMode: form.paymentMode,
            notes: form.notes.trim() || null,
          })
      navigate(`/loans/${saved.id}`, {
        replace: true,
        state: { flash: isEdit ? 'loans.updated' : 'loans.created' },
      })
    } catch (err) {
      setSaving(false)
      setErrors((current) => ({ ...current, ...loanFieldErrors(err) }))
      const msg = loanSaveError(err, t)
      setFormError(msg)
      if (err.status === 409 && /no balance/i.test(err.message || '')) {
        window.alert(msg)
      }
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  if (loadState.loading) return <LoadingScreen />
  if (loadState.error) {
    return loadState.error.status === 404 ? (
      <Banner tone="error">{t('loans.errors.notFound')}</Banner>
    ) : (
      <ErrorPanel error={loadState.error} />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          to={isEdit ? `/loans/${id}` : '/loans'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-xl text-maroon-800 shadow-soft"
          aria-label={t('common.back')}
        >
          ‹
        </Link>
        <h2 className="text-xl font-bold text-maroon-800">{isEdit ? t('loans.editTitle') : t('loans.newTitle')}</h2>
      </div>

      <Banner tone="error" onClose={() => setFormError('')}>
        {formError}
      </Banner>

      {/* Live balance / No balance alert */}
      {zeroBalanceForNew ? (
        <Banner tone="error">{t('loans.noBalanceZero')}</Banner>
      ) : exceedsBalance ? (
        <Banner tone="error">{t('loans.noBalanceExceeds', { amount: formatMoney(maxAllowedPrincipal) })}</Banner>
      ) : (
        <Banner tone="info">{t('loans.availableCashBanner', { amount: formatMoney(availableCash) })}</Banner>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-2xl bg-white p-5 shadow-soft">
        {isEdit && !isOutsider ? (
          <div>
            <p className="text-sm font-semibold text-maroon-800">{t('loans.member')}</p>
            <div className="mt-1 rounded-xl bg-cream-100 px-4 py-3">
              <span className="font-semibold text-maroon-900">
                {displayName({ name: existingLoan.memberName, tamilName: existingLoan.memberTamilName }, lang)}
              </span>
              <span className="block text-xs text-maroon-700/70">
                {existingLoan.memberCode} · {existingLoan.memberPhone}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {!isEdit && (
              <div>
                <p className="mb-1 text-sm font-semibold text-maroon-800">{t('loans.borrowerType')}</p>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label={t('loans.borrowerType')}>
                  {[
                    { key: 'MEMBER', label: `👥 ${t('loans.borrowerChittu')}` },
                    { key: 'OUTSIDER', label: `👤 ${t('loans.borrowerOutsider')}` },
                  ].map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        set('borrowerType')(key)
                        setErrors((cur) => ({
                          ...cur,
                          memberId: undefined,
                          borrowerName: undefined,
                          borrowerPhone: undefined,
                        }))
                      }}
                      aria-pressed={form.borrowerType === key}
                      className={`min-h-12 rounded-xl border-2 px-2 text-xs font-semibold transition sm:text-sm ${
                        form.borrowerType === key
                          ? 'border-gold-400 bg-gold-100 text-maroon-900'
                          : 'border-cream-200 bg-white text-maroon-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isOutsider ? (
              <div className="space-y-4 rounded-2xl border border-cream-200 bg-cream-50/70 p-4">
                <Field
                  id="borrowerName"
                  label={t('loans.borrowerName')}
                  error={errors.borrowerName ? t(errors.borrowerName) : ''}
                >
                  <input
                    id="borrowerName"
                    type="text"
                    autoComplete="off"
                    value={form.borrowerName}
                    onChange={(e) => set('borrowerName')(e.target.value)}
                    disabled={saving}
                    className={inputClass(errors.borrowerName)}
                  />
                </Field>

                <Field id="borrowerTamilName" label={t('loans.borrowerTamilName')}>
                  <input
                    id="borrowerTamilName"
                    type="text"
                    lang="ta"
                    autoComplete="off"
                    value={form.borrowerTamilName}
                    onChange={(e) => set('borrowerTamilName')(e.target.value)}
                    disabled={saving}
                    className={inputClass(false)}
                  />
                </Field>

                <Field
                  id="borrowerPhone"
                  label={t('loans.borrowerPhone')}
                  hint={t('loans.borrowerPhoneHint')}
                  error={errors.borrowerPhone ? t(errors.borrowerPhone) : ''}
                >
                  <input
                    id="borrowerPhone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="off"
                    value={form.borrowerPhone}
                    onChange={(e) => set('borrowerPhone')(e.target.value)}
                    disabled={saving}
                    className={inputClass(errors.borrowerPhone)}
                  />
                </Field>

                <div>
                  <p className="mb-1 text-sm font-semibold text-maroon-800">{t('loans.borrowerLanguage')}</p>
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label={t('loans.borrowerLanguage')}>
                    {[
                      { code: 'EN', label: 'English' },
                      { code: 'TA', label: 'தமிழ்' },
                    ].map(({ code, label }) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => set('borrowerLanguage')(code)}
                        aria-pressed={form.borrowerLanguage === code}
                        className={`min-h-11 rounded-xl border-2 text-sm font-semibold transition ${
                          form.borrowerLanguage === code
                            ? 'border-gold-400 bg-gold-100 text-maroon-900'
                            : 'border-cream-200 bg-white text-maroon-700'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <Field id="member" label={t('loans.member')} error={errors.memberId ? t(errors.memberId) : ''}>
                <select
                  id="member"
                  value={form.memberId}
                  onChange={(e) => set('memberId')(e.target.value)}
                  disabled={saving}
                  className={inputClass(errors.memberId)}
                >
                  <option value="">{t('loans.chooseMember')}</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.memberCode} · {displayName(m, lang)}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            id="principal"
            label={t('loans.principal')}
            error={errors.principalAmount ? t(errors.principalAmount) : ''}
          >
            <input
              id="principal"
              type="text"
              inputMode="decimal"
              placeholder="1000"
              value={form.principalAmount}
              onChange={(e) => set('principalAmount')(e.target.value.trim())}
              disabled={saving}
              className={inputClass(errors.principalAmount)}
            />
          </Field>

          <Field
            id="rate"
            label={t('loans.rate')}
            hint={t('loans.rateHint')}
            error={errors.monthlyInterestRate ? t(errors.monthlyInterestRate) : ''}
          >
            <input
              id="rate"
              type="text"
              inputMode="decimal"
              value={form.monthlyInterestRate}
              onChange={(e) => set('monthlyInterestRate')(e.target.value.trim())}
              disabled={saving}
              className={inputClass(errors.monthlyInterestRate)}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => set('monthlyInterestRate')(rate)}
                  className={`min-h-9 rounded-full px-3 text-xs font-semibold transition ${
                    form.monthlyInterestRate === rate
                      ? 'bg-maroon-800 text-gold-300'
                      : 'bg-cream-100 text-maroon-800'
                  }`}
                >
                  {rate}%
                </button>
              ))}
            </div>
          </Field>
        </div>

        {/* Loan duration in months + quick chips */}
        <Field
          id="durationMonths"
          label={t('loans.duration')}
          hint={t('loans.durationHint')}
          error={errors.durationMonths ? t(errors.durationMonths) : ''}
        >
          <input
            id="durationMonths"
            type="text"
            inputMode="numeric"
            value={form.durationMonths}
            onChange={(e) => set('durationMonths')(e.target.value.replace(/[^\d]/g, ''))}
            disabled={saving}
            className={inputClass(errors.durationMonths)}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_MONTHS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => set('durationMonths')(m)}
                className={`min-h-9 rounded-full px-3 text-xs font-semibold transition ${
                  form.durationMonths === m ? 'bg-maroon-800 text-gold-300' : 'bg-cream-100 text-maroon-800'
                }`}
              >
                {t('loans.monthsShort', { months: m })}
              </button>
            ))}
          </div>
        </Field>

        {/* Live repayment calculation preview (e.g. Rs.1000 @ 2% for 5 months -> Rs.1,100) */}
        {monthlyInterest !== null && termInterest !== null && termTotalPayable !== null && (
          <div className="space-y-1 rounded-2xl border border-gold-300 bg-gold-100 p-4 text-center text-maroon-900">
            <p className="text-sm font-medium">{t('loans.monthlyPreview', { amount: formatMoney(monthlyInterest) })}</p>
            <p className="text-sm font-medium">
              {t('loans.termTotalInterest', { months: monthsNum, amount: formatMoney(termInterest) })}
            </p>
            <p className="pt-1 text-lg font-bold text-maroon-800">
              {t('loans.termTotalPayable', { months: monthsNum, amount: formatMoney(termTotalPayable) })}
            </p>
            {dueDateIso && (
              <p className="text-xs text-maroon-700/80">
                {t('loans.dueDate')}: {formatDate(dueDateIso, lang)}
              </p>
            )}
          </div>
        )}

        <Field id="loanDate" label={t('loans.loanDate')} error={errors.loanDate ? t(errors.loanDate) : ''}>
          <input
            id="loanDate"
            type="date"
            max={todayIso()}
            value={form.loanDate}
            onChange={(e) => set('loanDate')(e.target.value)}
            disabled={saving}
            className={inputClass(errors.loanDate)}
          />
        </Field>

        <div>
          <p className="mb-1 text-sm font-semibold text-maroon-800">{t('loans.paymentMode')}</p>
          <PaymentModeButtons value={form.paymentMode} onChange={set('paymentMode')} />
        </div>

        <Field id="notes" label={t('loans.notes')} error={errors.notes ? t(errors.notes) : ''}>
          <textarea
            id="notes"
            rows={2}
            value={form.notes}
            onChange={(e) => set('notes')(e.target.value)}
            disabled={saving}
            className={`${inputClass(errors.notes)} py-3`}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <Link
            to={isEdit ? `/loans/${id}` : '/loans'}
            className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-cream-200 bg-white font-semibold text-maroon-800"
          >
            {t('loans.cancel')}
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="min-h-14 rounded-2xl bg-maroon-800 text-lg font-semibold text-gold-300 shadow-soft active:scale-[0.98] disabled:opacity-70"
          >
            {saving ? t('loans.saving') : t('loans.save')}
          </button>
        </div>
      </form>
    </div>
  )
}
