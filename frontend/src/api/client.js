// Small fetch wrapper for the Spring Boot API.
// - Adds the JWT as "Authorization: Bearer <token>"
// - Turns error responses into ApiError with the backend's JSON message
// - Calls a handler on 401 so the app can log out automatically

export const TOKEN_KEY = 'chittu.token'

// In development Vite forwards /api to http://localhost:8080 (see vite.config.js)
const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

let unauthorizedHandler = null

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

export class ApiError extends Error {
  constructor(status, message, fieldErrors = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status // 0 means the server could not be reached
    this.fieldErrors = fieldErrors // e.g. { phoneNumber: "Phone number is required" }
  }
}

export async function apiRequest(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const token = auth ? localStorage.getItem(TOKEN_KEY) : null
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'NETWORK')
  }

  // Read the body once; it may be empty or not JSON (e.g. proxy errors)
  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    // An expired or invalid token on a protected call -> log out
    if (response.status === 401 && token && unauthorizedHandler) {
      unauthorizedHandler()
    }
    // 5xx without our JSON body usually means the backend is not running (Vite proxy error)
    if (response.status >= 500 && !data) {
      throw new ApiError(0, 'NETWORK')
    }
    throw new ApiError(response.status, data?.message || `HTTP ${response.status}`, data?.errors || null)
  }

  return data
}
