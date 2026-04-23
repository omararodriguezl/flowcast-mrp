import React, { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { supabase } from './lib/supabase'
import { useAuthStore } from './stores/authStore'
import { useThemeStore } from './stores/themeStore'
import './i18n'

import { Layout } from './components/layout/Layout'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { RollingForecastPage } from './pages/RollingForecastPage'
import { ProductsPage } from './pages/ProductsPage'
import { RawMaterialsPage } from './pages/RawMaterialsPage'
import { SuppliesPage } from './pages/SuppliesPage'
import { SalesOrdersPage } from './pages/SalesOrdersPage'
import { ClientsPage } from './pages/ClientsPage'
import { PurchaseOrdersPage } from './pages/PurchaseOrdersPage'
import { InventoryPage } from './pages/InventoryPage'
import { SuppliersPage } from './pages/SuppliersPage'
import { ImportPage } from './pages/ImportPage'
import { ExportPage } from './pages/ExportPage'
import { SettingsPage } from './pages/SettingsPage'
import { PageSpinner } from './components/ui/Spinner'
import { ToastContainer } from './components/ui/Toast'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 2 * 60 * 1000,
    },
  },
})

function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading, setUser, setRole, setLoading } = useAuthStore()
  const [recovering, setRecovering] = React.useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null)
      if (session?.user) {
        supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', session.user.id)
          .single()
          .then(({ data }) => setRole(data?.role || 'viewer'))
      }
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecovering(true)
        setUser(session?.user || null)
        return
      }
      setRecovering(false)
      setUser(session?.user || null)
      if (session?.user) {
        supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', session.user.id)
          .single()
          .then(({ data }) => setRole(data?.role || 'viewer'))
      } else {
        setRole(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#0A0F1E] flex items-center justify-center">
        <PageSpinner />
      </div>
    )
  }

  if (recovering) return <LoginPage initialMode="reset" onResetDone={() => setRecovering(false)} />
  if (!user) return <LoginPage />
  return <>{children}</>
}

function ThemeInit() {
  const { theme } = useThemeStore()
  useEffect(() => {
    const html = document.documentElement
    if (theme === 'dark') html.classList.add('dark')
    else html.classList.remove('dark')
  }, [theme])
  return null
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeInit />
        <AuthGate>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<DashboardPage />} />
              <Route path="forecast" element={<RollingForecastPage />} />
              <Route path="products" element={<ProductsPage />} />
              <Route path="raw-materials" element={<RawMaterialsPage />} />
              <Route path="supplies" element={<SuppliesPage />} />
              <Route path="orders" element={<SalesOrdersPage />} />
              <Route path="clients" element={<ClientsPage />} />
              <Route path="purchase-orders" element={<PurchaseOrdersPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="suppliers" element={<SuppliersPage />} />
              <Route path="import" element={<ImportPage />} />
              <Route path="export" element={<ExportPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </AuthGate>
        <ToastContainer />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
