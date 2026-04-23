import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, ChevronRight } from 'lucide-react'
import { format } from 'date-fns'
import { usePurchaseOrders, useUpsertPurchaseOrder, useSuppliers, useRawMaterials, useSupplies, useCreateStockMovement } from '../hooks/useSupabaseQuery'
import { Card, CardHeader } from '../components/ui/Card'
import { Table, Thead, Tbody, Th, Td, Tr, EmptyRow } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Select, Textarea } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'
import { PageSpinner } from '../components/ui/Spinner'
import { toast } from '../components/ui/Toast'
import { useAuthStore } from '../stores/authStore'
import type { PurchaseOrder } from '../types/database'

const statusSteps: PurchaseOrder['status'][] = ['suggested', 'draft', 'sent', 'confirmed', 'received', 'cancelled']
const STATUS_COLORS: Record<string, 'gray' | 'blue' | 'purple' | 'green' | 'red' | 'orange'> = {
  suggested: 'orange', draft: 'gray', sent: 'blue', confirmed: 'purple', received: 'green', cancelled: 'red',
}

interface FormData {
  component_type: 'raw_material' | 'supply'
  raw_material_id: string; supply_id: string; supplier_id: string
  quantity_ordered: string; unit_cost: string; order_date: string
  expected_arrival: string; notes: string
}
const emptyForm: FormData = {
  component_type: 'raw_material', raw_material_id: '', supply_id: '', supplier_id: '',
  quantity_ordered: '', unit_cost: '', order_date: format(new Date(), 'yyyy-MM-dd'),
  expected_arrival: '', notes: '',
}

export function PurchaseOrdersPage() {
  const { t } = useTranslation()
  const { data: pos, isLoading } = usePurchaseOrders()
  const { data: suppliers } = useSuppliers()
  const { data: rms } = useRawMaterials()
  const { data: ss } = useSupplies()
  const upsert = useUpsertPurchaseOrder()
  const createMovement = useCreateStockMovement()
  const { user } = useAuthStore()

  const [view, setView] = useState<'kanban' | 'table'>('table')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)

  const openCreate = () => { setEditing(null); setForm(emptyForm); setModalOpen(true) }
  const openEdit = (po: any) => {
    setEditing(po)
    setForm({
      component_type: po.component_type, raw_material_id: po.raw_material_id || '', supply_id: po.supply_id || '',
      supplier_id: po.supplier_id || '', quantity_ordered: String(po.quantity_ordered), unit_cost: String(po.unit_cost || ''),
      order_date: po.order_date || format(new Date(), 'yyyy-MM-dd'), expected_arrival: po.expected_arrival || '', notes: po.notes || '',
    })
    setModalOpen(true)
  }

  const handleSave = async () => {
    const qty = parseFloat(form.quantity_ordered)
    const cost = form.unit_cost ? parseFloat(form.unit_cost) : null
    const poNumber = editing?.po_number || `PO-${format(new Date(), 'yyyy')}-${Math.floor(Math.random() * 9000 + 1000)}`

    await upsert.mutateAsync({
      ...(editing?.id ? { id: editing.id } : {}),
      po_number: poNumber, component_type: form.component_type,
      raw_material_id: form.component_type === 'raw_material' ? form.raw_material_id || null : null,
      supply_id: form.component_type === 'supply' ? form.supply_id || null : null,
      supplier_id: form.supplier_id || null, quantity_ordered: qty,
      unit_cost: cost, total_cost: cost ? qty * cost : null,
      order_date: form.order_date || null, expected_arrival: form.expected_arrival || null, notes: form.notes || null,
    })
    setModalOpen(false)
  }

  const handleReceive = async (po: any) => {
    if (po.status === 'received') return
    await upsert.mutateAsync({ id: po.id, status: 'received' })
    await createMovement.mutateAsync({
      component_type: po.component_type,
      raw_material_id: po.raw_material_id,
      supply_id: po.supply_id,
      movement_type: 'receipt',
      quantity: Number(po.quantity_ordered),
      reference_type: 'purchase_order',
      reference_id: po.id,
      notes: `Received from PO ${po.po_number}`,
      created_by: user?.id || null,
    })
    toast.success(`PO ${po.po_number} received — stock updated`)
  }

  const advanceStatus = async (po: any) => {
    const idx = statusSteps.indexOf(po.status)
    if (idx < statusSteps.length - 2) {
      const next = statusSteps[idx + 1]
      if (next === 'received') { handleReceive(po); return }
      await upsert.mutateAsync({ id: po.id, status: next })
    }
  }

  if (isLoading) return <PageSpinner />

  const byStatus: Record<string, any[]> = {}
  for (const step of statusSteps.filter((s) => s !== 'cancelled')) byStatus[step] = []
  for (const po of pos || []) if (po.status !== 'cancelled') byStatus[po.status]?.push(po)

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(['table', 'kanban'] as const).map((v) => (
          <button key={v} onClick={() => setView(v)} className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${view === v ? 'bg-blue-600 text-white' : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-800'}`}>{v}</button>
        ))}
        <div className="ml-auto">
          <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={openCreate}>{t('purchaseOrders.add')}</Button>
        </div>
      </div>

      {view === 'table' ? (
        <Card>
          <CardHeader title={t('purchaseOrders.title')} subtitle={`${pos?.length || 0} purchase orders`} />
          <Table>
            <Thead>
              <tr>
                <Th>PO #</Th>
                <Th>Type</Th>
                <Th>Component</Th>
                <Th>Qty</Th>
                <Th>Unit Cost</Th>
                <Th>Total</Th>
                <Th>Supplier</Th>
                <Th>Expected</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </tr>
            </Thead>
            <Tbody>
              {!pos?.length ? <EmptyRow colSpan={10} /> : pos.map((po) => (
                <Tr key={po.id}>
                  <Td className="font-mono text-xs font-medium">{po.po_number}</Td>
                  <Td><Badge variant={po.component_type === 'raw_material' ? 'green' : 'blue'}>{po.component_type === 'raw_material' ? 'MP' : 'Ins'}</Badge></Td>
                  <Td className="max-w-[150px] truncate">{po.raw_materials?.name || po.supplies?.name || '—'}</Td>
                  <Td className="font-mono">{Number(po.quantity_ordered).toLocaleString()}</Td>
                  <Td className="font-mono">{po.unit_cost ? `$${Number(po.unit_cost).toFixed(4)}` : '—'}</Td>
                  <Td className="font-mono">{po.total_cost ? `$${Number(po.total_cost).toLocaleString()}` : '—'}</Td>
                  <Td>{po.suppliers?.name || <span className="text-red-400 text-xs">Unassigned</span>}</Td>
                  <Td>{po.expected_arrival ? format(new Date(po.expected_arrival), 'MMM d') : '—'}</Td>
                  <Td><Badge variant={STATUS_COLORS[po.status] || 'gray'}>{po.status}</Badge></Td>
                  <Td>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="xs" onClick={() => openEdit(po)}>Edit</Button>
                      {po.status !== 'received' && po.status !== 'cancelled' && (
                        <Button variant="secondary" size="xs" icon={<ChevronRight size={11} />} onClick={() => advanceStatus(po)}>
                          {po.status === 'confirmed' ? 'Receive' : 'Advance'}
                        </Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      ) : (
        /* Kanban view */
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries(byStatus).map(([status, items]) => (
            <div key={status} className="bg-gray-100 dark:bg-gray-900/50 rounded-xl p-2">
              <div className="flex items-center justify-between mb-2 px-1">
                <span className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase">{status}</span>
                <span className="text-xs bg-gray-200 dark:bg-gray-800 rounded-full px-1.5 py-0.5 text-gray-600 dark:text-gray-400">{items.length}</span>
              </div>
              <div className="space-y-2">
                {items.map((po) => (
                  <div key={po.id} onClick={() => openEdit(po)} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-2.5 cursor-pointer hover:border-blue-400 transition-colors">
                    <p className="text-xs font-mono font-medium text-gray-500 dark:text-gray-400">{po.po_number}</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100 mt-0.5 line-clamp-2">{po.raw_materials?.name || po.supplies?.name}</p>
                    <p className="text-xs text-gray-500 mt-1">{Number(po.quantity_ordered).toLocaleString()} units</p>
                    {po.expected_arrival && <p className="text-xs text-gray-400">Exp: {format(new Date(po.expected_arrival), 'MMM d')}</p>}
                  </div>
                ))}
                {!items.length && <p className="text-xs text-gray-400 text-center py-4">Empty</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Purchase Order' : t('purchaseOrders.add')} size="lg"
        footer={<><Button variant="secondary" onClick={() => setModalOpen(false)}>{t('common.cancel')}</Button><Button variant="primary" loading={upsert.isPending} onClick={handleSave}>{t('common.save')}</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Select label="Component Type" value={form.component_type} onChange={(e) => setForm({ ...form, component_type: e.target.value as any, raw_material_id: '', supply_id: '' })}>
              <option value="raw_material">Raw Material (MP)</option>
              <option value="supply">Supply (Insumo)</option>
            </Select>
          </div>
          {form.component_type === 'raw_material' ? (
            <div className="col-span-2">
              <Select label="Raw Material" value={form.raw_material_id} onChange={(e) => setForm({ ...form, raw_material_id: e.target.value })} required>
                <option value="">Select...</option>
                {(rms || []).map((rm) => <option key={rm.id} value={rm.id}>{rm.name} ({rm.sku})</option>)}
              </Select>
            </div>
          ) : (
            <div className="col-span-2">
              <Select label="Supply" value={form.supply_id} onChange={(e) => setForm({ ...form, supply_id: e.target.value })} required>
                <option value="">Select...</option>
                {(ss || []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.sku})</option>)}
              </Select>
            </div>
          )}
          <div className="col-span-2">
            <Select label="Supplier" value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}>
              <option value="">— Select supplier —</option>
              {(suppliers || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </div>
          <Input label="Quantity" type="number" value={form.quantity_ordered} onChange={(e) => setForm({ ...form, quantity_ordered: e.target.value })} required />
          <Input label="Unit Cost ($)" type="number" step="0.000001" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} />
          <Input label="Order Date" type="date" value={form.order_date} onChange={(e) => setForm({ ...form, order_date: e.target.value })} />
          <Input label="Expected Arrival" type="date" value={form.expected_arrival} onChange={(e) => setForm({ ...form, expected_arrival: e.target.value })} />
          <div className="col-span-2"><Textarea label={t('common.notes')} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
      </Modal>
    </div>
  )
}
