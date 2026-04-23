import { addDays, addMonths, differenceInDays, endOfMonth, format, isWithinInterval, parseISO, startOfMonth } from 'date-fns'
import { supabase } from '../lib/supabase'

export type AlertStatus = 'covered' | 'ok' | 'warning' | 'urgent' | 'overdue'

export interface MRPRequirement {
  id: string
  name: string
  sku: string
  component_type: 'raw_material' | 'supply'
  unit: string
  total_needed: number
  current_stock: number
  reorder_point: number
  quantity_on_order: number
  net_to_buy: number
  earliest_required_date: string
  order_deadline: string
  days_until_deadline: number
  alert_status: AlertStatus
  supplier_id: string | null
  supplier_name: string | null
  lead_time_days: number
}

export interface ForecastBucket {
  label: string
  start: Date
  end: Date
  confirmed_demand: number
  forecast_demand: number
  incoming_pos: number
  projected_stock: number
  status: 'green' | 'yellow' | 'red'
}

export interface ComponentForecast {
  id: string
  name: string
  sku: string
  component_type: 'raw_material' | 'supply'
  unit: string
  current_stock: number
  reorder_point: number
  lead_time_days: number
  supplier_id: string | null
  supplier_name: string | null
  buckets: ForecastBucket[]
}

export interface SuggestedPO {
  id: string
  name: string
  sku: string
  component_type: 'raw_material' | 'supply'
  unit: string
  current_stock: number
  reorder_point: number
  net_to_buy: number
  lead_time_days: number
  supplier_id: string | null
  supplier_name: string | null
  expected_arrival: string
  deficit_date: string | null
  alert_status: AlertStatus
  days_until_deficit: number
}

const URGENT_DAYS = 7
const WARNING_DAYS = 14

function getAlertStatus(daysUntilDeadline: number, netToBuy: number): AlertStatus {
  if (netToBuy <= 0) return 'covered'
  if (daysUntilDeadline <= 0) return 'overdue'
  if (daysUntilDeadline <= URGENT_DAYS) return 'urgent'
  if (daysUntilDeadline <= WARNING_DAYS) return 'warning'
  return 'ok'
}

export async function runMRP(_startDate: Date, endDate: Date): Promise<MRPRequirement[]> {
  const today = new Date()

  // Step 1: fetch all active orders up to the window end (past-due orders still drive demand)
  const { data: salesOrders } = await supabase
    .from('sales_orders')
    .select('id, order_type, status, requested_date, client_id')
    .lte('requested_date', endDate.toISOString().split('T')[0])
    .neq('status', 'cancelled')

  if (!salesOrders || salesOrders.length === 0) return []

  // Step 2: fetch order lines for those orders
  const orderIds = salesOrders.map((o) => o.id)
  const orderMap: Record<string, (typeof salesOrders)[0]> = {}
  for (const o of salesOrders) orderMap[o.id] = o

  const { data: lineRows } = await supabase
    .from('sales_order_lines')
    .select('quantity, product_id, sales_order_id')
    .in('sales_order_id', orderIds)

  const orderLines = (lineRows || [])
    .map((l) => ({ quantity: l.quantity, product_id: l.product_id, sales_orders: orderMap[l.sales_order_id] }))
    .filter((l) => l.sales_orders)

  if (!orderLines.length) return []

  const productIds = [...new Set(orderLines.map((l) => l.product_id))]

  const [{ data: prmRows }, { data: psRows }] = await Promise.all([
    supabase.from('product_raw_materials').select('*, raw_materials(*)').in('product_id', productIds),
    supabase.from('product_supplies').select('*, supplies(*)').in('product_id', productIds),
  ])

  const [{ data: openRMPos }, { data: openSPos }] = await Promise.all([
    supabase.from('purchase_orders').select('raw_material_id, quantity_ordered').eq('component_type', 'raw_material').in('status', ['approved', 'confirmed']),
    supabase.from('purchase_orders').select('supply_id, quantity_ordered').eq('component_type', 'supply').in('status', ['approved', 'confirmed']),
  ])

  const openRMMap: Record<string, number> = {}
  for (const po of openRMPos || []) {
    if (po.raw_material_id) openRMMap[po.raw_material_id] = (openRMMap[po.raw_material_id] || 0) + Number(po.quantity_ordered)
  }
  const openSMap: Record<string, number> = {}
  for (const po of openSPos || []) {
    if (po.supply_id) openSMap[po.supply_id] = (openSMap[po.supply_id] || 0) + Number(po.quantity_ordered)
  }

  const rmDemand: Record<string, { total: number; earliest: string }> = {}
  const sDemand: Record<string, { total: number; earliest: string }> = {}

  for (const line of orderLines) {
    const qty = Number(line.quantity)
    const reqDate = line.sales_orders.requested_date as string

    for (const prm of prmRows || []) {
      if (prm.product_id !== line.product_id) continue
      const needed = qty * Number(prm.quantity_per_unit)
      const rmId = prm.raw_material_id
      if (!rmDemand[rmId]) rmDemand[rmId] = { total: 0, earliest: reqDate }
      rmDemand[rmId].total += needed
      if (reqDate < rmDemand[rmId].earliest) rmDemand[rmId].earliest = reqDate
    }

    for (const ps of psRows || []) {
      if (ps.product_id !== line.product_id) continue
      const needed = qty * Number(ps.quantity_per_unit)
      const sId = ps.supply_id
      if (!sDemand[sId]) sDemand[sId] = { total: 0, earliest: reqDate }
      sDemand[sId].total += needed
      if (reqDate < sDemand[sId].earliest) sDemand[sId].earliest = reqDate
    }
  }

  const rmIds = Object.keys(rmDemand)
  const sIds = Object.keys(sDemand)

  const [{ data: rms }, { data: ss }] = await Promise.all([
    rmIds.length > 0 ? supabase.from('raw_materials').select('*, suppliers(name)').in('id', rmIds) : Promise.resolve({ data: [] }),
    sIds.length > 0 ? supabase.from('supplies').select('*, suppliers(name)').in('id', sIds) : Promise.resolve({ data: [] }),
  ])

  const requirements: MRPRequirement[] = []

  for (const rm of rms || []) {
    const demand = rmDemand[rm.id]
    const stock = Number(rm.current_stock)
    const reorderPoint = Number(rm.reorder_point || 0)
    const onOrder = openRMMap[rm.id] || 0
    // suggest enough to cover demand AND restore stock to reorder_point
    const netToBuy = Math.max(0, demand.total + reorderPoint - stock - onOrder)
    const earliestDate = parseISO(demand.earliest)
    const deadline = addDays(earliestDate, -rm.lead_time_days)
    const daysLeft = differenceInDays(deadline, today)

    requirements.push({
      id: rm.id, name: rm.name, sku: rm.sku, component_type: 'raw_material', unit: rm.unit,
      total_needed: demand.total, current_stock: stock, reorder_point: reorderPoint,
      quantity_on_order: onOrder, net_to_buy: netToBuy,
      earliest_required_date: demand.earliest, order_deadline: deadline.toISOString().split('T')[0],
      days_until_deadline: daysLeft, alert_status: getAlertStatus(daysLeft, netToBuy),
      supplier_id: rm.supplier_id, supplier_name: (rm as any).suppliers?.name || null, lead_time_days: rm.lead_time_days,
    })
  }

  for (const s of ss || []) {
    const demand = sDemand[s.id]
    const stock = Number(s.current_stock)
    const reorderPoint = Number(s.reorder_point || 0)
    const onOrder = openSMap[s.id] || 0
    const netToBuy = Math.max(0, demand.total + reorderPoint - stock - onOrder)
    const earliestDate = parseISO(demand.earliest)
    const deadline = addDays(earliestDate, -s.lead_time_days)
    const daysLeft = differenceInDays(deadline, today)

    requirements.push({
      id: s.id, name: s.name, sku: s.sku, component_type: 'supply', unit: s.unit,
      total_needed: demand.total, current_stock: stock, reorder_point: reorderPoint,
      quantity_on_order: onOrder, net_to_buy: netToBuy,
      earliest_required_date: demand.earliest, order_deadline: deadline.toISOString().split('T')[0],
      days_until_deadline: daysLeft, alert_status: getAlertStatus(daysLeft, netToBuy),
      supplier_id: s.supplier_id, supplier_name: (s as any).suppliers?.name || null, lead_time_days: s.lead_time_days,
    })
  }

  const urgencyOrder: Record<AlertStatus, number> = { overdue: 0, urgent: 1, warning: 2, ok: 3, covered: 4 }
  requirements.sort((a, b) => urgencyOrder[a.alert_status] - urgencyOrder[b.alert_status])

  return requirements
}

export async function generateForecast(
  buckets: Array<{ label: string; start: Date; end: Date }>,
  clientId?: string
): Promise<ComponentForecast[]> {
  const allStart = buckets[0].start
  const allEnd = buckets[buckets.length - 1].end

  // Step 1: fetch all active orders up to window end (no start filter — past-due orders
  // still drive demand and are shown in the first bucket)
  const dateTo = allEnd.toISOString().split('T')[0]

  let soQuery = supabase
    .from('sales_orders')
    .select('id, order_type, requested_date')
    .lte('requested_date', dateTo)
    .neq('status', 'cancelled')

  if (clientId) soQuery = soQuery.eq('client_id', clientId)

  const { data: salesOrders } = await soQuery
  if (!salesOrders || salesOrders.length === 0) return []

  // Step 2: fetch order lines for those orders
  const orderIds = salesOrders.map((o) => o.id)
  const orderMeta: Record<string, { order_type: string; requested_date: string }> = {}
  for (const o of salesOrders) orderMeta[o.id] = { order_type: o.order_type, requested_date: o.requested_date }

  const { data: lineRows } = await supabase
    .from('sales_order_lines')
    .select('quantity, product_id, sales_order_id')
    .in('sales_order_id', orderIds)

  const orderLines = (lineRows || [])
    .map((l) => ({ quantity: l.quantity, product_id: l.product_id, sales_orders: orderMeta[l.sales_order_id] }))
    .filter((l) => l.sales_orders)

  if (!orderLines.length) return []

  const productIds = [...new Set(orderLines.map((l) => l.product_id))]

  const [{ data: prmRows }, { data: psRows }] = await Promise.all([
    supabase.from('product_raw_materials').select('*, raw_materials(*, suppliers(name))').in('product_id', productIds),
    supabase.from('product_supplies').select('*, supplies(*, suppliers(name))').in('product_id', productIds),
  ])

  const { data: pos } = await supabase
    .from('purchase_orders')
    .select('*')
    .gte('expected_arrival', allStart.toISOString().split('T')[0])
    .lte('expected_arrival', allEnd.toISOString().split('T')[0])
    .in('status', ['approved', 'confirmed'])

  const rmMap: Record<string, any> = {}
  const sMap: Record<string, any> = {}
  for (const prm of prmRows || []) {
    const rm = (prm as any).raw_materials
    if (rm) rmMap[rm.id] = rm
  }
  for (const ps of psRows || []) {
    const s = (ps as any).supplies
    if (s) sMap[s.id] = s
  }
  const allComponents: ComponentForecast[] = []

  for (const rm of Object.values(rmMap)) {
    const bucketData: ForecastBucket[] = buckets.map((b, bi) => {
      let confirmed = 0, forecast = 0
      for (const line of orderLines) {
        const reqDate = parseISO(line.sales_orders.requested_date)
        // First bucket absorbs all past-due orders; later buckets use exact date range
        const inBucket = bi === 0 ? reqDate <= b.end : isWithinInterval(reqDate, { start: b.start, end: b.end })
        if (!inBucket) continue
        const prm = (prmRows || []).find((p) => p.product_id === line.product_id && p.raw_material_id === rm.id)
        if (!prm) continue
        const needed = Number(line.quantity) * Number(prm.quantity_per_unit)
        if (line.sales_orders.order_type === 'confirmed') confirmed += needed
        else forecast += needed
      }
      const incoming = (pos || [])
        .filter((p) => p.component_type === 'raw_material' && p.raw_material_id === rm.id && p.expected_arrival && isWithinInterval(parseISO(p.expected_arrival), { start: b.start, end: b.end }))
        .reduce((sum, p) => sum + Number(p.quantity_ordered), 0)
      return { label: b.label, start: b.start, end: b.end, confirmed_demand: confirmed, forecast_demand: forecast, incoming_pos: incoming, projected_stock: 0, status: 'green' as const }
    })

    let runningStock = Number(rm.current_stock)
    for (const bucket of bucketData) {
      runningStock += bucket.incoming_pos - bucket.confirmed_demand - bucket.forecast_demand
      bucket.projected_stock = runningStock
      bucket.status = runningStock < 0 ? 'red' : runningStock < Number(rm.reorder_point || 0) ? 'yellow' : 'green'
    }
    allComponents.push({
      id: rm.id, name: rm.name, sku: rm.sku, component_type: 'raw_material', unit: rm.unit,
      current_stock: Number(rm.current_stock), reorder_point: Number(rm.reorder_point || 0),
      lead_time_days: rm.lead_time_days, supplier_id: rm.supplier_id || null,
      supplier_name: (rm as any).suppliers?.name || null, buckets: bucketData,
    })
  }

  for (const s of Object.values(sMap)) {
    const bucketData: ForecastBucket[] = buckets.map((b, bi) => {
      let confirmed = 0, forecast = 0
      for (const line of orderLines) {
        const reqDate = parseISO(line.sales_orders.requested_date)
        const inBucket = bi === 0 ? reqDate <= b.end : isWithinInterval(reqDate, { start: b.start, end: b.end })
        if (!inBucket) continue
        const ps = (psRows || []).find((p) => p.product_id === line.product_id && p.supply_id === s.id)
        if (!ps) continue
        const needed = Number(line.quantity) * Number(ps.quantity_per_unit)
        if (line.sales_orders.order_type === 'confirmed') confirmed += needed
        else forecast += needed
      }
      const incoming = (pos || [])
        .filter((p) => p.component_type === 'supply' && p.supply_id === s.id && p.expected_arrival && isWithinInterval(parseISO(p.expected_arrival), { start: b.start, end: b.end }))
        .reduce((sum, p) => sum + Number(p.quantity_ordered), 0)
      return { label: b.label, start: b.start, end: b.end, confirmed_demand: confirmed, forecast_demand: forecast, incoming_pos: incoming, projected_stock: 0, status: 'green' as const }
    })

    let runningStock = Number(s.current_stock)
    for (const bucket of bucketData) {
      runningStock += bucket.incoming_pos - bucket.confirmed_demand - bucket.forecast_demand
      bucket.projected_stock = runningStock
      bucket.status = runningStock < 0 ? 'red' : runningStock < Number(s.reorder_point || 0) ? 'yellow' : 'green'
    }
    allComponents.push({
      id: s.id, name: s.name, sku: s.sku, component_type: 'supply', unit: s.unit,
      current_stock: Number(s.current_stock), reorder_point: Number(s.reorder_point || 0),
      lead_time_days: s.lead_time_days, supplier_id: s.supplier_id || null,
      supplier_name: (s as any).suppliers?.name || null, buckets: bucketData,
    })
  }

  return allComponents
}

export async function getSuggestedPOs(): Promise<SuggestedPO[]> {
  const today = new Date()
  // Build 12 monthly buckets
  const buckets = Array.from({ length: 12 }, (_, i) => {
    const start = startOfMonth(addMonths(today, i))
    const end = endOfMonth(addMonths(today, i))
    return { label: format(start, 'MMM yyyy'), start, end }
  })

  const forecast = await generateForecast(buckets)
  const suggestions: SuggestedPO[] = []

  for (const comp of forecast) {
    // How much to order = enough to keep min projected stock >= reorder_point
    const minStock = Math.min(...comp.buckets.map((b) => b.projected_stock))
    const netToBuy = Math.max(0, comp.reorder_point - minStock)
    if (netToBuy <= 0) continue

    // First bucket where stock drops below reorder_point
    const firstDeficitBucket = comp.buckets.find((b) => b.projected_stock < comp.reorder_point)
    const deficitDate = firstDeficitBucket?.start ?? null

    // expected_arrival = deficit_date − lead_time_days (arrive before running short)
    const expectedArrival = deficitDate
      ? format(addDays(deficitDate, -comp.lead_time_days), 'yyyy-MM-dd')
      : format(addDays(today, comp.lead_time_days), 'yyyy-MM-dd')

    const daysUntilDeficit = deficitDate ? differenceInDays(deficitDate, today) : 999
    const daysUntilDeadline = daysUntilDeficit - comp.lead_time_days

    suggestions.push({
      id: comp.id, name: comp.name, sku: comp.sku, component_type: comp.component_type,
      unit: comp.unit, current_stock: comp.current_stock, reorder_point: comp.reorder_point,
      net_to_buy: netToBuy, lead_time_days: comp.lead_time_days,
      supplier_id: comp.supplier_id, supplier_name: comp.supplier_name,
      expected_arrival: expectedArrival,
      deficit_date: deficitDate ? format(deficitDate, 'yyyy-MM-dd') : null,
      alert_status: getAlertStatus(daysUntilDeadline, netToBuy),
      days_until_deficit: daysUntilDeficit,
    })
  }

  return suggestions.sort((a, b) => a.days_until_deficit - b.days_until_deficit)
}

export async function validateOrderLine(
  clientId: string,
  productId: string,
  quantity: number,
  requestedDate: Date
): Promise<{ valid: boolean; error?: string }> {
  const { data: config } = await supabase
    .from('client_product_config')
    .select('moq, dias_cartera')
    .eq('client_id', clientId)
    .eq('product_id', productId)
    .single()

  if (!config) return { valid: true }

  if (quantity < config.moq) {
    return { valid: false, error: `MOQ is ${config.moq} units` }
  }

  const minDate = addDays(new Date(), config.dias_cartera)
  if (requestedDate < minDate) {
    return {
      valid: false,
      error: `Minimum delivery date: ${minDate.toISOString().split('T')[0]} (${config.dias_cartera} cartera days)`,
    }
  }

  return { valid: true }
}

export async function consumeInventoryForOrder(salesOrderId: string, userId: string) {
  const { data: lines } = await supabase
    .from('sales_order_lines')
    .select('product_id, quantity')
    .eq('sales_order_id', salesOrderId)

  if (!lines) return

  const productIds = lines.map((l) => l.product_id)

  const [{ data: prmRows }, { data: psRows }] = await Promise.all([
    supabase.from('product_raw_materials').select('*').in('product_id', productIds),
    supabase.from('product_supplies').select('*').in('product_id', productIds),
  ])

  const rmConsumption: Record<string, number> = {}
  const sConsumption: Record<string, number> = {}

  for (const line of lines) {
    const qty = Number(line.quantity)
    for (const prm of prmRows || []) {
      if (prm.product_id !== line.product_id) continue
      rmConsumption[prm.raw_material_id] = (rmConsumption[prm.raw_material_id] || 0) + qty * Number(prm.quantity_per_unit)
    }
    for (const ps of psRows || []) {
      if (ps.product_id !== line.product_id) continue
      sConsumption[ps.supply_id] = (sConsumption[ps.supply_id] || 0) + qty * Number(ps.quantity_per_unit)
    }
  }

  const movements = [
    ...Object.entries(rmConsumption).map(([id, qty]) => ({
      component_type: 'raw_material' as const, raw_material_id: id, supply_id: null,
      movement_type: 'consumption' as const, quantity: -qty,
      reference_type: 'sales_order', reference_id: salesOrderId, created_by: userId,
    })),
    ...Object.entries(sConsumption).map(([id, qty]) => ({
      component_type: 'supply' as const, raw_material_id: null, supply_id: id,
      movement_type: 'consumption' as const, quantity: -qty,
      reference_type: 'sales_order', reference_id: salesOrderId, created_by: userId,
    })),
  ]

  await supabase.from('stock_movements').insert(movements)

  for (const [id, qty] of Object.entries(rmConsumption)) {
    const { data: rm } = await supabase.from('raw_materials').select('current_stock').eq('id', id).single()
    if (rm) await supabase.from('raw_materials').update({ current_stock: Number(rm.current_stock) - qty, updated_at: new Date().toISOString() }).eq('id', id)
  }
  for (const [id, qty] of Object.entries(sConsumption)) {
    const { data: s } = await supabase.from('supplies').select('current_stock').eq('id', id).single()
    if (s) await supabase.from('supplies').update({ current_stock: Number(s.current_stock) - qty, updated_at: new Date().toISOString() }).eq('id', id)
  }
}
