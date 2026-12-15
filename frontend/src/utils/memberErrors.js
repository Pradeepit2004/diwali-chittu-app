// Turns backend member errors into a message in the current language.
// Field errors from validation (400) are returned separately so each input can show its own.
import { errorMessage } from './errorMessage.js'

export function memberSaveError(error, t) {
  const text = error?.message || ''

  if (error?.status === 409) {
    if (/phone number/i.test(text)) return t('members.errors.duplicatePhone')
    if (/member code/i.test(text)) return t('members.errors.duplicateCode')
    if (/limit/i.test(text)) return t('members.errors.limitReached')
  }
  return errorMessage(error, t)
}
