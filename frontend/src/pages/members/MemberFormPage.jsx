import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { createMember, getMember, updateMember } from '../../api/members.js'
import { fetchSummary } from '../../api/reports.js'
import Banner from '../../components/Banner.jsx'
import ErrorPanel from '../../components/ErrorPanel.jsx'
import LoadingScreen from '../../components/LoadingScreen.jsx'
import { useLanguage } from '../../context/LanguageContext.jsx'
import { memberSaveError } from '../../utils/memberErrors.js'
import { formatMoney, todayIso } from '../../utils/format.js'

const QUICK_CHITTU_COUNTS = ['1', '2', '3', '4', '5']

// Same rules as the backend (MemberRequest.java)
const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/
const CODE_PATTERN = /^[A-Za-z0-9_-]{2,20}$/

// Removes spaces, dashes and brackets; a plain 10-digit Indian mobile gets +91 in front
function normalisePhone(raw) {
  const cleaned = String(raw || '').replace(/[\s\-()]/g, '')
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`
  }
  return cleaned
}

function emptyForm(lang) {
  return {
    memberCode: '',
    name: '',
    tamilName: '',
    phoneNumber: '+91',
    preferredLanguage: lang, // default to the language the admin is using
    chittuCount: '1',
    address: '',
    joinDate: todayIso(),
  }
}

// Returns { fieldName: messageKey } for anything that would be rejected
function validate(form) {
  const errors = {}
  if (form.name.trim().length < 2) errors.name = 'members.validation.nameRequired'
  else if (form.name.trim().length > 100) errors.name = 'members.validation.tooLong'
  if (form.tamilName.trim().length > 100) errors.tamilName = 'members.validation.tooLong'
  if (!PHONE_PATTERN.test(normalisePhone(form.phoneNumber))) errors.phoneNumber = 'members.validation.phoneInvalid'
  const countNum = Number(form.chittuCount)
  if (!Number.isInteger(countNum) || countNum < 1 || countNum > 20) {
    errors.chittuCount = 'members.validation.chittuCountInvalid'
  }
  if (form.memberCode.trim() && !CODE_PATTERN.test(form.memberCode.trim())) {
    errors.memberCode = 'members.validation.codeInvalid'
  }
  if (form.address.trim().length > 255) errors.address = 'members.validation.tooLong'
  return errors
}

// One labelled input with its hint and error message
function Field({ id, label, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-maroon-800">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-sm font-medium text-maroon-700">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-maroon-700/65">{hint}</p>
      )}
    </div>
  )
}

const inputClass = (hasError) =>
  `min-h-12 w-full rounded-xl border-2 bg-white px-4 text-base outline-none transition focus:border-gold-400 ${
    hasError ? 'border-maroon-600' : 'border-cream-200'
  }`

// Add member (/members/new) and edit member (/members/:id/edit)
export default function MemberFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const { t, lang } = useLanguage()
  const navigate = useNavigate()

  const [form, setForm] = useState(() => emptyForm(lang))
  const [weeklyAmount, setWeeklyAmount] = useState(250)
  const [fieldErrors, setFieldErrors] = useState({}) // keys or backend messages per field
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [loadState, setLoadState] = useState({ loading: isEdit, error: null })

  // Load current weekly amount from Settings for the live weekly total preview
  useEffect(() => {
    let cancelled = false
    fetchSummary()
      .then((s) => {
        if (!cancelled && s?.weeklyAmount) setWeeklyAmount(Number(s.weeklyAmount))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  // Edit mode: load the member and fill the form
  useEffect(() => {
    if (!isEdit) return undefined
    let cancelled = false
    setLoadState({ loading: true, error: null })
    getMember(id)
      .then((m) => {
        if (cancelled) return
        setForm({
          memberCode: m.memberCode || '',
          name: m.name || '',
          tamilName: m.tamilName || '',
          phoneNumber: m.phoneNumber || '',
          preferredLanguage: m.preferredLanguage || 'EN',
          chittuCount: String(m.chittuCount || 1),
          address: m.address || '',
          joinDate: m.joinDate || todayIso(),
        })
        setLoadState({ loading: false, error: null })
      })
      .catch((err) => {
        if (!cancelled) setLoadState({ loading: false, error: err })
      })
    return () => {
      cancelled = true
    }
  }, [id, isEdit])

  const update = (field) => (event) => {
    const value = event?.target ? event.target.value : event
    setForm((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  // Field error may be a translation key (our checks) or a backend message (400 response)
  const fieldMessage = (field) => {
    const value = fieldErrors[field]
    if (!value) return ''
    return value.startsWith('members.') ? t(value) : value
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const errors = validate(form)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    const payload = {
      memberCode: form.memberCode.trim() || null,
      name: form.name.trim(),
      tamilName: form.tamilName.trim() || null,
      phoneNumber: normalisePhone(form.phoneNumber),
      preferredLanguage: form.preferredLanguage,
      chittuCount: Number(form.chittuCount),
      address: form.address.trim() || null,
      joinDate: form.joinDate || null,
    }

    setSaving(true)
    try {
      const saved = isEdit ? await updateMember(id, payload) : await createMember(payload)
      navigate(`/members/${saved.id}`, { replace: true, state: { flash: 'members.saved' } })
    } catch (err) {
      setSaving(false)
      if (err.status === 400 && err.fieldErrors) {
        setFieldErrors(err.fieldErrors)
      }
      setFormError(memberSaveError(err, t))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  if (loadState.loading) return <LoadingScreen />
  if (loadState.error) {
    return loadState.error.status === 404 ? (
      <Banner tone="error">{t('members.notFound')}</Banner>
    ) : (
      <ErrorPanel error={loadState.error} />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          to={isEdit ? `/members/${id}` : '/members'}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-xl text-maroon-800 shadow-soft"
          aria-label={t('common.back')}
        >
          ‹
        </Link>
        <h2 className="text-xl font-bold text-maroon-800">{isEdit ? t('members.editTitle') : t('members.addTitle')}</h2>
      </div>

      <Banner tone="error" onClose={() => setFormError('')}>
        {formError}
      </Banner>

      <form onSubmit={handleSubmit} noValidate className="space-y-4 rounded-2xl bg-white p-5 shadow-soft">
        <Field id="name" label={t('members.name')} error={fieldMessage('name')}>
          <input
            id="name"
            type="text"
            autoComplete="off"
            value={form.name}
            onChange={update('name')}
            className={inputClass(fieldErrors.name)}
          />
        </Field>

        <Field id="tamilName" label={t('members.tamilName')} error={fieldMessage('tamilName')}>
          <input
            id="tamilName"
            type="text"
            lang="ta"
            autoComplete="off"
            value={form.tamilName}
            onChange={update('tamilName')}
            className={inputClass(fieldErrors.tamilName)}
          />
        </Field>

        <Field id="phoneNumber" label={t('members.phone')} hint={t('members.phoneHint')} error={fieldMessage('phoneNumber')}>
          <input
            id="phoneNumber"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            value={form.phoneNumber}
            onChange={update('phoneNumber')}
            className={inputClass(fieldErrors.phoneNumber)}
          />
        </Field>

        {/* Number of chittus (1, 2, 3...) */}
        <Field
          id="chittuCount"
          label={t('members.chittuCount')}
          hint={t('members.chittuCountHint')}
          error={fieldMessage('chittuCount')}
        >
          <div className="mb-2 flex flex-wrap gap-2">
            {QUICK_CHITTU_COUNTS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => update('chittuCount')(val)}
                aria-pressed={form.chittuCount === val}
                className={`min-h-10 min-w-12 rounded-xl border-2 px-3 text-sm font-bold transition ${
                  form.chittuCount === val
                    ? 'border-gold-400 bg-gold-100 text-maroon-900'
                    : 'border-cream-200 bg-white text-maroon-700'
                }`}
              >
                {val}
              </button>
            ))}
          </div>
          <input
            id="chittuCount"
            type="text"
            inputMode="numeric"
            value={form.chittuCount}
            onChange={(e) => update('chittuCount')(e.target.value.replace(/[^\d]/g, ''))}
            className={inputClass(fieldErrors.chittuCount)}
          />
          {Number(form.chittuCount) >= 1 && Number(form.chittuCount) <= 20 && (
            <p className="mt-2 rounded-xl bg-gold-100/80 px-3 py-2 text-xs font-semibold text-maroon-900">
              {t('members.weeklyPayablePreview', {
                total: formatMoney(Number(form.chittuCount) * weeklyAmount),
                count: Number(form.chittuCount),
                weekly: formatMoney(weeklyAmount),
              })}
            </p>
          )}
        </Field>

        {/* Preferred language: two large buttons */}
        <div>
          <p className="mb-1 text-sm font-semibold text-maroon-800">{t('members.language')}</p>
          <div className="grid grid-cols-2 gap-3" role="group" aria-label={t('members.language')}>
            {[
              { code: 'EN', label: 'English' },
              { code: 'TA', label: 'தமிழ்' },
            ].map(({ code, label }) => (
              <button
                key={code}
                type="button"
                onClick={() => update('preferredLanguage')(code)}
                aria-pressed={form.preferredLanguage === code}
                className={`min-h-12 rounded-xl border-2 font-semibold transition ${
                  form.preferredLanguage === code
                    ? 'border-gold-400 bg-gold-100 text-maroon-900'
                    : 'border-cream-200 bg-white text-maroon-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <Field id="joinDate" label={t('members.joinDate')} error={fieldMessage('joinDate')}>
          <input
            id="joinDate"
            type="date"
            value={form.joinDate}
            onChange={update('joinDate')}
            className={inputClass(fieldErrors.joinDate)}
          />
        </Field>

        <Field id="address" label={t('members.address')} error={fieldMessage('address')}>
          <textarea
            id="address"
            rows={2}
            value={form.address}
            onChange={update('address')}
            className={`${inputClass(fieldErrors.address)} py-3`}
          />
        </Field>

        <Field
          id="memberCode"
          label={isEdit ? t('members.code') : t('members.codeOptional')}
          hint={isEdit ? '' : t('members.codeHint')}
          error={fieldMessage('memberCode')}
        >
          <input
            id="memberCode"
            type="text"
            autoCapitalize="characters"
            autoComplete="off"
            value={form.memberCode}
            onChange={update('memberCode')}
            placeholder={isEdit ? '' : 'CH-031'}
            className={inputClass(fieldErrors.memberCode)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <Link
            to={isEdit ? `/members/${id}` : '/members'}
            className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-cream-200 bg-white font-semibold text-maroon-800"
          >
            {t('members.cancel')}
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="min-h-14 rounded-2xl bg-maroon-800 text-lg font-semibold text-gold-300 shadow-soft active:scale-[0.98] disabled:opacity-70"
          >
            {saving ? t('members.saving') : t('members.save')}
          </button>
        </div>
      </form>
    </div>
  )
}
