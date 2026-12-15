import { errorMessage } from './errorMessage.js'

// Field errors (400) from the backend, mapped to our translated messages
const FIELD_KEYS = {
  memberId: 'payments.validation.memberRequired',
  weekNumber: 'payments.validation.weekRange',
  amount: 'payments.validation.amountInvalid',
  paymentDate: 'payments.validation.dateFuture',
  notes: 'payments.validation.notesTooLong',
}

// { amount: 'payments.validation.amountInvalid', ... } for the inputs to show
export function paymentFieldErrors(error) {
  const result = {}
  Object.keys(error?.fieldErrors || {}).forEach((field) => {
    if (FIELD_KEYS[field]) result[field] = FIELD_KEYS[field]
  })
  return result
}

// One readable message (English or Tamil) for a failed save
export function paymentSaveError(error, t, week) {
  const text = error?.message || ''

  if (error?.status === 409) {
    if (/no balance/i.test(text)) return t('payments.errors.noBalance')
    if (/already paid/i.test(text)) {
      const found = text.match(/Week (\d+)/i)
      return t('payments.errors.weekPaid', { week: found ? found[1] : week })
    }
    if (/active members/i.test(text)) return t('payments.errors.inactiveMember')
  }
  if (error?.status === 404) {
    return /member/i.test(text) ? t('payments.errors.memberNotFound') : t('payments.errors.notFound')
  }
  if (error?.status === 400) {
    const fields = paymentFieldErrors(error)
    const first = Object.values(fields)[0]
    if (first) return t(first)
  }
  return errorMessage(error, t)
}
