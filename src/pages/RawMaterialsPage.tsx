import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Pencil, Search, AlertTriangle } from 'lucide-react'
import { useRawMaterials, useSuppliers, useUpsertRawMaterial } from '../hooks/useSupabaseQuery'
import { Card, CardHeader } from '../components/ui/Card'
import { Table, Thead, Tbody, Th, Td, Tr, EmptyRow } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Select, Textarea } from '../components/ui/Input'
import { PageSpinner } from '../components/ui/Spinner'
import type { RawMaterial } from '../types/database'

interface FormData {
  name: string
  sku: string
  unit: string
  unit_cost: string
  current_stock: string
  reorder_point: string
  lead_time_days: string
  supplier_id: string
  description: string
  notes: string
}

const emptyForm: FormData = {
  name: '', sku: '', unit: 'g', unit_cost: '', current_stock: '0',
  reorder_point: '', lead_time_days: '30', supplier_id: '', description: '', notes: '',
}

export function RawMaterialsPage() {
  const { t } = useTranslation()
  const { data: materials, isLoading } = useRawMaterials()
  const { data: suppliers } = useSuppliers()
  const upsert = useUpsertRawMaterial()

  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Partial<RawMaterial> | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)
  const [modalOpen, setModalOpen] = useState(false)

  const filtered = (materials || []).filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.sku.toLowerCase().includes(search.toLowerCase())
  )

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setModalOpen(true)
  }

  const openEdit = (rm: RawMaterial) => {
    setEditing(rm)
    setForm({
      name: rm.name, sku: rm.sku, unit: rm.unit,
      unit_cost: String(rm.unit_cost || ''), current_stock: String(rm.current_stock),
      reorder_point: String(rm.reorder_point || ''), lead_time_days: String(rm.lead_time_days),
      supplier_id: rm.supplier_id || '', description: rm.description || '', notes: rm.notes || '',
    })
    setModalOpen(true)
  }

  const handleSave = async () => {
    await upsert.mutateAsync({
      ...(editing?.id ? { id: editing.id } : {}),
      name: form.name,
      sku: form.sku,
      unit: form.unit,
      unit_cost: form.unit_cost ? parseFloat(form.unit_cost) : null,
      current_stock: parseFloat(form.current_stock) || 0,
      reorder_point: form.reorder_point ? parseFloat(form.reorder_point) : null,
      lead_time_days: parseInt(form.lead_time_days) || 30,
      supplier_id: form.supplier_id || null,
      description: form.description || null,
      notes: form.notes || null,
    })
    setModalOpen(false)
  }

  if (isLoading) return <PageSpinner />

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title={t('rawMaterials.title')}
          subtitle={`${filtered.length} active materials`}
          action={
            <div className="flex gap-2">
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('common.search')}
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 w-40 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={openCreate}>
                {t('rawMaterials.add')}
              </Button>
            </div>
          }
        />
        <Table>
          <Thead>
            <tr>
              <Th>{t('common.name')}</Th>
              <Th>{t('common.sku')}</Th>
              <Th>{t('common.unit')}</Th>
              <Th>{t('common.stock')}</Th>
              <Th>Reorder Point</Th>
              <Th>Lead Time</Th>
              <Th>{t('common.supplier')}</Th>
              <Th>{t('common.cost')}</Th>
              <Th></Th>
            </tr>
          </Thead>
          <Tbody>
            {filtered.length === 0 ? (
              <EmptyRow colSpan={9} />
            ) : (
              filtered.map((rm) => {
                const belowReorder = rm.reorder_point && rm.current_stock < rm.reorder_point
                return (
                  <Tr key={rm.id}>
                    <Td className="font-medium text-gray-900 dark:text-gray-100">{rm.name}</Td>
                    <Td className="font-mono text-xs">{rm.sku}</Td>
                    <Td>{rm.unit}</Td>
                    <Td>
                      <div className="flex items-center gap-1.5">
                        {belowReorder && <AlertTriangle size={13} className="text-red-500" />}
                        <span className={belowReorder ? 'text-red-500 font-semibold' : ''}>
                          {Number(rm.current_stock).toLocaleString()}
                        </span>
                      </div>
                    </Td>
                    <Td className="text-gray-500 dark:text-gray-400">
                      {rm.reorder_point ? Number(rm.reorder_point).toLocaleString() : '—'}
                    </Td>
                    <Td>{rm.lead_time_days}d</Td>
                    <Td>{(rm as any).suppliers?.name || <span className="text-gray-400">—</span>}</Td>
                    <Td>
                      {rm.unit_cost
                        ? <span className="font-mono">${Number(rm.unit_cost).toFixed(4)}/{rm.unit}</span>
                        : '—'}
                    </Td>
                    <Td>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="xs" icon={<Pencil size={12} />} onClick={() => openEdit(rm)} />
                      </div>
                    </Td>
                  </Tr>
                )
              })
            )}
          </Tbody>
        </Table>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Raw Material' : t('rawMaterials.add')}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" loading={upsert.isPending} onClick={handleSave}>{t('common.save')}</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Input label={t('common.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <Input label={t('common.sku')} value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required />
          <Select label={t('common.unit')} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
            {['g', 'kg', 'mg', 'mL', 'L', 'oz', 'lb', 'units'].map((u) => <option key={u} value={u}>{u}</option>)}
          </Select>
          <Input label="Unit Cost ($)" type="number" step="0.000001" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} />
          <Input label="Current Stock" type="number" value={form.current_stock} onChange={(e) => setForm({ ...form, current_stock: e.target.value })} />
          <Input label="Reorder Point" type="number" value={form.reorder_point} onChange={(e) => setForm({ ...form, reorder_point: e.target.value })} />
          <Input label={t('rawMaterials.leadTime')} type="number" value={form.lead_time_days} onChange={(e) => setForm({ ...form, lead_time_days: e.target.value })} />
          <div className="col-span-2">
            <Select label={t('common.supplier')} value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}>
              <option value="">— No supplier —</option>
              {(suppliers || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </div>
          <div className="col-span-2">
            <Textarea label={t('common.notes')} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
      </Modal>
    </div>
  )
}
