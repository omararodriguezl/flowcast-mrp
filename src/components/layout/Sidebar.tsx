import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  LayoutDashboard, TrendingUp, Package, FlaskConical, Box, ShoppingCart,
  Users, ClipboardList, Warehouse, Truck, Upload, Download, Settings, X
} from 'lucide-react'

const navItems = [
  { to: '/', icon: LayoutDashboard, labelKey: 'nav.dashboard', end: true },
  { to: '/forecast', icon: TrendingUp, labelKey: 'nav.forecast' },
  { to: '/products', icon: Package, labelKey: 'nav.products' },
  { to: '/raw-materials', icon: FlaskConical, labelKey: 'nav.rawMaterials' },
  { to: '/supplies', icon: Box, labelKey: 'nav.supplies' },
  { to: '/orders', icon: ShoppingCart, labelKey: 'nav.orders' },
  { to: '/clients', icon: Users, labelKey: 'nav.clients' },
  { to: '/purchase-orders', icon: ClipboardList, labelKey: 'nav.purchaseOrders' },
  { to: '/inventory', icon: Warehouse, labelKey: 'nav.inventory' },
  { to: '/suppliers', icon: Truck, labelKey: 'nav.suppliers' },
  { to: '/import', icon: Upload, labelKey: 'nav.import' },
  { to: '/export', icon: Download, labelKey: 'nav.export' },
  { to: '/settings', icon: Settings, labelKey: 'nav.settings' },
]

interface SidebarProps {
  open?: boolean
  onClose?: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { t } = useTranslation()

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 z-50 h-full flex flex-col
          w-56 bg-white dark:bg-[#080C18] border-r border-gray-200 dark:border-gray-800
          transform transition-transform duration-200 ease-in-out
          lg:translate-x-0 lg:static lg:z-auto
          ${open ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center">
              <TrendingUp size={14} className="text-white" />
            </div>
            <span className="font-bold text-gray-900 dark:text-white tracking-tight">FlowCast</span>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X size={16} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-2 px-2 scrollbar-thin">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors mb-0.5
                ${isActive
                  ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100'
                }`
              }
            >
              <item.icon size={16} className="flex-shrink-0" />
              <span className="truncate">{t(item.labelKey)}</span>
            </NavLink>
          ))}
        </nav>

        {/* Version */}
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800">
          <p className="text-xs text-gray-400 dark:text-gray-600">FlowCast MRP v1.0</p>
        </div>
      </aside>
    </>
  )
}
