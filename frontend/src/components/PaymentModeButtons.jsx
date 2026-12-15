import { useLanguage } from '../context/LanguageContext.jsx'

export const PAYMENT_MODES = ['CASH', 'UPI', 'BANK_TRANSFER']

// Three large buttons: Cash / UPI / Bank
export default function PaymentModeButtons({ value, onChange }) {
  const { t } = useLanguage()

  return (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label={t('payments.mode')}>
      {PAYMENT_MODES.map((mode) => (
        <button
          key={mode}
          type="button"
          onClick={() => onChange(mode)}
          aria-pressed={value === mode}
          className={`min-h-12 rounded-xl border-2 text-sm font-semibold transition ${
            value === mode ? 'border-gold-400 bg-gold-100 text-maroon-900' : 'border-cream-200 bg-white text-maroon-700'
          }`}
        >
          {t(`payments.mode${mode}`)}
        </button>
      ))}
    </div>
  )
}
