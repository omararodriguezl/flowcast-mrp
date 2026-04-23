import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { toast } from '../components/ui/Toast'
import { getSuggestedPOs } from '../services/mrpEngine'
import type { RawMaterial, Supply, Client, FinishedProduct, SalesOrder, PurchaseOrder, Supplier, StockMovement } from '../types/database'

// ─── Suppliers ───────────────────────────────────────────────────────────────
export function useSuppliers() {
  return useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => {
      const { data, error } = await supabase.from('suppliers').select('*').eq('is_active', true).order('name')
      if (error) throw error
      return data as Supplier[]
    },
  })
}

export function useUpsertSupplier() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (supplier: Partial<Supplier> & { id?: string }) => {
      if (supplier.id) {
        const { error } = await supabase.from('suppliers').update(supplier).eq('id', supplier.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('suppliers').insert(supplier as any)
        if (error) throw error
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['suppliers'] }); toast.success('Supplier saved') },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useDeleteSupplier() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('suppliers').update({ is_active: false }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['suppliers'] }); toast.success('Supplier removed') },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ─── Raw Materials ────────────────────────────────────────────────────────────
export function useRawMaterials() {
  return useQuery({
    queryKey: ['raw_materials'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('raw_materials').select('*, suppliers(name)').eq('is_active', true).order('name')
      if (error) throw error
      return data as (RawMaterial & { suppliers: { name: string } | null })[]
    },
  })
}

export function useUpsertRawMaterial() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (rm: Partial<RawMaterial> & { id?: string }) => {
      if (rm.id) {
        const { id, ...rest } = rm
        const { error } = await supabase.from('raw_materials').update({ ...rest, updated_at: new Date().toISOString() }).eq('id', id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('raw_materials').insert(rm as any)
        if (error) throw error
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['raw_materials'] }); toast.success('Raw material saved') },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useDeleteRawMaterial() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('raw_materials').update({ is_active: false }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['raw_materials'] }); toast.success('Raw material removed') },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ─── Supplies ─────────────────────────────────────────────────────────────────
export function useSupplies() {
  return useQuery({
    queryKey: ['supplies'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('supplies').select('*, suppliers(name)').eq('is_active', true).order('name')
      if (error) throw error
      return data as (Supply & { suppliers: { name: string } | null })[]
    },
  })
}

export function useUpsertSupply() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (s: Partial<Supply> & { id?: string }) => {
      if (s.id) {
        const { id, ...rest } = s
        const { error } = await supabase.from('supplies').update({ ...rest, updated_at: new Date().toISOString() }).eq('id', id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('supplies').insert(s as any)
        if (error) throw error
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['supplies'] }); toast.success('Supply saved') },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useDeleteSupply() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('supplies').update({ is_active: false }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['supplies'] }); toast.success('Supply removed') },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ─── Clients ──────────────────────────────────────────────────────────────────
export function useClients() {
  return useQuery({
    queryKey: ['clients'],
    queryFn: async () => {
      const { data, error } = await supabase.from('clients').select('*').eq('is_active', true).order('name')
      if (error) throw error
      return data as Client[]
    },
  })
}

export function useUpsertClient() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (c: Partial<Client> & { id?: string }) => {
      if (c.id) {
        const { error } = await supabase.from('clients').update(c).eq('id', c.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('clients').insert(c as any)
        if (error) throw error
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['clients'] }); toast.success('Client saved') },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useDeleteClient() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('clients').update({ is_active: false }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['clients'] }); toast.success('Client removed') },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ─── Finished Products ────────────────────────────────────────────────────────
export function useProducts() {
  return useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const { data, error } = await supabase.from('finished_products').select('*').eq('is_active', true).order('name')
      if (error) throw error
      return data as FinishedProduct[]
    },
  })
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: ['products', id],
    queryFn: async () => {
      const [{ data: p }, { data: prm }, { data: ps }] = await Promise.all([
        supabase.from('finished_products').select('*').eq('id', id).single(),
        supabase.from('product_raw_materials').select('*, raw_materials(id,name,sku,unit,unit_cost)').eq('product_id', id),
        supabase.from('product_supplies').select('*, supplies(id,name,sku,unit,unit_cost)').eq('product_id', id),
      ])
      return { product: p as FinishedProduct, rawMaterials: prm || [], supplies: ps || [] }
    },
    enabled: !!id,
  })
}

export function useUpsertProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (p: Partial<FinishedProduct> & { id?: string }) => {
      if (p.id) {
        const { id, ...rest } = p
        const { error } = await supabase.from('finished_products').update({ ...rest, updated_at: new Date().toISOString() }).eq('id', id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('finished_products').insert(p as any)
        if (error) throw error
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); toast.success('Product saved') },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ─── Sales Orders ─────────────────────────────────────────────────────────────
export function useSalesOrders() {
  return useQuery({
    queryKey: ['sales_orders'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_orders')
        .select('*, clients(name), sales_order_lines(id, quantity, product_id, finished_products(name,sku))')
        .not('status', 'in', '("cancelled","delivered")')
        .order('requested_date')
      if (error) throw error
      return data
    },
  })
}

export function useSalesOrdersAll() {
  return useQuery({
    queryKey: ['sales_orders_all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_orders')
        .select('*, clients(name), sales_order_lines(id, quantity, product_id, unit_price, finished_products(name,sku))')
        .order('created_at', { ascending: false })
        .limit(200)
      if (error) throw error
      return data
    },
  })
}

export function useCreateSalesOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      order,
      lines,
    }: {
      order: Partial<SalesOrder>
      lines: Array<{ product_id: string; quantity: number; unit_price?: number }>
    }) => {
      const { data: so, error } = await supabase
        .from('sales_orders')
        .insert(order as any)
        .select()
        .single()
      if (error) throw error
      const { error: le } = await supabase
        .from('sales_order_lines')
        .insert(lines.map((l) => ({ ...l, sales_order_id: so.id })))
      if (le) throw le
      return so
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sales_orders'] })
      qc.invalidateQueries({ queryKey: ['sales_orders_all'] })
      qc.invalidateQueries({ queryKey: ['forecast'] })
      toast.success('Order created')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useUpdateOrderStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: SalesOrder['status'] }) => {
      const { error } = await supabase
        .from('sales_orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sales_orders'] })
      qc.invalidateQueries({ queryKey: ['sales_orders_all'] })
      qc.invalidateQueries({ queryKey: ['forecast'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ─── Purchase Orders ──────────────────────────────────────────────────────────
export function usePurchaseOrders() {
  return useQuery({
    queryKey: ['purchase_orders'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('purchase_orders')
        .select('*, suppliers(name), raw_materials(name,sku,unit), supplies(name,sku,unit)')
        .not('status', 'eq', 'cancelled')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as (PurchaseOrder & { suppliers: any; raw_materials: any; supplies: any })[]
    },
  })
}

export function useUpsertPurchaseOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (po: Partial<PurchaseOrder> & { id?: string }) => {
      if (po.id) {
        const { id, ...rest } = po
        const { error } = await supabase.from('purchase_orders').update(rest).eq('id', id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('purchase_orders').insert(po as any)
        if (error) throw error
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchase_orders'] })
      qc.invalidateQueries({ queryKey: ['forecast'] })
      qc.invalidateQueries({ queryKey: ['suggested_pos'] })
      toast.success('Purchase order saved')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useSuggestedPOs() {
  return useQuery({
    queryKey: ['suggested_pos'],
    queryFn: getSuggestedPOs,
    staleTime: 5 * 60 * 1000,
  })
}

// ─── Stock Movements ──────────────────────────────────────────────────────────
export function useStockMovements(componentType?: 'raw_material' | 'supply', componentId?: string) {
  return useQuery({
    queryKey: ['stock_movements', componentType, componentId],
    queryFn: async () => {
      let q = supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(200)
      if (componentType) q = q.eq('component_type', componentType)
      if (componentId && componentType === 'raw_material') q = q.eq('raw_material_id', componentId)
      if (componentId && componentType === 'supply') q = q.eq('supply_id', componentId)
      const { data, error } = await q
      if (error) throw error
      return data as StockMovement[]
    },
  })
}

export function useCreateStockMovement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (movement: Omit<StockMovement, 'id' | 'created_at'>) => {
      const { error } = await supabase.from('stock_movements').insert(movement as any)
      if (error) throw error
      // Update the component stock
      if (movement.component_type === 'raw_material' && movement.raw_material_id) {
        const { data: rm } = await supabase.from('raw_materials').select('current_stock').eq('id', movement.raw_material_id).single()
        if (rm) {
          await supabase.from('raw_materials').update({ current_stock: Number(rm.current_stock) + movement.quantity, updated_at: new Date().toISOString() }).eq('id', movement.raw_material_id)
        }
      } else if (movement.component_type === 'supply' && movement.supply_id) {
        const { data: s } = await supabase.from('supplies').select('current_stock').eq('id', movement.supply_id).single()
        if (s) {
          await supabase.from('supplies').update({ current_stock: Number(s.current_stock) + movement.quantity, updated_at: new Date().toISOString() }).eq('id', movement.supply_id)
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stock_movements'] })
      qc.invalidateQueries({ queryKey: ['raw_materials'] })
      qc.invalidateQueries({ queryKey: ['supplies'] })
      toast.success('Movement recorded')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

// ─── Client Product Config ────────────────────────────────────────────────────
export function useClientProductConfigs(clientId: string) {
  return useQuery({
    queryKey: ['client_product_config', clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('client_product_config')
        .select('*, finished_products(name,sku)')
        .eq('client_id', clientId)
      if (error) throw error
      return data
    },
    enabled: !!clientId,
  })
}

export function useUpsertClientProductConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (config: any) => {
      const { error } = await supabase.from('client_product_config').upsert(config, { onConflict: 'client_id,product_id' })
      if (error) throw error
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['client_product_config', vars.client_id] })
      qc.invalidateQueries({ queryKey: ['client_product_config_all'] })
      qc.invalidateQueries({ queryKey: ['product_configs', vars.product_id] })
      toast.success('Config saved')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useProductConfigs(productId: string) {
  return useQuery({
    queryKey: ['product_configs', productId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('client_product_config')
        .select('*, clients(name)')
        .eq('product_id', productId)
      if (error) throw error
      return data
    },
    enabled: !!productId,
  })
}

export function useDeleteClientProductConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ clientId, productId }: { clientId: string; productId: string }) => {
      const { error } = await supabase
        .from('client_product_config')
        .delete()
        .eq('client_id', clientId)
        .eq('product_id', productId)
      if (error) throw error
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['product_configs', vars.productId] })
      qc.invalidateQueries({ queryKey: ['client_product_config', vars.clientId] })
      qc.invalidateQueries({ queryKey: ['client_product_config_all'] })
      toast.success('Client binding removed')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useAllClientProductConfigs() {
  return useQuery({
    queryKey: ['client_product_config_all'],
    queryFn: async () => {
      const { data, error } = await supabase.from('client_product_config').select('client_id, product_id')
      if (error) throw error
      return data as { client_id: string; product_id: string }[]
    },
  })
}

export function useConvertForecastToConfirmed() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('sales_orders')
        .update({ order_type: 'confirmed', status: 'confirmed', updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sales_orders'] })
      qc.invalidateQueries({ queryKey: ['sales_orders_all'] })
      qc.invalidateQueries({ queryKey: ['forecast'] })
      toast.success('Forecast converted to confirmed order')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}
