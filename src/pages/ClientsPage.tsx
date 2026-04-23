import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Pencil, Trash2, ChevronDown, ChevronRight } from 'lucide-react'
import { useClients, useUpsertClient, useClientProductConfigs, useUpsertClientProductConfig, useDeleteClientProductConfig } from '../hooks/useSupabaseQuery'
import { useProducts } from '../hooks/useSupabaseQuery'

import { SearchableSelect } from '../components/ui/SearchableSelect'
import { Card, CardHeader } from '../components/ui/Card'
import { Table, Thead, Tbody, Th, Td, Tr, EmptyRow } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Textarea } from '../components/ui/Input'
import { PageSpinner } from '../components/ui/Spinner'
import type { Client } from '../types/database'

interface FormData {
  name: string; contact_name: string; email: string; phone: string; country: string; notes: string;
}
const emptyForm: FormData = { name: '', contact_name: '', email: '', phone: '', country: '', notes: '' }

export function ClientsPage() {
  const { t } = useTranslation()
  const { data: clients, isLoading } = useClients()
  const upsert = useUpsertClient()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [editing, setEditing] = useState<Partial<Client> | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)
  const [modalOpen, setModalOpen] = useState(false)

  const openCreate = () => { setEditing(null); setForm(emptyForm); setModalOpen(true) }
  const openEdit = (c: Client) => {
    setEditing(c)
    setForm({ name: c.name, contact_name: c.contact_name || '', email: c.email || '', phone: c.phone || '', country: c.country || '', notes: c.notes || '' })
    setModalOpen(true)
  }

  const handleSave = async () => {
    await upsert.mutateAsync({
      ...(editing?.id ? { id: editing.id } : {}),
      name: form.name, contact_name: form.contact_name || null, email: form.email || null,
      phone: form.phone || null, country: form.country || null, notes: form.notes || null,
    })
    setModalOpen(false)
  }

  if (isLoading) return <PageSpinner />

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title={t('clients.title')}
          subtitle={`${clients?.length || 0} active clients`}
          action={<Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={openCreate}>{t('clients.add')}</Button>}
        />
        <Table>
          <Thead>
            <tr>
              <Th></Th>
              <Th>{t('common.name')}</Th>
              <Th>Contact</Th>
              <Th>Email</Th>
              <Th>Country</Th>
              <Th></Th>
            </tr>
          </Thead>
          <Tbody>
            {!clients?.length ? <EmptyRow colSpan={6} /> : clients.map((c) => (
              <>
                <Tr key={c.id} onClick={() => setExpanded(expanded === c.id ? null : c.id)}>
                  <Td className="w-8">{expanded === c.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</Td>
                  <Td className="font-medium text-gray-900 dark:text-gray-100">{c.name}</Td>
                  <Td>{c.contact_name || '—'}</Td>
                  <Td>{c.email || '—'}</Td>
                  <Td>{c.country || '—'}</Td>
                  <Td><Button variant="ghost" size="xs" icon={<Pencil size={12} />} onClick={(e) => { e.stopPropagation(); openEdit(c) }} /></Td>
                </Tr>

                {expanded === c.id && (
                  <tr key={`${c.id}-config`} className="bg-gray-50/50 dark:bg-gray-800/20">
                    <td colSpan={6} className="px-4 py-4">
                      <ClientProductConfigSection clientId={c.id} />
                    </td>
                  </tr>
                )}
              </>
            ))}
          </Tbody>
        </Table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Client' : t('clients.add')} size="lg"
        footer={<><Button variant="secondary" onClick={() => setModalOpen(false)}>{t('common.cancel')}</Button><Button variant="primary" loading={upsert.isPending} onClick={handleSave}>{t('common.save')}</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Input label={t('common.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <Input label="Contact Name" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
          <Input label="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <div className="col-span-2"><Textarea label={t('common.notes')} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
      </Modal>
    </div>
  )
}

function ClientProductConfigSection({ clientId }: { clientId: string }) {
  const { t } = useTranslation()
  const { data: configs } = useClientProductConfigs(clientId)
  const { data: products } = useProducts()
  const upsert = useUpsertClientProductConfig()
  const remove = useDeleteClientProductConfig()

  const [editing, setEditing] = useState<any | null>(null)
  const [moq, setMoq] = useState('1')
  const [dias, setDias] = useState('30')
  const [price, setPrice] = useState('')
  const [prodId, setProdId] = useState('')
  const [formOpen, setFormOpen] = useState(false)

  const openAdd = () => {
    setEditing(null); setMoq('1'); setDias('30'); setPrice(''); setProdId(''); setFormOpen(true)
  }
  const openEdit = (cfg: any) => {
    setEditing(cfg); setMoq(String(cfg.moq)); setDias(String(cfg.dias_cartera)); setPrice(String(cfg.sale_price_override || '')); setProdId(cfg.product_id); setFormOpen(true)
  }

  const handleSave = async () => {
    await upsert.mutateAsync({ client_id: clientId, product_id: prodId, moq: parseInt(moq) || 1, dias_cartera: parseInt(dias) || 30, sale_price_override: price ? parseFloat(price) : null })
    setFormOpen(false)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">{t('clients.productConfig')}</h4>
        <Button variant="secondary" size="xs" icon={<Plus size={11} />} onClick={openAdd}>Add Config</Button>
      </div>

      <div className="space-y-1">
        {(configs || []).map((cfg: any) => (
          <div key={cfg.id} className="flex items-center justify-between text-xs bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-3 py-2">
            <span className="font-medium text-gray-800 dark:text-gray-200">{cfg.finished_products?.name}</span>
            <div className="flex items-center gap-4 text-gray-500">
              <span>MOQ: <strong className="text-gray-800 dark:text-gray-200">{cfg.moq}</strong></span>
              <span>Cartera: <strong className="text-gray-800 dark:text-gray-200">{cfg.dias_cartera}d</strong></span>
              {cfg.sale_price_override && <span>Price: <strong className="text-gray-800 dark:text-gray-200">${cfg.sale_price_override}</strong></span>}
              <Button variant="ghost" size="xs" icon={<Pencil size={11} />} onClick={() => openEdit(cfg)} />
              <button onClick={() => remove.mutate({ clientId, productId: cfg.product_id })} className="text-gray-300 hover:text-red-500"><Trash2 size={11} /></button>
            </div>
          </div>
        ))}
        {!configs?.length && <p className="text-xs text-gray-400">No product configurations yet</p>}
      </div>

      {formOpen && (
        <div className="mt-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-3 grid grid-cols-2 md:grid-cols-4 gap-2">
          {!editing && (
            <div className="col-span-2 md:col-span-4">
              <SearchableSelect
                value={prodId}
                onChange={setProdId}
                options={(products || []).map((p) => ({ value: p.id, label: p.name }))}
                placeholder="Search product..."
              />
            </div>
          )}
          <Input label="MOQ" type="number" value={moq} onChange={(e) => setMoq(e.target.value)} />
          <Input label="Cartera Days" type="number" value={dias} onChange={(e) => setDias(e.target.value)} />
          <Input label="Price Override" type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
          <div className="flex items-end gap-1">
            <Button variant="primary" size="sm" loading={upsert.isPending} onClick={handleSave}>Save</Button>
            <Button variant="ghost" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  )
}
