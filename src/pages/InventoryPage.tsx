import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { format } from 'date-fns'
import { AlertTriangle, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { useRawMaterials, useSupplies, useStockMovements, useCreateStockMovement } from '../hooks/useSupabaseQuery'
import { Card, CardHeader } from '../components/ui/Card'
import { Table, Thead, Tbody, Th, Td, Tr, EmptyRow } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Select, Textarea } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'
import { PageSpinner } from '../components/ui/Spinner'
import { useAuthStore } from '../stores/authStore'

const movementIcons = {
  receipt: <TrendingUp size={13} className="text-emerald-500" />,
  consumption: <TrendingDown size={13} className="text-red-500" />,
  adjustment: <Minus size={13} className="text-yellow-500" />,
  return: <TrendingUp size={13} className="text-blue-500" />,
}

export function InventoryPage() {
  const { t } = useTranslation()
  const { data: rms, isLoading: rmsLoading } = useRawMaterials()
  const { data: ss, isLoading: ssLoading } = useSupplies()
  const { data: movements } = useStockMovements()
  const createMovement = useCreateStockMovement()
  const { user } = useAuthStore()

  const [activeTab, setActiveTab] = useState<'raw_material' | 'supply'>('raw_material')
  const [adjustModalOpen, setAdjustModalOpen] = useState(false)
  const [adjustForm, setAdjustForm] = useState({
    component_type: 'raw_material' as 'raw_material' | 'supply',
    component_id: '', movement_type: 'adjustment' as 'receipt' | 'consumption' | 'adjustment' | 'return',
    quantity: '', notes: '',
  })

  const handleAdjust = async () => {
    if (!adjustForm.component_id || !adjustForm.quantity) return
    const qty = parseFloat(adjustForm.quantity)
    const signedQty = adjustForm.movement_type === 'consumption' ? -Math.abs(qty) : Math.abs(qty)
    await createMovement.mutateAsync({
      component_type: adjustForm.component_type,
      raw_material_id: adjustForm.component_type === 'raw_material' ? adjustForm.component_id : null,
      supply_id: adjustForm.component_type === 'supply' ? adjustForm.component_id : null,
      movement_type: adjustForm.movement_type,
      quantity: signedQty,
      reference_type: 'manual',
      reference_id: null,
      notes: adjustForm.notes || null,
      created_by: user?.id || null,
    })
    setAdjustModalOpen(false)
    setAdjustForm({ component_type: 'raw_material', component_id: '', movement_type: 'adjustment', quantity: '', notes: '' })
  }

  if (rmsLoading || ssLoading) return <PageSpinner />

  const items = activeTab === 'raw_material' ? (rms || []) : (ss || [])

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-2">
        {(['raw_material', 'supply'] as const).map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === tab ? 'bg-blue-600 text-white' : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-800 hover:border-blue-500'}`}>
            {tab === 'raw_material' ? t('inventory.rawMaterials') : t('inventory.supplies')}
          </button>
        ))}
        <div className="ml-auto">
          <Button variant="primary" size="sm" onClick={() => setAdjustModalOpen(true)}>{t('inventory.adjust')}</Button>
        </div>
      </div>

      {/* Stock Table */}
      <Card>
        <CardHeader title={activeTab === 'raw_material' ? t('inventory.rawMaterials') : t('inventory.supplies')} subtitle={`${items.length} components`} />
        <Table>
          <Thead>
            <tr>
              <Th>Name</Th>
              <Th>SKU</Th>
              <Th>Stock</Th>
              <Th>Reorder Point</Th>
              <Th>Status</Th>
              <Th>Lead Time</Th>
              <Th>Supplier</Th>
              <Th>Unit Cost</Th>
            </tr>
          </Thead>
          <Tbody>
            {!items.length ? <EmptyRow colSpan={8} /> : items.map((item) => {
              const belowReorder = item.reorder_point && item.current_stock < item.reorder_point
              const stockStatus = item.current_stock <= 0 ? 'red' : belowReorder ? 'yellow' : 'green'
              return (
                <Tr key={item.id}>
                  <Td className="font-medium text-gray-900 dark:text-gray-100">{item.name}</Td>
                  <Td className="font-mono text-xs">{item.sku}</Td>
                  <Td>
                    <div className="flex items-center gap-1.5">
                      {belowReorder && <AlertTriangle size={12} className="text-red-500" />}
                      <span className={item.current_stock <= 0 ? 'text-red-500 font-bold' : belowReorder ? 'text-yellow-600 dark:text-yellow-400 font-semibold' : ''}>
                        {Number(item.current_stock).toLocaleString()} {item.unit}
                      </span>
                    </div>
                  </Td>
                  <Td className="text-gray-500">{item.reorder_point ? `${Number(item.reorder_point).toLocaleString()} ${item.unit}` : '—'}</Td>
                  <Td><Badge variant={stockStatus}>{stockStatus === 'red' ? 'Out of Stock' : stockStatus === 'yellow' ? 'Low' : 'OK'}</Badge></Td>
                  <Td>{item.lead_time_days}d</Td>
                  <Td>{(item as any).suppliers?.name || '—'}</Td>
                  <Td className="font-mono text-xs">{item.unit_cost ? `$${Number(item.unit_cost).toFixed(4)}` : '—'}</Td>
                </Tr>
              )
            })}
          </Tbody>
        </Table>
      </Card>

      {/* Movement History */}
      <Card>
        <CardHeader title={t('inventory.movements')} subtitle="Last 200 movements" />
        <Table>
          <Thead>
            <tr>
              <Th>Date</Th>
              <Th>Type</Th>
              <Th>Component</Th>
              <Th>Cat.</Th>
              <Th>Quantity</Th>
              <Th>Reference</Th>
              <Th>Notes</Th>
            </tr>
          </Thead>
          <Tbody>
            {!movements?.length ? <EmptyRow colSpan={7} /> : movements.map((m) => (
              <Tr key={m.id}>
                <Td className="text-xs text-gray-500">{format(new Date(m.created_at), 'MMM d, HH:mm')}</Td>
                <Td>
                  <div className="flex items-center gap-1.5">
                    {movementIcons[m.movement_type]}
                    <span className="capitalize">{m.movement_type}</span>
                  </div>
                </Td>
                <Td className="text-xs font-mono">{m.raw_material_id || m.supply_id || '—'}</Td>
                <Td><Badge variant={m.component_type === 'raw_material' ? 'green' : 'blue'}>{m.component_type === 'raw_material' ? 'MP' : 'Ins'}</Badge></Td>
                <Td>
                  <span className={Number(m.quantity) > 0 ? 'text-emerald-600 dark:text-emerald-400 font-mono font-semibold' : 'text-red-500 font-mono font-semibold'}>
                    {Number(m.quantity) > 0 ? '+' : ''}{Number(m.quantity).toLocaleString()}
                  </span>
                </Td>
                <Td className="text-xs text-gray-400">{m.reference_type || '—'}</Td>
                <Td className="text-xs text-gray-500 max-w-[200px] truncate">{m.notes || '—'}</Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </Card>

      {/* Adjust Modal */}
      <Modal open={adjustModalOpen} onClose={() => setAdjustModalOpen(false)} title={t('inventory.adjust')} size="md"
        footer={<><Button variant="secondary" onClick={() => setAdjustModalOpen(false)}>{t('common.cancel')}</Button><Button variant="primary" loading={createMovement.isPending} onClick={handleAdjust}>{t('common.save')}</Button></>}>
        <div className="space-y-3">
          <Select label="Component Type" value={adjustForm.component_type} onChange={(e) => setAdjustForm({ ...adjustForm, component_type: e.target.value as any, component_id: '' })}>
            <option value="raw_material">Raw Material</option>
            <option value="supply">Supply</option>
          </Select>
          <Select label="Component" value={adjustForm.component_id} onChange={(e) => setAdjustForm({ ...adjustForm, component_id: e.target.value })} required>
            <option value="">Select...</option>
            {(adjustForm.component_type === 'raw_material' ? (rms || []) : (ss || [])).map((item) => (
              <option key={item.id} value={item.id}>{item.name} — Stock: {Number(item.current_stock).toLocaleString()} {item.unit}</option>
            ))}
          </Select>
          <Select label={t('inventory.adjustType')} value={adjustForm.movement_type} onChange={(e) => setAdjustForm({ ...adjustForm, movement_type: e.target.value as any })}>
            <option value="receipt">{t('inventory.receipt')}</option>
            <option value="consumption">{t('inventory.consumption')}</option>
            <option value="adjustment">{t('inventory.adjustment')}</option>
            <option value="return">{t('inventory.return')}</option>
          </Select>
          <Input label="Quantity (absolute value)" type="number" step="0.01" value={adjustForm.quantity} onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })} hint="Consumption will be negative automatically" />
          <Textarea label={t('inventory.reason')} value={adjustForm.notes} onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })} />
        </div>
      </Modal>
    </div>
  )
}
