import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Pencil, ChevronDown, ChevronRight, Trash2 } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  useProducts, useUpsertProduct, useRawMaterials, useSupplies, useClients,
  useAllClientProductConfigs, useProductConfigs, useDeleteClientProductConfig,
  useUpsertClientProductConfig,
} from '../hooks/useSupabaseQuery'
import { SearchableSelect } from '../components/ui/SearchableSelect'
import { Card, CardHeader } from '../components/ui/Card'
import { Table, Thead, Tbody, Th, Td, Tr, EmptyRow } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Textarea } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'
import { PageSpinner } from '../components/ui/Spinner'
import { toast } from '../components/ui/Toast'
import { supabase } from '../lib/supabase'
import type { FinishedProduct } from '../types/database'

interface ProductFormData {
  name: string; sku: string; description: string; units_per_box: string;
  sale_price: string; unit_cost: string; use_manual_cost: boolean; notes: string;
}
const emptyPForm: ProductFormData = {
  name: '', sku: '', description: '', units_per_box: '1', sale_price: '', unit_cost: '', use_manual_cost: false, notes: '',
}

export function ProductsPage() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { data: products, isLoading } = useProducts()
  const { data: rms } = useRawMaterials()
  const { data: supplies } = useSupplies()
  const { data: clients } = useClients()
  const { data: allConfigs } = useAllClientProductConfigs()
  const upsert = useUpsertProduct()

  const [expanded, setExpanded] = useState<string | null>(null)
  const [editing, setEditing] = useState<Partial<FinishedProduct> | null>(null)
  const [form, setForm] = useState<ProductFormData>(emptyPForm)
  const [modalOpen, setModalOpen] = useState(false)
  const [filterClient, setFilterClient] = useState('all')

  const { data: formula } = useQuery({
    queryKey: ['product_formula', expanded],
    queryFn: async () => {
      if (!expanded) return null
      const [{ data: prm }, { data: ps }] = await Promise.all([
        supabase.from('product_raw_materials').select('*, raw_materials(name,sku,unit,unit_cost)').eq('product_id', expanded),
        supabase.from('product_supplies').select('*, supplies(name,sku,unit,unit_cost)').eq('product_id', expanded),
      ])
      return { rawMaterials: prm || [], supplies: ps || [] }
    },
    enabled: !!expanded,
  })

  const visibleProducts = filterClient === 'all'
    ? (products || [])
    : (products || []).filter((p) => allConfigs?.some((c) => c.product_id === p.id && c.client_id === filterClient))

  const openCreate = () => { setEditing(null); setForm(emptyPForm); setModalOpen(true) }
  const openEdit = (p: FinishedProduct) => {
    setEditing(p)
    setForm({ name: p.name, sku: p.sku, description: p.description || '', units_per_box: String(p.units_per_box), sale_price: String(p.sale_price || ''), unit_cost: String(p.unit_cost || ''), use_manual_cost: p.use_manual_cost, notes: p.notes || '' })
    setModalOpen(true)
  }

  const handleSave = async () => {
    await upsert.mutateAsync({
      ...(editing?.id ? { id: editing.id } : {}),
      name: form.name, sku: form.sku, description: form.description || null,
      units_per_box: parseInt(form.units_per_box) || 1,
      sale_price: form.sale_price ? parseFloat(form.sale_price) : null,
      unit_cost: form.use_manual_cost && form.unit_cost ? parseFloat(form.unit_cost) : null,
      use_manual_cost: form.use_manual_cost, notes: form.notes || null,
    })
    setModalOpen(false)
  }

  const addRMToFormula = useMutation({
    mutationFn: async ({ productId, rmId, qty }: { productId: string; rmId: string; qty: number }) => {
      const { error } = await supabase.from('product_raw_materials').upsert({ product_id: productId, raw_material_id: rmId, quantity_per_unit: qty }, { onConflict: 'product_id,raw_material_id' })
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['product_formula', expanded] }); toast.success('Formula updated') },
    onError: (e: Error) => toast.error(e.message),
  })

  const addSupplyToFormula = useMutation({
    mutationFn: async ({ productId, supplyId, qty }: { productId: string; supplyId: string; qty: number }) => {
      const { error } = await supabase.from('product_supplies').upsert({ product_id: productId, supply_id: supplyId, quantity_per_unit: qty }, { onConflict: 'product_id,supply_id' })
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['product_formula', expanded] }); toast.success('Formula updated') },
    onError: (e: Error) => toast.error(e.message),
  })

  const removeRM = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('product_raw_materials').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['product_formula', expanded] }),
  })

  const removeSupply = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('product_supplies').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['product_formula', expanded] }),
  })

  if (isLoading) return <PageSpinner />

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title={t('products.title')}
          subtitle={`${visibleProducts.length} products`}
          action={
            <div className="flex gap-2">
              <select value={filterClient} onChange={(e) => setFilterClient(e.target.value)} className="text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 px-2 py-1.5">
                <option value="all">All Clients</option>
                {(clients || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={openCreate}>
                {t('products.add')}
              </Button>
            </div>
          }
        />
        <Table>
          <Thead>
            <tr>
              <Th></Th>
              <Th>{t('common.name')}</Th>
              <Th>SKU</Th>
              <Th>Units/Box</Th>
              <Th>Sale Price</Th>
              <Th>Clients</Th>
              <Th></Th>
            </tr>
          </Thead>
          <Tbody>
            {!visibleProducts.length ? <EmptyRow colSpan={7} /> : visibleProducts.map((p) => {
              const boundClients = (allConfigs || []).filter((c) => c.product_id === p.id)
              return (
                <>
                  <Tr key={p.id} onClick={() => setExpanded(expanded === p.id ? null : p.id)}>
                    <Td className="w-8">
                      {expanded === p.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </Td>
                    <Td className="font-medium text-gray-900 dark:text-gray-100">{p.name}</Td>
                    <Td className="font-mono text-xs">{p.sku}</Td>
                    <Td>{p.units_per_box}</Td>
                    <Td>{p.sale_price ? `$${Number(p.sale_price).toFixed(2)}` : '—'}</Td>
                    <Td>
                      {boundClients.length > 0
                        ? <Badge variant="green">{boundClients.length} client{boundClients.length !== 1 ? 's' : ''}</Badge>
                        : <span className="text-xs text-gray-400">unbound</span>
                      }
                    </Td>
                    <Td>
                      <Button variant="ghost" size="xs" icon={<Pencil size={12} />} onClick={(e) => { e.stopPropagation(); openEdit(p) }} />
                    </Td>
                  </Tr>

                  {expanded === p.id && (
                    <tr key={`${p.id}-detail`} className="bg-gray-50/50 dark:bg-gray-800/20">
                      <td colSpan={7} className="px-4 py-4">
                        <div className="space-y-4">
                          {/* Formula */}
                          <div className="grid md:grid-cols-2 gap-4">
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <h4 className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">{t('products.rawMaterials')}</h4>
                                <AddFormulaLine
                                  label="Add MP"
                                  options={(rms || []).map((rm) => ({ id: rm.id, name: `${rm.name} (${rm.unit})` }))}
                                  onAdd={(rmId, qty) => addRMToFormula.mutate({ productId: p.id, rmId, qty })}
                                />
                              </div>
                              <div className="space-y-1">
                                {(formula?.rawMaterials || []).map((prm: any) => (
                                  <div key={prm.id} className="flex items-center justify-between text-xs bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-3 py-2">
                                    <span className="font-medium text-gray-800 dark:text-gray-200">{prm.raw_materials?.name}</span>
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-gray-500">{prm.quantity_per_unit} {prm.raw_materials?.unit}/unit</span>
                                      <button onClick={() => removeRM.mutate(prm.id)} className="text-gray-300 hover:text-red-500"><Trash2 size={11} /></button>
                                    </div>
                                  </div>
                                ))}
                                {!formula?.rawMaterials?.length && <p className="text-xs text-gray-400">No raw materials in formula</p>}
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <h4 className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">{t('products.supplies')}</h4>
                                <AddFormulaLine
                                  label="Add Insumo"
                                  options={(supplies || []).map((s) => ({ id: s.id, name: `${s.name} (${s.unit})` }))}
                                  onAdd={(supplyId, qty) => addSupplyToFormula.mutate({ productId: p.id, supplyId, qty })}
                                />
                              </div>
                              <div className="space-y-1">
                                {(formula?.supplies || []).map((ps: any) => (
                                  <div key={ps.id} className="flex items-center justify-between text-xs bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-3 py-2">
                                    <span className="font-medium text-gray-800 dark:text-gray-200">{ps.supplies?.name}</span>
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-gray-500">{ps.quantity_per_unit} {ps.supplies?.unit}/unit</span>
                                      <button onClick={() => removeSupply.mutate(ps.id)} className="text-gray-300 hover:text-red-500"><Trash2 size={11} /></button>
                                    </div>
                                  </div>
                                ))}
                                {!formula?.supplies?.length && <p className="text-xs text-gray-400">No supplies in formula</p>}
                              </div>
                            </div>
                          </div>

                          {/* Client Bindings */}
                          <ProductClientSection productId={p.id} clients={clients || []} />
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              )
            })}
          </Tbody>
        </Table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Product' : t('products.add')} size="lg"
        footer={<><Button variant="secondary" onClick={() => setModalOpen(false)}>{t('common.cancel')}</Button><Button variant="primary" loading={upsert.isPending} onClick={handleSave}>{t('common.save')}</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Input label={t('common.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <Input label="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required />
          <Input label="Units per Box" type="number" value={form.units_per_box} onChange={(e) => setForm({ ...form, units_per_box: e.target.value })} />
          <Input label="Sale Price ($)" type="number" step="0.01" value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: e.target.value })} />
          <div className="col-span-2">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="checkbox" checked={form.use_manual_cost} onChange={(e) => setForm({ ...form, use_manual_cost: e.target.checked })} className="rounded" />
              Use manual cost override
            </label>
          </div>
          {form.use_manual_cost && (
            <Input label="Manual Unit Cost ($)" type="number" step="0.0001" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} />
          )}
          <div className="col-span-2"><Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="col-span-2"><Textarea label={t('common.notes')} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
      </Modal>
    </div>
  )
}

function ProductClientSection({ productId, clients }: { productId: string; clients: any[] }) {
  const { data: configs } = useProductConfigs(productId)
  const upsert = useUpsertClientProductConfig()
  const remove = useDeleteClientProductConfig()

  const [formOpen, setFormOpen] = useState(false)
  const [clientId, setClientId] = useState('')
  const [moq, setMoq] = useState('1')
  const [dias, setDias] = useState('30')
  const [price, setPrice] = useState('')

  const assignedClientIds = new Set((configs || []).map((c: any) => c.client_id))
  const availableClients = clients.filter((c) => !assignedClientIds.has(c.id))

  const handleSave = async () => {
    if (!clientId) return
    await upsert.mutateAsync({ client_id: clientId, product_id: productId, moq: parseInt(moq) || 1, dias_cartera: parseInt(dias) || 30, sale_price_override: price ? parseFloat(price) : null })
    setFormOpen(false)
    setClientId(''); setMoq('1'); setDias('30'); setPrice('')
  }

  return (
    <div className="border-t border-gray-200 dark:border-gray-700 pt-3">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">Client Assignments</h4>
        {availableClients.length > 0 && (
          <button onClick={() => setFormOpen(!formOpen)} className="text-xs text-blue-500 hover:text-blue-700 flex items-center gap-1">
            <Plus size={11} />Assign client
          </button>
        )}
      </div>

      <div className="space-y-1">
        {(configs || []).map((cfg: any) => (
          <div key={cfg.client_id} className="flex items-center justify-between text-xs bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-3 py-2">
            <span className="font-medium text-gray-800 dark:text-gray-200">{cfg.clients?.name}</span>
            <div className="flex items-center gap-3 text-gray-500">
              <span>MOQ: <strong className="text-gray-700 dark:text-gray-300">{cfg.moq}</strong></span>
              <span>Cartera: <strong className="text-gray-700 dark:text-gray-300">{cfg.dias_cartera}d</strong></span>
              {cfg.sale_price_override && <span>Price: <strong className="text-gray-700 dark:text-gray-300">${cfg.sale_price_override}</strong></span>}
              <button onClick={() => remove.mutate({ clientId: cfg.client_id, productId })} className="text-gray-300 hover:text-red-500 ml-1"><Trash2 size={11} /></button>
            </div>
          </div>
        ))}
        {!configs?.length && <p className="text-xs text-gray-400">Not assigned to any client — visible in all orders</p>}
      </div>

      {formOpen && (
        <div className="mt-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-3 grid grid-cols-2 md:grid-cols-5 gap-2">
          <div className="col-span-2 md:col-span-2">
            <SearchableSelect
              value={clientId}
              onChange={setClientId}
              options={availableClients.map((c) => ({ value: c.id, label: c.name }))}
              placeholder="Search client..."
            />
          </div>
          <Input label="MOQ" type="number" value={moq} onChange={(e) => setMoq(e.target.value)} />
          <Input label="Cartera Days" type="number" value={dias} onChange={(e) => setDias(e.target.value)} />
          <Input label="Price Override" type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
          <div className="col-span-2 md:col-span-5 flex gap-1">
            <Button variant="primary" size="sm" loading={upsert.isPending} onClick={handleSave}>Assign</Button>
            <Button variant="ghost" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  )
}

function AddFormulaLine({ label, options, onAdd }: { label: string; options: { id: string; name: string }[]; onAdd: (id: string, qty: number) => void }) {
  const [open, setOpen] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [qty, setQty] = useState('1')

  const handleAdd = () => {
    if (!selectedId) return
    onAdd(selectedId, parseFloat(qty) || 1)
    setOpen(false)
    setSelectedId('')
    setQty('1')
  }

  if (!open) {
    return <button onClick={() => setOpen(true)} className="text-xs text-blue-500 hover:text-blue-700 flex items-center gap-1"><Plus size={11} />{label}</button>
  }

  return (
    <div className="flex items-center gap-1">
      <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-1.5 py-1">
        <option value="">Select...</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      <input type="number" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} className="text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-1.5 py-1 w-16" placeholder="qty" />
      <button onClick={handleAdd} className="text-xs bg-blue-600 text-white rounded px-2 py-1">Add</button>
      <button onClick={() => setOpen(false)} className="text-xs text-gray-400 hover:text-gray-600 px-1">✕</button>
    </div>
  )
}
