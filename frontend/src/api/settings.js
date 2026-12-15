import { apiRequest } from './client.js'

// Chittu scheme settings API (admin Bearer token added automatically)

// GET /api/settings
export function fetchSettings() {
  return apiRequest('/settings')
}

// PUT /api/settings
export function updateSettings(payload) {
  return apiRequest('/settings', { method: 'PUT', body: payload })
}
