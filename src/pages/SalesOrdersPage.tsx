import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react'
import { format, addDays } from 'date-fns'
import {
  useSalesOrdersAll, useCreateSalesOrder, useUpdateOrderStatus,
  useClients, useProducts, useClientProductConfigs,
  useAllClientProductConfigs, useConvertForecastToConfirmed,
} from '../hooks/useSupabaseQuery'
import { Card, CardHeader } from '../components/ui/Card'
import { Table, Thead, Tbody, Th, Td, Tr, EmptyRow } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input, Select, Textarea } from '../components/ui/Input'
import { SearchableSelect } from '../components/ui/SearchableSelect'
import { Badge } from '../components/ui/Badge'
import { PageSpinner } from '../components/ui/Spinner'
import { toast } from '../components/ui/Toast'

const STATUS_COLORS: Record<string, 'gray' | 'blue' | 'red'> = {
  draft: 'gray', confirmed: 'blue', cancelled: 'red',
}

type OrderLine = { product_id: string; quantity: string; unit_price: string; error?: string }

export function SalesOrdersPage() {
  const { t } = useTranslation()
  const { data: orders, isLoading } = useSalesOrdersAll()
  const { data: clients } = useClients()
  const { data: products } = useProducts()
  const { data: allConfigs } = useAllClientProductConfigs()
  const createOrder = useCreateSalesOrder()
  const updateStatus = useUpdateOrderStatus()
  const convertForecast = useConvertForecastToConfirmed()

  const [expanded, setExpanded] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterType, setFilterType] = useState('all')

  const [clientId, setClientId] = useState('')
  const [orderType, setOrderType] = useState<'confirmed' | 'forecast'>('confirmed')
  const [requestedDate, setRequestedDate] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<OrderLine[]>([{ product_id: '', quantity: '', unit_price: '' }])

  const { data: clientConfigs } = useClientProductConfigs(clientId)

  const filteredOrders = (orders || []).filter((o) => {
    if (filterStatus !== 'all' && o.status !== filterStatus) return false
    if (filterType !== 'all' && o.order_type !== filterType) return false
    return true
  })

  const minDate = clientId
    ? (() => {
        const maxCartera = clientConfigs?.reduce((max: number, c: any) => Math.max(max, c.dias_cartera), 0) || 30
        return format(addDays(new Date(), maxCartera), 'yyyy-MM-dd')
      })()
    : format(addDays(new Date(), 1), 'yyyy-MM-dd')

  const availableProducts = clientId
    ? (products || []).filter((p) => {
        const boundToThis = allConfigs?.some((c) => c.product_id === p.id && c.client_id === clientId)
        const unbound = !allConfigs?.some((c) => c.product_id === p.id)
        return boundToThis || unbound
      })
    : (products || [])

  const addLine = () => setLines([...lines, { product_id: '', quantity: '', unit_price: '' }])
  const removeLine = (i: number) => setLines(lines.filter((_, idx) => idx !== i))
  const updateLine = (i: number, field: keyof OrderLine, value: string) => {
    const updated = [...lines]
    updated[i] = { ...updated[i], [field]: value, error: undefined }
    setLines(updated)

    if (field === 'quantity' && updated[i].product_id && clientId && clientConfigs) {
      const cfg = clientConfigs.find((c: any) => c.product_id === updated[i].product_id)
      if (cfg && parseFloat(value) < cfg.moq) {
        updated[i].error = t('orders.moqError', { moq: cfg.moq })
        setLines([...updated])
      }
    }
  }

  const handleCreate = async () => {
    if (!clientId || !requestedDate || lines.every((l) => !l.product_id)) {
      toast.error('Please fill in all required fields')
      return
    }
    const validLines = lines.filter((l) => l.product_id && l.quantity)
    if (!validLines.length) { toast.error('Add at least one product'); return }

    const orderNumber = `SO-${format(new Date(), 'yyyy')}-${Math.floor(Math.random() * 9000 + 1000)}`

    await createOrder.mutateAsync({
      order: { order_number: orderNumber, client_id: clientId, order_type: orderType, status: 'draft', requested_date: requestedDate, notes: notes || null },
      lines: validLines.map((l) => ({
        product_id: l.product_id,
        quantity: parseFloat(l.quantity),
        unit_price: l.unit_price ? parseFloat(l.unit_price) : undefined,
      })),
    })

    setModalOpen(false)
    setClientId(''); setOrderType('confirmed'); setRequestedDate(''); setNotes('')
    setLines([{ product_id: '', quantity: '', unit_price: '' }])
  }

  if (isLoading) return <PageSpinner />

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title={t('orders.title')}
          subtitle={`${filteredOrders.length} orders`}
          action={
            <div className="flex gap-2">
              <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 px-2 py-1.5">
                <option value="all">All Types</option>
                <option value="confirmed">Confirmed</option>
                <option value="forecast">Forecast</option>
              </select>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 px-2 py-1.5">
                <option value="all">All Status</option>
                <option value="draft">Draft</option>
                <option value="confirmed">Confirmed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => setModalOpen(true)}>{t('orders.add')}</Button>
            </div>
          }
        />
        <Table>
          <Thead>
            <tr>
              <Th></Th>
              <Th>Order #</Th>
              <Th>Client</Th>
              <Th>Type</Th>
              <Th>Requested Date</Th>
              <Th>Lines</Th>
              <Th>Status</Th>
              <Th>Actions</Th>
            </tr>
          </Thead>
          <Tbody>
            {!filteredOrders.length ? <EmptyRow colSpan={8} /> : filteredOrders.map((o: any) => (
              <>
                <Tr key={o.id} onClick={() => setExpanded(expanded === o.id ? null : o.id)}>
                  <Td className="w-8">{expanded === o.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</Td>
                  <Td className="font-mono text-xs font-medium">{o.order_number}</Td>
                  <Td className="font-medium text-gray-900 dark:text-gray-100">{o.clients?.name}</Td>
                  <Td><Badge variant={o.order_type === 'confirmed' ? 'blue' : 'purple'}>{o.order_type}</Badge></Td>
                  <Td>{format(new Date(o.requested_date), 'MMM d, yyyy')}</Td>
                  <Td>{o.sales_order_lines?.length || 0} lines</Td>
                  <Td><Badge variant={STATUS_COLORS[o.status] || 'gray'}>{t(`orders.status.${o.status}`)}</Badge></Td>
                  <Td>
                    <div className="flex gap-1 flex-wrap" onClick={(e) => e.stopPropagation()}>
                      {o.status === 'draft' && (
                        <Button variant="secondary" size="xs" onClick={() => updateStatus.mutate({ id: o.id, status: 'confirmed' })}>Confirm</Button>
                      )}
                      {o.order_type === 'forecast' && o.status !== 'cancelled' && (
                        <Button variant="primary" size="xs" loading={convertForecast.isPending} onClick={() => convertForecast.mutate(o.id)}>→ Confirmed</Button>
                      )}
                      {o.status !== 'cancelled' && (
                        <Button variant="danger" size="xs" onClick={() => updateStatus.mutate({ id: o.id, status: 'cancelled' })}>Cancel</Button>
                      )}
                    </div>
                  </Td>
                </Tr>

                {expanded === o.id && (
                  <tr key={`${o.id}-lines`} className="bg-gray-50/50 dark:bg-gray-800/20">
                    <td colSpan={8} className="px-4 py-3">
                      <div className="space-y-1">
                        {(o.sales_order_lines || []).map((line: any) => (
                          <div key={line.id} className="flex items-center justify-between text-xs bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-3 py-2">
                            <span className="font-medium">{line.finished_products?.name}</span>
                            <div className="flex gap-4 text-gray-500">
                              <span>Qty: <strong className="text-gray-800 dark:text-gray-200">{Number(line.quantity).toLocaleString()}</strong></span>
                              {line.unit_price && <span>Price: <strong>${Number(line.unit_price).toFixed(2)}</strong></span>}
                            </div>
                          </div>
                        ))}
                        {o.notes && <p className="text-xs text-gray-500 mt-2 italic">{o.notes}</p>}
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </Tbody>
        </Table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('orders.add')} size="2xl"
        footer={<><Button variant="secondary" onClick={() => setModalOpen(false)}>{t('common.cancel')}</Button><Button variant="primary" loading={createOrder.isPending} onClick={handleCreate}>{t('common.create')}</Button></>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Client" value={clientId} onChange={(e) => setClientId(e.target.value)} required>
              <option value="">Select client...</option>
              {(clients || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select label="Type" value={orderType} onChange={(e) => setOrderType(e.target.value as any)}>
              <option value="confirmed">Confirmed</option>
              <option value="forecast">Forecast</option>
            </Select>
            <div className="col-span-2">
              <Input label="Requested Delivery Date" type="date" value={requestedDate} onChange={(e) => setRequestedDate(e.target.value)} min={minDate} required hint={clientId ? `Min date: ${minDate} (cartera days)` : undefined} />
            </div>
            <div className="col-span-2"><Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Order Lines</h4>
              <Button variant="secondary" size="xs" icon={<Plus size={11} />} onClick={addLine}>Add Line</Button>
            </div>
            <div className="space-y-2">
              {lines.map((line, i) => {
                const cfg = clientConfigs?.find((c: any) => c.product_id === line.product_id)
                return (
                  <div key={i} className="grid grid-cols-12 gap-2 items-start">
                    <div className="col-span-6">
                      <SearchableSelect
                        value={line.product_id}
                        onChange={(val) => updateLine(i, 'product_id', val)}
                        options={availableProducts.map((p) => ({ value: p.id, label: p.name }))}
                        placeholder="Search product..."
                      />
                      {line.error && <p className="text-xs text-red-500 mt-0.5 flex items-center gap-1"><AlertCircle size={10} />{line.error}</p>}
                    </div>
                    <div className="col-span-3">
                      <Input type="number" placeholder={cfg ? `MOQ: ${cfg.moq}` : 'Quantity'} value={line.quantity} onChange={(e) => updateLine(i, 'quantity', e.target.value)} />
                    </div>
                    <div className="col-span-2">
                      <Input type="number" placeholder="Price" step="0.01" value={line.unit_price} onChange={(e) => updateLine(i, 'unit_price', e.target.value)} />
                    </div>
                    <div className="col-span-1 flex items-center justify-center pt-1.5">
                      {lines.length > 1 && (
                        <button onClick={() => removeLine(i)} className="text-gray-300 hover:text-red-500 text-lg leading-none">×</button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
