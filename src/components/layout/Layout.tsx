import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Sidebar } from './Sidebar'
import { Navbar } from './Navbar'
import { ToastContainer } from '../ui/Toast'

const pageTitles: Record<string, string> = {
  '/': 'nav.dashboard',
  '/forecast': 'nav.forecast',
  '/products': 'nav.products',
  '/raw-materials': 'nav.rawMaterials',
  '/supplies': 'nav.supplies',
  '/orders': 'nav.orders',
  '/clients': 'nav.clients',
  '/purchase-orders': 'nav.purchaseOrders',
  '/inventory': 'nav.inventory',
  '/suppliers': 'nav.suppliers',
  '/import': 'nav.import',
  '/export': 'nav.export',
  '/settings': 'nav.settings',
}

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const { t } = useTranslation()

  const titleKey = Object.keys(pageTitles).find((k) =>
    k === '/' ? location.pathname === '/' : location.pathname.startsWith(k)
  )
  const title = titleKey ? t(pageTitles[titleKey]) : ''

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-[#0A0F1E]">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar onMenuClick={() => setSidebarOpen(true)} title={title} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 scrollbar-thin">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  )
}
