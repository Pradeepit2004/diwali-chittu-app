import { apiRequest } from './client.js'

// Members API (admin token is added automatically by apiRequest)

// GET /api/members -> every member (active and inactive); the screen filters locally
export function listMembers() {
  return apiRequest('/members')
}

// GET /api/members/{id}
export function getMember(id) {
  return apiRequest(`/members/${id}`)
}

// POST /api/members -> 201 with the saved member
export function createMember(member) {
  return apiRequest('/members', { method: 'POST', body: member })
}

// PUT /api/members/{id}
export function updateMember(id, member) {
  return apiRequest(`/members/${id}`, { method: 'PUT', body: member })
}

// PATCH /api/members/{id}/deactivate (soft delete; history is kept)
export function deactivateMember(id) {
  return apiRequest(`/members/${id}/deactivate`, { method: 'PATCH' })
}

// PATCH /api/members/{id}/reactivate
export function reactivateMember(id) {
  return apiRequest(`/members/${id}/reactivate`, { method: 'PATCH' })
}
