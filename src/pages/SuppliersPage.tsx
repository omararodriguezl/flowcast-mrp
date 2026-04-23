import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Pencil } from 'lucide-react'
import { useSuppliers, useUpsertSupplier } from '../hooks/useSupabaseQuery'
import { Card, CardHeader } from '../components/ui/Card'
import { Table, Thead, Tbody, Th, Td, Tr, EmptyRow } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Textarea } from '../components/ui/Input'
import { PageSpinner } from '../components/ui/Spinner'
import type { Supplier } from '../types/database'

interface FormData { name: string; contact_name: string; email: string; phone: string; country: string; notes: string }
const emptyForm: FormData = { name: '', contact_name: '', email: '', phone: '', country: '', notes: '' }

export function SuppliersPage() {
  const { t } = useTranslation()
  const { data: suppliers, isLoading } = useSuppliers()
  const upsert = useUpsertSupplier()
  const [editing, setEditing] = useState<Partial<Supplier> | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)
  const [modalOpen, setModalOpen] = useState(false)

  const openCreate = () => { setEditing(null); setForm(emptyForm); setModalOpen(true) }
  const openEdit = (s: Supplier) => {
    setEditing(s)
    setForm({ name: s.name, contact_name: s.contact_name || '', email: s.email || '', phone: s.phone || '', country: s.country || '', notes: s.notes || '' })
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
          title={t('suppliers.title')}
          subtitle={`${suppliers?.length || 0} active suppliers`}
          action={<Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={openCreate}>{t('suppliers.add')}</Button>}
        />
        <Table>
          <Thead>
            <tr>
              <Th>Name</Th>
              <Th>Contact</Th>
              <Th>Email</Th>
              <Th>Phone</Th>
              <Th>Country</Th>
              <Th></Th>
            </tr>
          </Thead>
          <Tbody>
            {!suppliers?.length ? <EmptyRow colSpan={6} /> : suppliers.map((s) => (
              <Tr key={s.id}>
                <Td className="font-medium text-gray-900 dark:text-gray-100">{s.name}</Td>
                <Td>{s.contact_name || '—'}</Td>
                <Td>{s.email || '—'}</Td>
                <Td>{s.phone || '—'}</Td>
                <Td>{s.country || '—'}</Td>
                <Td><Button variant="ghost" size="xs" icon={<Pencil size={12} />} onClick={() => openEdit(s)} /></Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Supplier' : t('suppliers.add')} size="md"
        footer={<><Button variant="secondary" onClick={() => setModalOpen(false)}>{t('common.cancel')}</Button><Button variant="primary" loading={upsert.isPending} onClick={handleSave}>{t('common.save')}</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <Input label="Contact Name" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
          <Input label="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <div className="col-span-2"><Textarea label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
      </Modal>
    </div>
  )
}
