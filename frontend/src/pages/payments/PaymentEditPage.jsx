import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { getMember } from '../../api/members.js'
import { deletePayment, getPayment, listPayments, updatePayment } from '../../api/payments.js'
import { fetchSummary } from '../../api/reports.js'
import Banner from '../../components/Banner.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import { Field, inputClass } from '../../components/FormField.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import PaymentModeButtons from '../../components/PaymentModeButtons.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { displayName, formatDate, formatMoney, todayIso } from '../../utils/format.js'
import { paymentFieldErrors, paymentSaveError } from '../../utils/paymentErrors.js'

const AMOUNT_PATTERN = /^\d{1,8}(\.\d{1,2})?$/

// Payment, the member's other payments (to block taken weeks), scheme totals, and the member
const loadPayment = (id) =>
  getPayment(id).then((payment) =>
    Promise.all([listPayments({ memberId: payment.memberId }), fetchSummary(), getMember(payment.memberId)]).then(
      ([memberPayments, summary, member]) => ({ payment, memberPayments, summary, member }),
    ),
  )

// Edit one payment (/payments/:id/edit). The member cannot be changed; there is no delete.
export default function PaymentEditPage() {
  const { id } = useParams()
  const { t, lang } = useLanguage()
  const navigate = useNavigate()
  const { data, error, loading, reload } = useApiData(() => loadPayment(id), [id])

  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Fill the form once the payment has loaded
  useEffect(() => {
    if (data) {
      const p = data.payment
      setForm({
        weekNumber: p.weekNumber,
        amount: String(Number(p.amount)),
        paymentDate: p.paymentDate,
        paymentMode: p.paymentMode,
        notes: p.notes || '',
      })
    }
  }, [data])

  // Weeks used by this member's other payments
  const takenWeeks = useMemo(() => {
    if (!data) return new Set()
    return new Set(data.memberPayments.filter((p) => p.id !== data.payment.id).map((p) => p.weekNumber))
  }, [data])

  if (loading && !data) return <LoadingScreen />
  if (error && !data) {
    return error.status === 404 ? (
      <Banner tone="error">{t('payments.errors.notFound')}</Banner>
    ) : (
      <ErrorPanel error={error} onRetry={reload} />
    )
  }
  if (!form) return <LoadingScreen />

  const { payment, summary, member } = data
  const expectedWeekly = (member.chittuCount || 1) * Number(summary.weeklyAmount)
  const set = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function validate() {
    const next = {}
    if (!(AMOUNT_PATTERN.test(form.amount) && Number(form.amount) > 0)) next.amount = 'payments.validation.amountInvalid'
    if (!form.paymentDate) next.paymentDate = 'payments.validation.dateRequired'
    else if (form.paymentDate > todayIso()) next.paymentDate = 'payments.validation.dateFuture'
    if (form.notes.trim().length > 255) next.notes = 'payments.validation.notesTooLong'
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

    setSaving(true)
    try {
      await updatePayment(payment.id, {
        memberId: payment.memberId,
        weekNumber: Number(form.weekNumber),
        amount: Number(form.amount),
        paymentDate: form.paymentDate,
        paymentMode: form.paymentMode,
        notes: form.notes.trim() || null,
      })
      navigate(`/payments?week=${form.weekNumber}`, {
        replace: true,
        state: { flash: { key: 'payments.updated' } },
      })
    } catch (err) {
      setSaving(false)
      setErrors((current) => ({ ...current, ...paymentFieldErrors(err) }))
      setFormError(paymentSaveError(err, t, form.weekNumber))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  async function handleDelete() {
    setDeleting(true)
    setFormError('')
    try {
      await deletePayment(payment.id)
      navigate(`/payments?week=${payment.weekNumber}`, {
        replace: true,
        state: { flash: { key: 'payments.deleted' } },
      })
    } catch (err) {
      setConfirmDelete(false)
      setDeleting(false)
      setFormError(paymentSaveError(err, t, payment.weekNumber))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          to={`/payments?week=${payment.weekNumber}`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-xl text-maroon-800 shadow-soft"
          aria-label={t('common.back')}
        >
          ‹
        </Link>
        <h2 className="text-xl font-bold text-maroon-800">{t('payments.editTitle')}</h2>
      </div>

      <Banner tone="error" onClose={() => setFormError('')}>
        {formError}
      </Banner>
      <Banner tone="info">{t('payments.noDeleteNote')}</Banner>

      <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-2xl bg-white p-5 shadow-soft">
        {/* Member (read-only) */}
        <div>
          <p className="text-sm font-semibold text-maroon-800">{t('payments.member')}</p>
          <Link to={`/members/${member.id}`} className="mt-1 block rounded-xl bg-cream-100 px-4 py-3">
            <span className="font-semibold text-maroon-900">{displayName(member, lang)}</span>
            <span className="block text-xs text-maroon-700/70">
              {member.memberCode} · {member.phoneNumber}
            </span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="weekNumber" label={t('payments.weekLabel')} error={errors.weekNumber ? t(errors.weekNumber) : ''}>
            <select
              id="weekNumber"
              value={form.weekNumber}
              onChange={(e) => set('weekNumber')(Number(e.target.value))}
              disabled={saving}
              className={inputClass(errors.weekNumber)}
            >
              {Array.from({ length: summary.totalWeeks }, (_, i) => i + 1)
                .filter((w) => !takenWeeks.has(w))
                .map((w) => (
                  <option key={w} value={w}>
                    {t('payments.week', { week: w })}
                  </option>
                ))}
            </select>
          </Field>

          <Field id="amount" label={t('payments.amount')} error={errors.amount ? t(errors.amount) : ''}>
            <input
              id="amount"
              type="text"
              inputMode="decimal"
              value={form.amount}
              onChange={(e) => set('amount')(e.target.value.trim())}
              disabled={saving}
              className={inputClass(errors.amount)}
            />
            {Number(form.amount) < expectedWeekly && (
              <button
                type="button"
                onClick={() => set('amount')(String(expectedWeekly))}
                className="mt-2 min-h-9 rounded-full bg-gold-100 px-3 text-xs font-semibold text-maroon-900"
              >
                ✓ {t('payments.completeFullWeek', { amount: formatMoney(expectedWeekly) })}
              </button>
            )}
          </Field>
        </div>

        <Field id="paymentDate" label={t('payments.paymentDate')} error={errors.paymentDate ? t(errors.paymentDate) : ''}>
          <input
            id="paymentDate"
            type="date"
            max={todayIso()}
            value={form.paymentDate}
            onChange={(e) => set('paymentDate')(e.target.value)}
            disabled={saving}
            className={inputClass(errors.paymentDate)}
          />
        </Field>

        <div>
          <p className="mb-1 text-sm font-semibold text-maroon-800">{t('payments.mode')}</p>
          <PaymentModeButtons value={form.paymentMode} onChange={set('paymentMode')} />
        </div>

        <Field id="notes" label={t('payments.notes')} error={errors.notes ? t(errors.notes) : ''}>
          <textarea
            id="notes"
            rows={2}
            value={form.notes}
            onChange={(e) => set('notes')(e.target.value)}
            disabled={saving}
            className={`${inputClass(errors.notes)} py-3`}
          />
        </Field>

        {/* Who recorded / changed it */}
        <p className="text-xs text-maroon-700/65">
          {t('payments.recordedBy', { name: payment.recordedBy })} · {formatDate(payment.createdAt?.slice(0, 10), lang)}
          {payment.updatedBy && (
            <>
              <br />
              {t('payments.updatedBy', { name: payment.updatedBy })} · {formatDate(payment.updatedAt?.slice(0, 10), lang)}
            </>
          )}
        </p>

        <div className="grid grid-cols-2 gap-3">
          <Link
            to={`/payments?week=${payment.weekNumber}`}
            className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-cream-200 bg-white font-semibold text-maroon-800"
          >
            {t('payments.cancel')}
          </Link>
          <button
            type="submit"
            disabled={saving || deleting}
            className="min-h-14 rounded-2xl bg-maroon-800 text-lg font-semibold text-gold-300 shadow-soft active:scale-[0.98] disabled:opacity-70"
          >
            {saving ? t('payments.saving') : t('payments.saveOne')}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          disabled={saving || deleting}
          className="min-h-12 w-full rounded-2xl border-2 border-maroon-200 bg-maroon-50 font-semibold text-maroon-700 active:scale-[0.99] disabled:opacity-60"
        >
          🗑️ {t('payments.delete')}
        </button>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title={t('payments.confirmDeleteTitle', { week: payment.weekNumber })}
        message={t('payments.confirmDeleteText', {
          name: displayName(member, lang),
          week: payment.weekNumber,
          amount: formatMoney(payment.amount),
        })}
        confirmLabel={deleting ? t('payments.deleting') : t('payments.delete')}
        cancelLabel={t('payments.cancel')}
        danger
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
