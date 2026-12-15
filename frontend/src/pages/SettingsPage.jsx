import { useEffect, useState } from 'react'
import { fetchSettings, updateSettings } from '../api/settings.js'
import Banner from '../components/Banner.jsx'
import ErrorPanel from '../components/ErrorPanel.jsx'
import { Field, inputClass } from '../components/FormField.jsx'
import LoadingScreen from '../components/LoadingScreen.jsx'
import { useLanguage } from '../context/LanguageContext.jsx'
import { useApiData } from '../hooks/useApiData.js'
import { errorMessage } from '../utils/errorMessage.js'
import { formatMoney } from '../utils/format.js'

const AMOUNT_PATTERN = /^\d{1,8}(\.\d{1,2})?$/
const QUICK_WEEKLY = ['100', '250', '500', '1000']
const QUICK_DURATION = {
  WEEKS: ['12', '26', '52', '104'],
  MONTHS: ['3', '6', '12', '24'],
  YEARS: ['1', '2'],
}

function toTotalWeeks(value, unit) {
  const n = Number(value)
  if (!Number.isInteger(n) || n < 1) return 0
  if (unit === 'YEARS') return n * 52
  if (unit === 'MONTHS') return Math.round((n * 52) / 12)
  return n
}

// Live Chittu scheme settings: weekly amount, weeks/months/years duration, member limit, start date
export default function SettingsPage() {
  const { t } = useLanguage()
  const { data, error, loading, reload, setData } = useApiData(fetchSettings)

  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [savedBanner, setSavedBanner] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!data) return
    setForm({
      schemeNameEn: data.schemeNameEn || 'Diwali Chittu',
      schemeNameTa: data.schemeNameTa || 'தீபாவளி சிட்டு',
      weeklyAmount: String(Number(data.weeklyAmount)),
      durationValue: String(data.durationValue),
      durationUnit: data.durationUnit || 'WEEKS',
      maxActiveMembers: String(data.maxActiveMembers),
      startDate: data.startDate,
    })
  }, [data])

  if (loading && !data) return <LoadingScreen />
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />
  if (!form) return <LoadingScreen />

  const set = (field) => (value) => {
    setForm((cur) => ({ ...cur, [field]: value }))
    setErrors((cur) => ({ ...cur, [field]: undefined }))
    setSavedBanner(false)
  }

  const weeklyNum = Number(form.weeklyAmount)
  const weeklyValid = AMOUNT_PATTERN.test(form.weeklyAmount) && weeklyNum > 0
  const totalWeeks = toTotalWeeks(form.durationValue, form.durationUnit)
  const maxMembersNum = Number(form.maxActiveMembers)
  const maxMembersValid = Number.isInteger(maxMembersNum) && maxMembersNum >= 1 && maxMembersNum <= 1000

  const activeChittus = data.activeChittus ?? data.activeMembers
  const previewActiveTarget =
    weeklyValid && totalWeeks >= 1 ? weeklyNum * activeChittus * totalWeeks : null
  const previewFullTarget =
    weeklyValid && totalWeeks >= 1 && maxMembersValid ? weeklyNum * maxMembersNum * totalWeeks : null

  function validate() {
    const next = {}
    if (!form.schemeNameEn.trim() || !form.schemeNameTa.trim()) {
      next.schemeNameEn = t('settings.validation.nameRequired')
    }
    if (!weeklyValid) {
      next.weeklyAmount = t('settings.validation.weeklyInvalid')
    }
    if (totalWeeks < 1 || totalWeeks > 104) {
      next.durationValue = t('settings.validation.durationInvalid')
    } else if (totalWeeks < data.maxPaidWeek) {
      next.durationValue = t('settings.validation.durationBelowPaid', { week: data.maxPaidWeek })
    }
    if (!maxMembersValid) {
      next.maxActiveMembers = t('settings.validation.maxMembersInvalid')
    } else if (maxMembersNum < activeChittus) {
      next.maxActiveMembers = t('settings.validation.maxBelowActive', { chittus: activeChittus })
    }
    if (!form.startDate) {
      next.startDate = t('settings.validation.startDateRequired')
    }
    return next
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setSavedBanner(false)

    const problems = validate()
    if (Object.keys(problems).length > 0) {
      setErrors(problems)
      return
    }

    setSaving(true)
    try {
      const updated = await updateSettings({
        schemeNameEn: form.schemeNameEn.trim(),
        schemeNameTa: form.schemeNameTa.trim(),
        weeklyAmount: weeklyNum,
        durationValue: Number(form.durationValue),
        durationUnit: form.durationUnit,
        maxActiveMembers: maxMembersNum,
        startDate: form.startDate,
      })
      setData(updated)
      setSavedBanner(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setFormError(errorMessage(err, t))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-maroon-800">⚙️ {t('settings.title')}</h2>
        <p className="mt-1 text-sm text-maroon-700/80">{t('settings.subtitle')}</p>
      </div>

      <Banner tone="success" onClose={() => setSavedBanner(false)}>
        {savedBanner ? t('settings.saved') : ''}
      </Banner>
      <Banner tone="error" onClose={() => setFormError('')}>
        {formError}
      </Banner>

      <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-2xl bg-white p-5 shadow-soft">
        {/* Weekly amount */}
        <Field id="weeklyAmount" label={t('settings.weeklyAmount')} error={errors.weeklyAmount || ''}>
          <input
            id="weeklyAmount"
            type="text"
            inputMode="decimal"
            value={form.weeklyAmount}
            onChange={(e) => set('weeklyAmount')(e.target.value.trim())}
            disabled={saving}
            className={inputClass(errors.weeklyAmount)}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_WEEKLY.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => set('weeklyAmount')(amt)}
                className={`min-h-9 rounded-full px-3 text-xs font-semibold transition ${
                  form.weeklyAmount === amt ? 'bg-maroon-800 text-gold-300' : 'bg-cream-100 text-maroon-800'
                }`}
              >
                ₹{amt}
              </button>
            ))}
          </div>
        </Field>

        {/* Duration unit (Weeks / Months / Years) + number */}
        <div className="space-y-3">
          <p className="text-sm font-semibold text-maroon-800">{t('settings.duration')}</p>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label={t('settings.duration')}>
            {['WEEKS', 'MONTHS', 'YEARS'].map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => {
                  const defaultVal = unit === 'YEARS' ? '1' : unit === 'MONTHS' ? '12' : '52'
                  setForm((cur) => ({ ...cur, durationUnit: unit, durationValue: defaultVal }))
                  setErrors((cur) => ({ ...cur, durationValue: undefined }))
                  setSavedBanner(false)
                }}
                aria-pressed={form.durationUnit === unit}
                className={`min-h-11 rounded-xl border-2 text-sm font-semibold transition ${
                  form.durationUnit === unit
                    ? 'border-gold-400 bg-gold-100 text-maroon-900'
                    : 'border-cream-200 bg-white text-maroon-700'
                }`}
              >
                {t(`settings.unit${unit}`)}
              </button>
            ))}
          </div>

          <Field
            id="durationValue"
            hint={totalWeeks > 0 ? t('settings.computedWeeks', { weeks: totalWeeks }) : ''}
            error={errors.durationValue || ''}
          >
            <input
              id="durationValue"
              type="text"
              inputMode="numeric"
              value={form.durationValue}
              onChange={(e) => set('durationValue')(e.target.value.replace(/[^\d]/g, ''))}
              disabled={saving}
              className={inputClass(errors.durationValue)}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_DURATION[form.durationUnit].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => set('durationValue')(val)}
                  className={`min-h-9 rounded-full px-3 text-xs font-semibold transition ${
                    form.durationValue === val ? 'bg-maroon-800 text-gold-300' : 'bg-cream-100 text-maroon-800'
                  }`}
                >
                  {val} {t(`settings.unit${form.durationUnit}`)}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            id="maxActiveMembers"
            label={t('settings.maxMembers')}
            hint={t('settings.maxMembersHint', { chittus: activeChittus, members: data.activeMembers })}
            error={errors.maxActiveMembers || ''}
          >
            <input
              id="maxActiveMembers"
              type="text"
              inputMode="numeric"
              value={form.maxActiveMembers}
              onChange={(e) => set('maxActiveMembers')(e.target.value.replace(/[^\d]/g, ''))}
              disabled={saving}
              className={inputClass(errors.maxActiveMembers)}
            />
          </Field>

          <Field id="startDate" label={t('settings.startDate')} error={errors.startDate || ''}>
            <input
              id="startDate"
              type="date"
              value={form.startDate}
              onChange={(e) => set('startDate')(e.target.value)}
              disabled={saving}
              className={inputClass(errors.startDate)}
            />
          </Field>
        </div>

        {/* Live Target Formula Card */}
        {previewActiveTarget !== null && (
          <div className="space-y-1.5 rounded-2xl border border-gold-300 bg-gold-100 p-4 text-center text-maroon-900">
            <p className="text-xs font-semibold uppercase tracking-wide text-maroon-700">
              {t('settings.previewTitle')}
            </p>
            <p className="text-base font-bold text-maroon-900">
              {t('settings.activeFormula', {
                chittus: activeChittus,
                weekly: formatMoney(weeklyNum),
                weeks: totalWeeks,
                target: formatMoney(previewActiveTarget),
              })}
            </p>
            {previewFullTarget !== null && (
              <p className="text-xs font-medium text-maroon-700/85">
                {t('settings.fullFormula', {
                  max: maxMembersNum,
                  target: formatMoney(previewFullTarget),
                })}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="schemeNameEn" label={t('settings.schemeNameEn')} error={errors.schemeNameEn || ''}>
            <input
              id="schemeNameEn"
              type="text"
              value={form.schemeNameEn}
              onChange={(e) => set('schemeNameEn')(e.target.value)}
              disabled={saving}
              className={inputClass(errors.schemeNameEn)}
            />
          </Field>

          <Field id="schemeNameTa" label={t('settings.schemeNameTa')}>
            <input
              id="schemeNameTa"
              type="text"
              lang="ta"
              value={form.schemeNameTa}
              onChange={(e) => set('schemeNameTa')(e.target.value)}
              disabled={saving}
              className={inputClass(false)}
            />
          </Field>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-14 w-full rounded-2xl bg-maroon-800 text-lg font-semibold text-gold-300 shadow-soft active:scale-[0.98] disabled:opacity-70"
        >
          {saving ? t('settings.saving') : t('settings.save')}
        </button>
      </form>
    </div>
  )
}
