import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { StoreProvider } from './store'
import { Layout, Skeletons } from './components/ui'
import {
  AdminPage, ContactPage, EventPage, HomePage, HowItWorksPage,
  NotFoundPage, OrderLookupPage, PrivacyPage, TermsPage,
} from './pages/Public'
import { LoginPage, RequireRole, SignupPage } from './pages/Auth'
import { MyTicketsPage } from './pages/Customer'

const SuperAdminPage = lazy(() => import('./pages/SuperAdmin'))
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboard'))

const fallback = <div className="py-10"><Skeletons count={3} /></div>

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Layout>
          <Suspense fallback={fallback}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/event/:slug" element={<EventPage />} />
              <Route path="/order-lookup" element={<OrderLookupPage />} />
              <Route path="/lookup" element={<Navigate to="/order-lookup" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/sign-up" element={<Navigate to="/signup" replace />} />
              <Route path="/register" element={<Navigate to="/signup" replace />} />
              <Route path="/how-it-works" element={<HowItWorksPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/my-tickets" element={
                <RequireRole role="customer"><MyTicketsPage /></RequireRole>
              } />
              <Route path="/super-admin/*" element={
                <RequireRole role="super_admin"><SuperAdminPage /></RequireRole>
              } />
              <Route path="/dashboard/*" element={
                <RequireRole role="admin"><AdminDashboardPage /></RequireRole>
              } />
              {/* Per-organiser public page: thetakeover.fun/<admin-slug> */}
              <Route path="/:slug" element={<AdminPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </Layout>
      </BrowserRouter>
    </StoreProvider>
  )
}
