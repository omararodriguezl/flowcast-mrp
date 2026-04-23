import { addDays, differenceInDays, isWithinInterval, parseISO } from 'date-fns'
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
  buckets: ForecastBucket[]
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

export async function runMRP(startDate: Date, endDate: Date): Promise<MRPRequirement[]> {
  const today = new Date()

  // Fetch active sales orders in window
  const { data: orderLines } = await supabase
    .from('sales_order_lines')
    .select(`
      quantity,
      product_id,
      sales_orders!inner(
        id, order_type, status, requested_date, client_id
      )
    `)
    .gte('sales_orders.requested_date', startDate.toISOString().split('T')[0])
    .lte('sales_orders.requested_date', endDate.toISOString().split('T')[0])
    .not('sales_orders.status', 'in', '("cancelled","delivered")')

  if (!orderLines || orderLines.length === 0) return []

  // Fetch formulas
  const productIds = [...new Set(orderLines.map((l) => l.product_id))]

  const [{ data: prmRows }, { data: psRows }] = await Promise.all([
    supabase
      .from('product_raw_materials')
      .select('*, raw_materials(*)')
      .in('product_id', productIds),
    supabase
      .from('product_supplies')
      .select('*, supplies(*)')
      .in('product_id', productIds),
  ])

  // Fetch open POs (sent or confirmed)
  const [{ data: openRMPos }, { data: openSPos }] = await Promise.all([
    supabase
      .from('purchase_orders')
      .select('raw_material_id, quantity_ordered')
      .eq('component_type', 'raw_material')
      .in('status', ['sent', 'confirmed']),
    supabase
      .from('purchase_orders')
      .select('supply_id, quantity_ordered')
      .eq('component_type', 'supply')
      .in('status', ['sent', 'confirmed']),
  ])

  // Aggregate open PO quantities
  const openRMMap: Record<string, number> = {}
  for (const po of openRMPos || []) {
    if (po.raw_material_id) {
      openRMMap[po.raw_material_id] = (openRMMap[po.raw_material_id] || 0) + Number(po.quantity_ordered)
    }
  }
  const openSMap: Record<string, number> = {}
  for (const po of openSPos || []) {
    if (po.supply_id) {
      openSMap[po.supply_id] = (openSMap[po.supply_id] || 0) + Number(po.quantity_ordered)
    }
  }

  // Explode demand
  const rmDemand: Record<string, { total: number; earliest: string }> = {}
  const sDemand: Record<string, { total: number; earliest: string }> = {}

  for (const line of orderLines) {
    const qty = Number(line.quantity)
    const reqDate = (line.sales_orders as any).requested_date as string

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

  // Fetch component details
  const rmIds = Object.keys(rmDemand)
  const sIds = Object.keys(sDemand)

  const [{ data: rms }, { data: ss }] = await Promise.all([
    rmIds.length > 0
      ? supabase.from('raw_materials').select('*, suppliers(name)').in('id', rmIds)
      : Promise.resolve({ data: [] }),
    sIds.length > 0
      ? supabase.from('supplies').select('*, suppliers(name)').in('id', sIds)
      : Promise.resolve({ data: [] }),
  ])

  const requirements: MRPRequirement[] = []

  for (const rm of rms || []) {
    const demand = rmDemand[rm.id]
    const stock = Number(rm.current_stock)
    const onOrder = openRMMap[rm.id] || 0
    const netToBuy = Math.max(0, demand.total - stock - onOrder)
    const earliestDate = parseISO(demand.earliest)
    const deadline = addDays(earliestDate, -rm.lead_time_days)
    const daysLeft = differenceInDays(deadline, today)

    requirements.push({
      id: rm.id,
      name: rm.name,
      sku: rm.sku,
      component_type: 'raw_material',
      unit: rm.unit,
      total_needed: demand.total,
      current_stock: stock,
      quantity_on_order: onOrder,
      net_to_buy: netToBuy,
      earliest_required_date: demand.earliest,
      order_deadline: deadline.toISOString().split('T')[0],
      days_until_deadline: daysLeft,
      alert_status: getAlertStatus(daysLeft, netToBuy),
      supplier_id: rm.supplier_id,
      supplier_name: (rm as any).suppliers?.name || null,
      lead_time_days: rm.lead_time_days,
    })
  }

  for (const s of ss || []) {
    const demand = sDemand[s.id]
    const stock = Number(s.current_stock)
    const onOrder = openSMap[s.id] || 0
    const netToBuy = Math.max(0, demand.total - stock - onOrder)
    const earliestDate = parseISO(demand.earliest)
    const deadline = addDays(earliestDate, -s.lead_time_days)
    const daysLeft = differenceInDays(deadline, today)

    requirements.push({
      id: s.id,
      name: s.name,
      sku: s.sku,
      component_type: 'supply',
      unit: s.unit,
      total_needed: demand.total,
      current_stock: stock,
      quantity_on_order: onOrder,
      net_to_buy: netToBuy,
      earliest_required_date: demand.earliest,
      order_deadline: deadline.toISOString().split('T')[0],
      days_until_deadline: daysLeft,
      alert_status: getAlertStatus(daysLeft, netToBuy),
      supplier_id: s.supplier_id,
      supplier_name: (s as any).suppliers?.name || null,
      lead_time_days: s.lead_time_days,
    })
  }

  // Sort by urgency
  const urgencyOrder: Record<AlertStatus, number> = {
    overdue: 0,
    urgent: 1,
    warning: 2,
    ok: 3,
    covered: 4,
  }
  requirements.sort((a, b) => urgencyOrder[a.alert_status] - urgencyOrder[b.alert_status])

  return requirements
}

export async function generateForecast(
  buckets: Array<{ label: string; start: Date; end: Date }>
): Promise<ComponentForecast[]> {
  const allStart = buckets[0].start
  const allEnd = buckets[buckets.length - 1].end

  // Fetch order lines in full range
  const { data: orderLines } = await supabase
    .from('sales_order_lines')
    .select(`
      quantity, product_id,
      sales_orders!inner(order_type, status, requested_date)
    `)
    .gte('sales_orders.requested_date', allStart.toISOString().split('T')[0])
    .lte('sales_orders.requested_date', allEnd.toISOString().split('T')[0])
    .not('sales_orders.status', 'in', '("cancelled","delivered")')

  const productIds = [...new Set((orderLines || []).map((l) => l.product_id))]

  const [{ data: prmRows }, { data: psRows }] = await Promise.all([
    productIds.length > 0
      ? supabase.from('product_raw_materials').select('*, raw_materials(*)').in('product_id', productIds)
      : Promise.resolve({ data: [] }),
    productIds.length > 0
      ? supabase.from('product_supplies').select('*, supplies(*)').in('product_id', productIds)
      : Promise.resolve({ data: [] }),
  ])

  // Fetch incoming POs
  const { data: pos } = await supabase
    .from('purchase_orders')
    .select('*')
    .gte('expected_arrival', allStart.toISOString().split('T')[0])
    .lte('expected_arrival', allEnd.toISOString().split('T')[0])
    .in('status', ['sent', 'confirmed'])

  // Gather unique components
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
    const bucketData: ForecastBucket[] = buckets.map((b) => {
      // Demand from orders in this bucket
      let confirmed = 0
      let forecast = 0
      for (const line of orderLines || []) {
        const reqDate = parseISO((line.sales_orders as any).requested_date)
        if (!isWithinInterval(reqDate, { start: b.start, end: b.end })) continue
        const prm = (prmRows || []).find(
          (p) => p.product_id === line.product_id && p.raw_material_id === rm.id
        )
        if (!prm) continue
        const needed = Number(line.quantity) * Number(prm.quantity_per_unit)
        if ((line.sales_orders as any).order_type === 'confirmed') confirmed += needed
        else forecast += needed
      }

      // Incoming POs
      const incoming = (pos || [])
        .filter(
          (p) =>
            p.component_type === 'raw_material' &&
            p.raw_material_id === rm.id &&
            p.expected_arrival &&
            isWithinInterval(parseISO(p.expected_arrival), { start: b.start, end: b.end })
        )
        .reduce((sum, p) => sum + Number(p.quantity_ordered), 0)

      return {
        label: b.label,
        start: b.start,
        end: b.end,
        confirmed_demand: confirmed,
        forecast_demand: forecast,
        incoming_pos: incoming,
        projected_stock: 0,
        status: 'green',
      }
    })

    // Running projected stock
    let runningStock = Number(rm.current_stock)
    for (const bucket of bucketData) {
      runningStock += bucket.incoming_pos - bucket.confirmed_demand - bucket.forecast_demand
      bucket.projected_stock = runningStock
      bucket.status =
        runningStock < 0 ? 'red' : runningStock < Number(rm.reorder_point || 0) ? 'yellow' : 'green'
    }

    allComponents.push({
      id: rm.id,
      name: rm.name,
      sku: rm.sku,
      component_type: 'raw_material',
      unit: rm.unit,
      current_stock: Number(rm.current_stock),
      buckets: bucketData,
    })
  }

  for (const s of Object.values(sMap)) {
    const bucketData: ForecastBucket[] = buckets.map((b) => {
      let confirmed = 0
      let forecast = 0
      for (const line of orderLines || []) {
        const reqDate = parseISO((line.sales_orders as any).requested_date)
        if (!isWithinInterval(reqDate, { start: b.start, end: b.end })) continue
        const ps = (psRows || []).find(
          (p) => p.product_id === line.product_id && p.supply_id === s.id
        )
        if (!ps) continue
        const needed = Number(line.quantity) * Number(ps.quantity_per_unit)
        if ((line.sales_orders as any).order_type === 'confirmed') confirmed += needed
        else forecast += needed
      }

      const incoming = (pos || [])
        .filter(
          (p) =>
            p.component_type === 'supply' &&
            p.supply_id === s.id &&
            p.expected_arrival &&
            isWithinInterval(parseISO(p.expected_arrival), { start: b.start, end: b.end })
        )
        .reduce((sum, p) => sum + Number(p.quantity_ordered), 0)

      return {
        label: b.label,
        start: b.start,
        end: b.end,
        confirmed_demand: confirmed,
        forecast_demand: forecast,
        incoming_pos: incoming,
        projected_stock: 0,
        status: 'green',
      }
    })

    let runningStock = Number(s.current_stock)
    for (const bucket of bucketData) {
      runningStock += bucket.incoming_pos - bucket.confirmed_demand - bucket.forecast_demand
      bucket.projected_stock = runningStock
      bucket.status =
        runningStock < 0 ? 'red' : runningStock < Number(s.reorder_point || 0) ? 'yellow' : 'green'
    }

    allComponents.push({
      id: s.id,
      name: s.name,
      sku: s.sku,
      component_type: 'supply',
      unit: s.unit,
      current_stock: Number(s.current_stock),
      buckets: bucketData,
    })
  }

  return allComponents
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
      const consumed = qty * Number(prm.quantity_per_unit)
      rmConsumption[prm.raw_material_id] = (rmConsumption[prm.raw_material_id] || 0) + consumed
    }

    for (const ps of psRows || []) {
      if (ps.product_id !== line.product_id) continue
      const consumed = qty * Number(ps.quantity_per_unit)
      sConsumption[ps.supply_id] = (sConsumption[ps.supply_id] || 0) + consumed
    }
  }

  // Create consumption movements and update stocks
  const movements = [
    ...Object.entries(rmConsumption).map(([id, qty]) => ({
      component_type: 'raw_material' as const,
      raw_material_id: id,
      supply_id: null,
      movement_type: 'consumption' as const,
      quantity: -qty,
      reference_type: 'sales_order',
      reference_id: salesOrderId,
      created_by: userId,
    })),
    ...Object.entries(sConsumption).map(([id, qty]) => ({
      component_type: 'supply' as const,
      raw_material_id: null,
      supply_id: id,
      movement_type: 'consumption' as const,
      quantity: -qty,
      reference_type: 'sales_order',
      reference_id: salesOrderId,
      created_by: userId,
    })),
  ]

  await supabase.from('stock_movements').insert(movements)

  // Update raw material stocks
  for (const [id, qty] of Object.entries(rmConsumption)) {
    const { data: rm } = await supabase.from('raw_materials').select('current_stock').eq('id', id).single()
    if (rm) {
      await supabase
        .from('raw_materials')
        .update({ current_stock: Number(rm.current_stock) - qty, updated_at: new Date().toISOString() })
        .eq('id', id)
    }
  }

  // Update supply stocks
  for (const [id, qty] of Object.entries(sConsumption)) {
    const { data: s } = await supabase.from('supplies').select('current_stock').eq('id', id).single()
    if (s) {
      await supabase
        .from('supplies')
        .update({ current_stock: Number(s.current_stock) - qty, updated_at: new Date().toISOString() })
        .eq('id', id)
    }
  }
}
