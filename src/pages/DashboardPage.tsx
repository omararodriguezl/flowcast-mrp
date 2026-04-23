import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { addWeeks, format, startOfToday } from 'date-fns'
import { AlertTriangle, ShoppingCart, ClipboardList, TrendingDown } from 'lucide-react'
import { runMRP, type AlertStatus } from '../services/mrpEngine'
import { KpiCard } from '../components/ui/KpiCard'
import { Card, CardHeader } from '../components/ui/Card'
import { Table, Thead, Tbody, Th, Td, Tr, EmptyRow } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { PageSpinner } from '../components/ui/Spinner'
import { usePurchaseOrders, useSalesOrders } from '../hooks/useSupabaseQuery'
import { useNavigate } from 'react-router-dom'

const alertVariant: Record<AlertStatus, 'red' | 'orange' | 'yellow' | 'green' | 'gray'> = {
  overdue: 'red',
  urgent: 'orange',
  warning: 'yellow',
  ok: 'green',
  covered: 'gray',
}

const alertLabel: Record<AlertStatus, string> = {
  overdue: 'Overdue',
  urgent: 'Urgent',
  warning: 'Warning',
  ok: 'OK',
  covered: 'Covered',
}

export function DashboardPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const today = startOfToday()
  const end = addWeeks(today, 12)

  const { data: mrpData, isLoading: mrpLoading } = useQuery({
    queryKey: ['mrp', today.toISOString(), end.toISOString()],
    queryFn: () => runMRP(today, end),
    staleTime: 5 * 60 * 1000,
  })

  const { data: orders } = useSalesOrders()
  const { data: pos } = usePurchaseOrders()

  const activeOrders = orders?.length || 0
  const mrpAlerts = mrpData?.filter((r) => r.alert_status !== 'covered').length || 0
  const suggestedPOs = mrpData?.filter((r) => r.net_to_buy > 0).length || 0
  const belowMin = mrpData?.filter((r) => r.current_stock === 0).length || 0

  if (mrpLoading) return <PageSpinner />

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title={t('dashboard.activeOrders')}
          value={activeOrders}
          icon={<ShoppingCart size={18} />}
          iconColor="text-blue-500"
        />
        <KpiCard
          title={t('dashboard.mrpAlerts')}
          value={mrpAlerts}
          icon={<AlertTriangle size={18} />}
          iconColor="text-red-500"
        />
        <KpiCard
          title={t('dashboard.suggestedPOs')}
          value={suggestedPOs}
          icon={<ClipboardList size={18} />}
          iconColor="text-orange-500"
        />
        <KpiCard
          title={t('dashboard.belowMinimum')}
          value={belowMin}
          icon={<TrendingDown size={18} />}
          iconColor="text-yellow-500"
        />
      </div>

      {/* MRP Alert Panel */}
      <Card>
        <CardHeader
          title={t('dashboard.mrpPanel')}
          subtitle="Sorted by urgency — requires attention first"
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/purchase-orders')}
              icon={<ClipboardList size={13} />}
            >
              {t('dashboard.createPO')}
            </Button>
          }
        />
        <Table>
          <Thead>
            <tr>
              <Th>{t('dashboard.component')}</Th>
              <Th>Type</Th>
              <Th>SKU</Th>
              <Th>{t('dashboard.needed')}</Th>
              <Th>{t('dashboard.currentStock')}</Th>
              <Th>{t('dashboard.toBuy')}</Th>
              <Th>{t('common.supplier')}</Th>
              <Th>{t('dashboard.deadline')}</Th>
              <Th>{t('dashboard.daysLeft')}</Th>
              <Th>Status</Th>
            </tr>
          </Thead>
          <Tbody>
            {!mrpData || mrpData.length === 0 ? (
              <EmptyRow colSpan={10} message="No MRP requirements in the next 12 weeks" />
            ) : (
              mrpData.map((req) => (
                <Tr
                  key={req.id}
                  highlight={req.alert_status === 'overdue'}
                  className={req.alert_status === 'overdue' ? 'animate-pulse-alert' : ''}
                >
                  <Td className="font-medium text-gray-900 dark:text-gray-100">{req.name}</Td>
                  <Td>
                    <Badge variant={req.component_type === 'raw_material' ? 'green' : 'blue'}>
                      {req.component_type === 'raw_material' ? 'MP' : 'Insumo'}
                    </Badge>
                  </Td>
                  <Td className="font-mono text-xs">{req.sku}</Td>
                  <Td>{req.total_needed.toLocaleString()} {req.unit}</Td>
                  <Td className={req.current_stock === 0 ? 'text-red-500 font-semibold' : ''}>
                    {req.current_stock.toLocaleString()}
                  </Td>
                  <Td className={req.net_to_buy > 0 ? 'font-semibold text-orange-600 dark:text-orange-400' : 'text-gray-400'}>
                    {req.net_to_buy > 0 ? req.net_to_buy.toLocaleString() : '—'}
                  </Td>
                  <Td>{req.supplier_name || <span className="text-red-400">No supplier</span>}</Td>
                  <Td>{format(new Date(req.order_deadline), 'MMM d, yyyy')}</Td>
                  <Td>
                    <span className={req.days_until_deadline <= 0 ? 'text-red-500 font-bold' : req.days_until_deadline <= 7 ? 'text-orange-500 font-semibold' : ''}>
                      {req.days_until_deadline <= 0 ? `${Math.abs(req.days_until_deadline)}d late` : `${req.days_until_deadline}d`}
                    </span>
                  </Td>
                  <Td>
                    <Badge variant={alertVariant[req.alert_status]}>
                      {alertLabel[req.alert_status]}
                    </Badge>
                  </Td>
                </Tr>
              ))
            )}
          </Tbody>
        </Table>
      </Card>

      {/* Recent POs */}
      {pos && pos.length > 0 && (
        <Card>
          <CardHeader title="Recent Purchase Orders" subtitle="Latest activity" />
          <Table>
            <Thead>
              <tr>
                <Th>PO #</Th>
                <Th>Component</Th>
                <Th>Quantity</Th>
                <Th>Supplier</Th>
                <Th>Expected</Th>
                <Th>Status</Th>
              </tr>
            </Thead>
            <Tbody>
              {pos.slice(0, 8).map((po) => (
                <Tr key={po.id} onClick={() => navigate('/purchase-orders')}>
                  <Td className="font-mono text-xs font-medium">{po.po_number}</Td>
                  <Td>{(po as any).raw_materials?.name || (po as any).supplies?.name || '—'}</Td>
                  <Td>{Number(po.quantity_ordered).toLocaleString()}</Td>
                  <Td>{(po as any).suppliers?.name || <span className="text-red-400">Unassigned</span>}</Td>
                  <Td>{po.expected_arrival ? format(new Date(po.expected_arrival), 'MMM d') : '—'}</Td>
                  <Td>
                    <Badge variant={po.status === 'confirmed' ? 'green' : po.status === 'approved' ? 'blue' : po.status === 'pending_for_approval' ? 'orange' : 'gray'}>
                      {po.status === 'pending_for_approval' ? 'Pending' : po.status}
                    </Badge>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}
    </div>
  )
}
