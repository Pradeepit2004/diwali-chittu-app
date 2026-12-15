import { Navigate, useLocation } from 'react-router'
import { useAuth } from '../context/AuthContext.jsx'
import LoadingScreen from './LoadingScreen.jsx'

// Shows the page only to a logged-in admin; otherwise sends them to /login
export default function ProtectedRoute({ children }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'checking') {
    return <LoadingScreen />
  }
  if (status !== 'authenticated') {
    // Remember where they wanted to go, so login can bring them back
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return children
}
