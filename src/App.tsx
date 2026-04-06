import { Component, type ReactElement, type ReactNode, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { useRealtimeStock } from './hooks/useRealtimeStock'
import { DashboardPage } from './pages/DashboardPage'
import { BarcodeLabelsPage } from './pages/BarcodeLabelsPage'
import { InventoryPage } from './pages/InventoryPage'
import { CustomersPage } from './pages/CustomersPage'
import { CouponsPage } from './pages/CouponsPage'
import { LoginPage } from './pages/LoginPage'
import { POSPage } from './pages/POSPage'
import { ProductFormPage } from './pages/ProductFormPage'
import { PurchasesPage } from './pages/PurchasesPage'
import { ReportsPage } from './pages/ReportsPage'
import { useAuthStore } from './stores/useAuthStore'
import { usePOSStore } from './stores/usePOSStore'

function ProtectedRoute({ children }: { children: ReactElement }) {
  const initialized = useAuthStore((state) => state.initialized)
  const profile = useAuthStore((state) => state.profile)

  if (!initialized) {
    return (
      <div className="grid min-h-screen place-items-center bg-vault text-slate-900">
        <div className="rounded-xl border border-white/60 bg-white/35 px-6 py-4 font-lcd text-2xl tracking-widest shadow-skeuo backdrop-blur-md">
          INITIALIZING TERMINAL...
        </div>
      </div>
    )
  }

  if (!profile) {
    return <Navigate to="/login" replace />
  }

  return children
}

type RootErrorBoundaryState = {
  error: Error | null
}

class RootErrorBoundary extends Component<{ children: ReactNode }, RootErrorBoundaryState> {
  state: RootErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): RootErrorBoundaryState {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-vault px-6 py-10 text-slate-900">
          <div className="mx-auto max-w-3xl rounded-2xl border border-rose-200 bg-white/52 p-6 shadow-xl shadow-slate-900/20 backdrop-blur-md">
            <h1 className="text-2xl font-semibold text-rose-700">Application Error</h1>
            <p className="mt-2 text-slate-800">
              A runtime error occurred while rendering this page. Please refresh and try again.
            </p>
            <pre className="mt-4 max-h-80 overflow-auto rounded-xl border border-rose-200/80 bg-white/72 p-4 text-sm text-rose-700">
              {this.state.error.message}
            </pre>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

function AppBootstrap() {
  const init = useAuthStore((state) => state.init)
  const profile = useAuthStore((state) => state.profile)
  const hydrateOfflineQueue = usePOSStore((state) => state.hydrateOfflineQueue)
  const syncOfflineQueue = usePOSStore((state) => state.syncOfflineQueue)

  useRealtimeStock()

  useEffect(() => {
    init().catch(() => undefined)
    hydrateOfflineQueue().catch(() => undefined)
  }, [init, hydrateOfflineQueue])

  useEffect(() => {
    if (!profile) return
    syncOfflineQueue(profile.id).catch(() => undefined)
  }, [profile, syncOfflineQueue])

  return null
}

function App() {
  return (
    <BrowserRouter>
      <RootErrorBoundary>
        <AppBootstrap />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/coupons" element={<CouponsPage />} />
            <Route path="/labels" element={<BarcodeLabelsPage />} />
            <Route path="/pos" element={<POSPage />} />
            <Route path="/products/new" element={<ProductFormPage />} />
            <Route path="/products/:id" element={<ProductFormPage />} />
            <Route path="/purchases" element={<PurchasesPage />} />
            <Route path="/reports" element={<ReportsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </RootErrorBoundary>
    </BrowserRouter>
  )
}

export default App
