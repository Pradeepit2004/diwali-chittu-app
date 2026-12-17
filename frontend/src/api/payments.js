import { apiRequest } from './client.js'

// Payments API (admin token is added automatically). There is no delete: mistakes are corrected with PUT.

// GET /api/payments?memberId=&weekNumber= (both filters optional)
export function listPayments({ memberId, weekNumber } = {}) {
  const params = new URLSearchParams()
  if (memberId) params.set('memberId', String(memberId))
  if (weekNumber) params.set('weekNumber', String(weekNumber))
  const query = params.toString()
  return apiRequest(`/payments${query ? `?${query}` : ''}`)
}

// GET /api/payments/{id}
export function getPayment(id) {
  return apiRequest(`/payments/${id}`)
}

// POST /api/payments -> one weekly record
export function createPayment(payment) {
  return apiRequest('/payments', { method: 'POST', body: payment })
}

// PUT /api/payments/{id}
export function updatePayment(id, payment) {
  return apiRequest(`/payments/${id}`, { method: 'PUT', body: payment })
}

// DELETE /api/payments/{id}
export function deletePayment(id) {
  return apiRequest(`/payments/${id}`, { method: 'DELETE' })
}

// DELETE /api/payments/member/{memberId}?weeks=5,6,7
export function deleteMemberWeekPayments(memberId, weeks) {
  const list = weeks.map((w) => encodeURIComponent(w)).join(',')
  return apiRequest(`/payments/member/${memberId}?weeks=${list}`, { method: 'DELETE' })
}
