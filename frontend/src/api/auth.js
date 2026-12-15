import { apiRequest } from './client.js'

// POST /api/auth/login -> { token, tokenType, expiresInMs, admin }
export function loginRequest(username, password) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: { username, password },
    auth: false,
  })
}

// GET /api/auth/me -> { id, username, fullName, role, active }
export function fetchCurrentAdmin() {
  return apiRequest('/auth/me')
}
