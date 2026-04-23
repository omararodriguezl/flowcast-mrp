import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Lightbulb } from 'lucide-react'
import { format, addDays } from 'date-fns'
import {
  usePurchaseOrders, useUpsertPurchaseOrder, useSuppliers,
  useRawMaterials, useSupplies, useCreateStockMovement, useSuggestedPOs,
} from '../hooks/useSupabaseQuery'
import { Card, CardHeader } from '../components/ui/Card'
import { Table, Thead, Tbody, Th, Td, Tr, EmptyRow } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Select, Textarea } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'
import { PageSpinner } from '../components/ui/Spinner'
import { toast } from '../components/ui/Toast'
import { useAuthStore } from '../stores/authStore'

type POStatus = 'pending_for_approval' | 'approved' | 'confirmed' | 'cancelled'

const STATUS_COLORS: Record<POStatus, 'gray' | 'blue' | 'purple' | 'green' | 'red' | 'orange'> = {
  pending_for_approval: 'orange', approved: 'blue', confirmed: 'green', cancelled: 'red',
}

const STATUS_LABELS: Record<POStatus, string> = {
  pending_for_approval: 'Pending Approval', approved: 'Approved', confirmed: 'Confirmed', cancelled: 'Cancelled',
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
  const { data: suggestions } = useSuggestedPOs()
  const upsert = useUpsertPurchaseOrder()
  const createMovement = useCreateStockMovement()
  const { user } = useAuthStore()

  const [view, setView] = useState<'table' | 'kanban'>('table')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)
  const [suggestedQty, setSuggestedQty] = useState<number | null>(null)

  const getLeadDays = (type: 'raw_material' | 'supply', id: string) => {
    if (type === 'raw_material') return rms?.find((r) => r.id === id)?.lead_time_days || 0
    return ss?.find((s) => s.id === id)?.lead_time_days || 0
  }

  const minArrival = (() => {
    const compId = form.component_type === 'raw_material' ? form.raw_material_id : form.supply_id
    const days = compId ? getLeadDays(form.component_type, compId) : 1
    return format(addDays(new Date(), days || 1), 'yyyy-MM-dd')
  })()

  const handleComponentChange = (type: 'raw_material' | 'supply', id: string) => {
    const leadDays = getLeadDays(type, id)
    const arrival = id && leadDays > 0 ? format(addDays(new Date(), leadDays), 'yyyy-MM-dd') : ''
    const sugMatch = suggestions?.find((s) => s.id === id && s.component_type === type)
    setSuggestedQty(sugMatch?.net_to_buy || null)
    if (type === 'raw_material') {
      setForm((f) => ({ ...f, raw_material_id: id, expected_arrival: arrival }))
    } else {
      setForm((f) => ({ ...f, supply_id: id, expected_arrival: arrival }))
    }
  }

  const openCreate = (prefill?: Partial<FormData> & { suggested_qty?: number }) => {
    setEditing(null)
    setForm({ ...emptyForm, ...(prefill || {}) })
    setSuggestedQty(prefill?.suggested_qty ?? null)
    setModalOpen(true)
  }

  const openEdit = (po: any) => {
    setEditing(po)
    setForm({
      component_type: po.component_type, raw_material_id: po.raw_material_id || '',
      supply_id: po.supply_id || '', supplier_id: po.supplier_id || '',
      quantity_ordered: String(po.quantity_ordered), unit_cost: String(po.unit_cost || ''),
      order_date: po.order_date || format(new Date(), 'yyyy-MM-dd'),
      expected_arrival: po.expected_arrival || '', notes: po.notes || '',
    })
    setSuggestedQty(null)
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!form.quantity_ordered) { toast.error('Quantity is required'); return }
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
      order_date: form.order_date || null, expected_arrival: form.expected_arrival || null,
      notes: form.notes || null,
      ...(editing ? {} : { status: 'pending_for_approval' }),
    })
    setModalOpen(false)
  }

  const handleApprove = async (po: any) => {
    await upsert.mutateAsync({ id: po.id, status: 'approved' })
  }

  const handleConfirmReceipt = async (po: any) => {
    await upsert.mutateAsync({ id: po.id, status: 'confirmed' })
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

  if (isLoading) return <PageSpinner />

  const kanbanStatuses: POStatus[] = ['pending_for_approval', 'approved', 'confirmed']
  const byStatus: Record<string, any[]> = {}
  for (const s of kanbanStatuses) byStatus[s] = []
  for (const po of pos || []) if (po.status !== 'cancelled') byStatus[po.status]?.push(po)

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(['table', 'kanban'] as const).map((v) => (
          <button key={v} onClick={() => setView(v)} className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${view === v ? 'bg-blue-600 text-white' : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-800'}`}>{v}</button>
        ))}
        <div className="ml-auto">
          <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => openCreate()}>{t('purchaseOrders.add')}</Button>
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
                <Th>Supplier</Th>
                <Th>Expected Arrival</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </tr>
            </Thead>
            <Tbody>
              {!pos?.length ? <EmptyRow colSpan={9} /> : pos.map((po) => (
                <Tr key={po.id}>
                  <Td className="font-mono text-xs font-medium">{po.po_number}</Td>
                  <Td><Badge variant={po.component_type === 'raw_material' ? 'green' : 'blue'}>{po.component_type === 'raw_material' ? 'MP' : 'Ins'}</Badge></Td>
                  <Td className="max-w-[150px] truncate">{po.raw_materials?.name || po.supplies?.name || '—'}</Td>
                  <Td className="font-mono">{Number(po.quantity_ordered).toLocaleString()}</Td>
                  <Td className="font-mono">{po.unit_cost ? `$${Number(po.unit_cost).toFixed(4)}` : '—'}</Td>
                  <Td>{po.suppliers?.name || <span className="text-red-400 text-xs">Unassigned</span>}</Td>
                  <Td>{po.expected_arrival ? format(new Date(po.expected_arrival), 'MMM d, yyyy') : '—'}</Td>
                  <Td><Badge variant={STATUS_COLORS[po.status as POStatus] || 'gray'}>{STATUS_LABELS[po.status as POStatus] || po.status}</Badge></Td>
                  <Td>
                    <div className="flex gap-1 flex-wrap">
                      <Button variant="ghost" size="xs" onClick={() => openEdit(po)}>Edit</Button>
                      {po.status === 'pending_for_approval' && (
                        <Button variant="secondary" size="xs" loading={upsert.isPending} onClick={() => handleApprove(po)}>Approve</Button>
                      )}
                      {po.status === 'approved' && (
                        <Button variant="primary" size="xs" loading={upsert.isPending} onClick={() => handleConfirmReceipt(po)}>Confirm Receipt</Button>
                      )}
                      {po.status !== 'cancelled' && po.status !== 'confirmed' && (
                        <Button variant="danger" size="xs" onClick={() => upsert.mutate({ id: po.id, status: 'cancelled' })}>Cancel</Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {kanbanStatuses.map((status) => (
            <div key={status} className="bg-gray-100 dark:bg-gray-900/50 rounded-xl p-2">
              <div className="flex items-center justify-between mb-2 px-1">
                <Badge variant={STATUS_COLORS[status]}>{STATUS_LABELS[status]}</Badge>
                <span className="text-xs bg-gray-200 dark:bg-gray-800 rounded-full px-1.5 py-0.5 text-gray-600 dark:text-gray-400">{byStatus[status]?.length || 0}</span>
              </div>
              <div className="space-y-2">
                {(byStatus[status] || []).map((po) => (
                  <div key={po.id} onClick={() => openEdit(po)} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-2.5 cursor-pointer hover:border-blue-400 transition-colors">
                    <p className="text-xs font-mono font-medium text-gray-500 dark:text-gray-400">{po.po_number}</p>
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100 mt-0.5 line-clamp-2">{po.raw_materials?.name || po.supplies?.name}</p>
                    <p className="text-xs text-gray-500 mt-1">{Number(po.quantity_ordered).toLocaleString()} units</p>
                    {po.expected_arrival && <p className="text-xs text-gray-400">Exp: {format(new Date(po.expected_arrival), 'MMM d')}</p>}
                  </div>
                ))}
                {!byStatus[status]?.length && <p className="text-xs text-gray-400 text-center py-4">Empty</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Suggested Purchase Orders */}
      {suggestions && suggestions.length > 0 && (
        <Card>
          <CardHeader
            title="Suggested Purchase Orders"
            subtitle={`${suggestions.length} components below reorder point — based on 3-month forecast`}
            action={<Lightbulb size={16} className="text-yellow-500" />}
          />
          <Table>
            <Thead>
              <tr>
                <Th>Component</Th>
                <Th>Type</Th>
                <Th>Suggested Qty*</Th>
                <Th>Current Stock</Th>
                <Th>Reorder Point</Th>
                <Th>Stock Out</Th>
                <Th>Expected Arrival</Th>
                <Th>Urgency</Th>
                <Th>Supplier</Th>
                <Th></Th>
              </tr>
            </Thead>
            <Tbody>
              {suggestions.map((s) => (
                <Tr key={s.id}>
                  <Td className="font-medium text-gray-900 dark:text-gray-100">
                    {s.name}
                    <div className="text-xs text-gray-400 font-mono">{s.sku}</div>
                  </Td>
                  <Td><Badge variant={s.component_type === 'raw_material' ? 'green' : 'blue'}>{s.component_type === 'raw_material' ? 'MP' : 'Ins'}</Badge></Td>
                  <Td className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                    {Math.ceil(s.net_to_buy).toLocaleString()} {s.unit}
                  </Td>
                  <Td className="font-mono text-gray-600 dark:text-gray-400">{s.current_stock.toLocaleString()}</Td>
                  <Td className="font-mono text-gray-500">{s.reorder_point > 0 ? s.reorder_point.toLocaleString() : '—'}</Td>
                  <Td className="font-mono text-red-500 text-xs">{s.deficit_date ? format(new Date(s.deficit_date), 'MMM d, yyyy') : '—'}</Td>
                  <Td className="font-mono text-xs">{format(new Date(s.expected_arrival), 'MMM d, yyyy')}</Td>
                  <Td>
                    <Badge variant={s.alert_status === 'overdue' || s.alert_status === 'urgent' ? 'red' : s.alert_status === 'warning' ? 'orange' : 'gray'}>
                      {s.alert_status}
                    </Badge>
                  </Td>
                  <Td>{s.supplier_name || '—'}</Td>
                  <Td>
                    <Button
                      variant="primary" size="xs" icon={<Plus size={11} />}
                      onClick={() => openCreate({
                        component_type: s.component_type,
                        raw_material_id: s.component_type === 'raw_material' ? s.id : '',
                        supply_id: s.component_type === 'supply' ? s.id : '',
                        supplier_id: s.supplier_id || '',
                        quantity_ordered: String(Math.ceil(s.net_to_buy)),
                        expected_arrival: s.expected_arrival,
                        suggested_qty: s.net_to_buy,
                      })}
                    >
                      Create PO
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Purchase Order' : t('purchaseOrders.add')} size="lg"
        footer={<><Button variant="secondary" onClick={() => setModalOpen(false)}>{t('common.cancel')}</Button><Button variant="primary" loading={upsert.isPending} onClick={handleSave}>{t('common.save')}</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Select label="Component Type" value={form.component_type}
              onChange={(e) => setForm({ ...form, component_type: e.target.value as any, raw_material_id: '', supply_id: '', expected_arrival: '' })}>
              <option value="raw_material">Raw Material (MP)</option>
              <option value="supply">Supply (Insumo)</option>
            </Select>
          </div>
          {form.component_type === 'raw_material' ? (
            <div className="col-span-2">
              <Select label="Raw Material" value={form.raw_material_id} onChange={(e) => handleComponentChange('raw_material', e.target.value)} required>
                <option value="">Select...</option>
                {(rms || []).map((rm) => <option key={rm.id} value={rm.id}>{rm.name} ({rm.sku}) — {rm.lead_time_days}d lead</option>)}
              </Select>
            </div>
          ) : (
            <div className="col-span-2">
              <Select label="Supply" value={form.supply_id} onChange={(e) => handleComponentChange('supply', e.target.value)} required>
                <option value="">Select...</option>
                {(ss || []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.sku}) — {s.lead_time_days}d lead</option>)}
              </Select>
            </div>
          )}
          <div className="col-span-2">
            <Select label="Supplier" value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}>
              <option value="">— Select supplier —</option>
              {(suppliers || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </div>
          <Input
            label={suggestedQty ? `Quantity (Suggested: ${Math.ceil(suggestedQty).toLocaleString()})` : 'Quantity'}
            type="number"
            value={form.quantity_ordered}
            onChange={(e) => setForm({ ...form, quantity_ordered: e.target.value })}
            hint={suggestedQty ? `Suggested qty* to reach reorder point: ${Math.ceil(suggestedQty).toLocaleString()}` : undefined}
            required
          />
          <Input label="Unit Cost ($)" type="number" step="0.000001" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} />
          <Input label="Order Date" type="date" value={form.order_date} onChange={(e) => setForm({ ...form, order_date: e.target.value })} />
          <Input
            label="Expected Arrival"
            type="date"
            value={form.expected_arrival}
            min={minArrival}
            hint={(form.raw_material_id || form.supply_id) ? `Min: ${minArrival} (lead time enforced)` : undefined}
            onChange={(e) => setForm({ ...form, expected_arrival: e.target.value })}
          />
          <div className="col-span-2"><Textarea label={t('common.notes')} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
      </Modal>
    </div>
  )
}
