import { apiRequest } from './client.js'

// Member Loans & Interest API (admin Bearer token added automatically)

// GET /api/loans/summary -> active loaned out, interest earned, expected monthly interest, cash in hand
export function fetchLoanSummary() {
  return apiRequest('/loans/summary')
}

// GET /api/loans?memberId=&status=ACTIVE|CLOSED|ALL
export function listLoans({ memberId, status } = {}) {
  const params = new URLSearchParams()
  if (memberId) params.set('memberId', String(memberId))
  if (status) params.set('status', status)
  const query = params.toString()
  return apiRequest(`/loans${query ? `?${query}` : ''}`)
}

// GET /api/loans/{id} -> { loan, repayments }
export function getLoan(id) {
  return apiRequest(`/loans/${id}`)
}

// POST /api/loans -> 201 with created loan
export function createLoan(loan) {
  return apiRequest('/loans', { method: 'POST', body: loan })
}

// PUT /api/loans/{id} -> update an active loan
export function updateLoan(id, loan) {
  return apiRequest(`/loans/${id}`, { method: 'PUT', body: loan })
}

// POST /api/loans/{id}/repayments -> 201 with updated { loan, repayments }
export function recordLoanRepayment(loanId, repayment) {
  return apiRequest(`/loans/${loanId}/repayments`, { method: 'POST', body: repayment })
}

// GET /api/loans/{id}/calculate-interest?closeDate=yyyy-MM-dd
export function calculateLoanInterest(loanId, closeDate) {
  const params = new URLSearchParams({ closeDate })
  return apiRequest(`/loans/${loanId}/calculate-interest?${params}`)
}

// POST /api/loans/{id}/settle -> records remaining principal + final interest and closes loan
export function settleLoan(loanId, payload) {
  return apiRequest(`/loans/${loanId}/settle`, { method: 'POST', body: payload })
}
