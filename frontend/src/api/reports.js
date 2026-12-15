import { apiRequest } from './client.js'

// GET /api/reports/summary -> overall progress against the target
export function fetchSummary() {
  return apiRequest('/reports/summary')
}

// GET /api/reports/members -> paid and pending weeks for each member
// upToWeek is optional; the backend defaults it to the current week
export function fetchMemberReports({ activeOnly = true, upToWeek } = {}) {
  const params = new URLSearchParams({ activeOnly: String(activeOnly) })
  if (upToWeek != null) {
    params.set('upToWeek', String(upToWeek))
  }
  return apiRequest(`/reports/members?${params}`)
}

// GET /api/reports/weeks -> weeks 1..52 with paid count, collected, expected, pending count
export function fetchWeekReports() {
  return apiRequest('/reports/weeks')
}

// GET /api/reports/weeks/{week}/pending -> active members who have not paid that week
export function fetchWeekPending(week) {
  return apiRequest(`/reports/weeks/${week}/pending`)
}
