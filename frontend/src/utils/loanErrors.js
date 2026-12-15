import { errorMessage } from './errorMessage.js'

const FIELD_KEYS = {
  memberId: 'loans.validation.memberRequired',
  principalAmount: 'loans.validation.principalInvalid',
  monthlyInterestRate: 'loans.validation.rateInvalid',
  durationMonths: 'loans.validation.durationInvalid',
  loanDate: 'loans.validation.dateFuture',
  repaymentType: 'loans.validation.typeRequired',
  amount: 'loans.validation.amountInvalid',
  paymentDate: 'loans.validation.dateFuture',
  notes: 'loans.validation.notesTooLong',
}

export function loanFieldErrors(error) {
  const result = {}
  Object.keys(error?.fieldErrors || {}).forEach((field) => {
    if (FIELD_KEYS[field]) result[field] = FIELD_KEYS[field]
  })
  return result
}

export function loanSaveError(error, t) {
  const text = error?.message || ''

  if (error?.status === 409) {
    if (/no balance/i.test(text)) return t('loans.errors.noBalance')
    if (/cannot exceed calculated interest|cannot exceed maximum allowed interest/i.test(text)) {
      return text
    }
    if (/active members/i.test(text)) return t('loans.errors.inactiveMember')
    if (/exceeds remaining principal/i.test(text)) return t('loans.errors.exceedsPrincipal')
    if (/closed loans cannot be edited/i.test(text)) return t('loans.errors.closedEdit')
    if (/closed loan/i.test(text)) return t('loans.errors.closedRepayment')
    if (/less than already repaid/i.test(text)) return t('loans.errors.belowRepaid')
  }
  if (error?.status === 404) {
    return /member/i.test(text) ? t('loans.errors.memberNotFound') : t('loans.errors.notFound')
  }
  if (error?.status === 400) {
    if (/before the loan date/i.test(text)) return t('loans.errors.beforeLoanDate')
    if (/after the earliest repayment date/i.test(text)) return t('loans.errors.afterRepaymentDate')
    const fields = loanFieldErrors(error)
    const first = Object.values(fields)[0]
    if (first) return t(first)
  }
  return errorMessage(error, t)
}
