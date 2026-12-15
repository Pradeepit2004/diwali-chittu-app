import { Route, Routes } from 'react-router'
import AppLayout from './components/AppLayout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import LoanDetailPage from './pages/loans/LoanDetailPage.jsx'
import LoanFormPage from './pages/loans/LoanFormPage.jsx'
import LoansPage from './pages/loans/LoansPage.jsx'
import MemberDetailPage from './pages/members/MemberDetailPage.jsx'
import MemberFormPage from './pages/members/MemberFormPage.jsx'
import MembersPage from './pages/members/MembersPage.jsx'
import PaymentEditPage from './pages/payments/PaymentEditPage.jsx'
import PaymentFormPage from './pages/payments/PaymentFormPage.jsx'
import PaymentsPage from './pages/payments/PaymentsPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import RemindersPage from './pages/RemindersPage.jsx'
import ReportsPage from './pages/reports/ReportsPage.jsx'
import WeekPendingPage from './pages/reports/WeekPendingPage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'

// All screens. Everything except /login needs the admin to be logged in.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="members/new" element={<MemberFormPage />} />
        <Route path="members/:id" element={<MemberDetailPage />} />
        <Route path="members/:id/edit" element={<MemberFormPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="payments/new" element={<PaymentFormPage />} />
        <Route path="payments/:id/edit" element={<PaymentEditPage />} />
        <Route path="loans" element={<LoansPage />} />
        <Route path="loans/new" element={<LoanFormPage />} />
        <Route path="loans/:id" element={<LoanDetailPage />} />
        <Route path="loans/:id/edit" element={<LoanFormPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="reports/weeks/:week" element={<WeekPendingPage />} />
        <Route path="reminders" element={<RemindersPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
