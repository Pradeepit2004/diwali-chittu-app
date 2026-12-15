import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { fetchCurrentAdmin, loginRequest } from '../api/auth.js'
import { setUnauthorizedHandler, TOKEN_KEY } from '../api/client.js'

// Keeps the admin's JWT, profile and login status for the whole app
const AuthContext = createContext(null)

const ADMIN_KEY = 'chittu.admin'
const EXPIRES_KEY = 'chittu.expiresAt'

function clearStorage() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(ADMIN_KEY)
  localStorage.removeItem(EXPIRES_KEY)
}

// Restores a saved session if the token has not expired
function readStoredSession() {
  const token = localStorage.getItem(TOKEN_KEY)
  const expiresAt = Number(localStorage.getItem(EXPIRES_KEY) || 0)
  if (!token || expiresAt <= Date.now()) {
    clearStorage()
    return { token: null, admin: null, expiresAt: 0 }
  }
  let admin = null
  try {
    admin = JSON.parse(localStorage.getItem(ADMIN_KEY) || 'null')
  } catch {
    admin = null
  }
  return { token, admin, expiresAt }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredSession)
  // 'checking' while the saved token is verified with /api/auth/me
  const [status, setStatus] = useState(() => (session.token ? 'checking' : 'anonymous'))
  // Message key to show on the login page, e.g. 'errors.sessionExpired'
  const [notice, setNotice] = useState(null)

  const logout = useCallback((reason) => {
    clearStorage()
    setSession({ token: null, admin: null, expiresAt: 0 })
    setStatus('anonymous')
    setNotice(reason === 'expired' ? 'errors.sessionExpired' : null)
  }, [])

  const login = useCallback(async (username, password) => {
    const result = await loginRequest(username, password)
    const expiresAt = Date.now() + result.expiresInMs
    localStorage.setItem(TOKEN_KEY, result.token)
    localStorage.setItem(ADMIN_KEY, JSON.stringify(result.admin))
    localStorage.setItem(EXPIRES_KEY, String(expiresAt))
    setSession({ token: result.token, admin: result.admin, expiresAt })
    setStatus('authenticated')
    setNotice(null)
    return result.admin
  }, [])

  // Any 401 from a protected API call logs the admin out
  useEffect(() => {
    setUnauthorizedHandler(() => logout('expired'))
    return () => setUnauthorizedHandler(null)
  }, [logout])

  // On app start, confirm the saved token is still accepted by the backend
  useEffect(() => {
    if (status !== 'checking') {
      return undefined
    }
    let cancelled = false
    fetchCurrentAdmin()
      .then((admin) => {
        if (cancelled) return
        localStorage.setItem(ADMIN_KEY, JSON.stringify(admin))
        setSession((current) => ({ ...current, admin }))
        setStatus('authenticated')
      })
      .catch((error) => {
        if (cancelled) return
        if (error.status === 401 || error.status === 403) {
          logout('expired')
        } else {
          // Backend not reachable right now: keep the saved session; screens will show the error
          setStatus('authenticated')
        }
      })
    return () => {
      cancelled = true
    }
  }, [status, logout])

  // Log out automatically when the token's time runs out
  useEffect(() => {
    if (!session.token || !session.expiresAt) {
      return undefined
    }
    const remaining = session.expiresAt - Date.now()
    const timer = setTimeout(() => logout('expired'), Math.max(0, Math.min(remaining, 2147483647)))
    return () => clearTimeout(timer)
  }, [session.token, session.expiresAt, logout])

  const value = useMemo(
    () => ({
      admin: session.admin,
      status,
      isAuthenticated: status === 'authenticated',
      notice,
      login,
      logout,
    }),
    [session.admin, status, notice, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}
