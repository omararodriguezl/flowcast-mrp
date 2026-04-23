export type Database = {
  public: {
    Tables: {
      suppliers: { Row: Supplier; Insert: Omit<Supplier, 'id' | 'created_at'>; Update: Partial<Omit<Supplier, 'id'>> }
      raw_materials: { Row: RawMaterial; Insert: Omit<RawMaterial, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Omit<RawMaterial, 'id'>> }
      supplies: { Row: Supply; Insert: Omit<Supply, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Omit<Supply, 'id'>> }
      clients: { Row: Client; Insert: Omit<Client, 'id' | 'created_at'>; Update: Partial<Omit<Client, 'id'>> }
      finished_products: { Row: FinishedProduct; Insert: Omit<FinishedProduct, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Omit<FinishedProduct, 'id'>> }
      product_raw_materials: { Row: ProductRawMaterial; Insert: Omit<ProductRawMaterial, 'id'>; Update: Partial<Omit<ProductRawMaterial, 'id'>> }
      product_supplies: { Row: ProductSupply; Insert: Omit<ProductSupply, 'id'>; Update: Partial<Omit<ProductSupply, 'id'>> }
      client_product_config: { Row: ClientProductConfig; Insert: Omit<ClientProductConfig, 'id'>; Update: Partial<Omit<ClientProductConfig, 'id'>> }
      sales_orders: { Row: SalesOrder; Insert: Omit<SalesOrder, 'id' | 'created_at' | 'updated_at'>; Update: Partial<Omit<SalesOrder, 'id'>> }
      sales_order_lines: { Row: SalesOrderLine; Insert: Omit<SalesOrderLine, 'id'>; Update: Partial<Omit<SalesOrderLine, 'id'>> }
      purchase_orders: { Row: PurchaseOrder; Insert: Omit<PurchaseOrder, 'id' | 'created_at'>; Update: Partial<Omit<PurchaseOrder, 'id'>> }
      stock_movements: { Row: StockMovement; Insert: Omit<StockMovement, 'id' | 'created_at'>; Update: Partial<Omit<StockMovement, 'id'>> }
      user_roles: { Row: UserRole; Insert: UserRole; Update: Partial<UserRole> }
    }
  }
}

export interface Supplier {
  id: string
  name: string
  contact_name: string | null
  email: string | null
  phone: string | null
  country: string | null
  notes: string | null
  is_active: boolean
  created_at: string
}

export interface RawMaterial {
  id: string
  name: string
  sku: string
  description: string | null
  unit: string
  unit_cost: number | null
  current_stock: number
  reorder_point: number | null
  lead_time_days: number
  supplier_id: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Supply {
  id: string
  name: string
  sku: string
  description: string | null
  unit: string
  unit_cost: number | null
  current_stock: number
  reorder_point: number | null
  lead_time_days: number
  supplier_id: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Client {
  id: string
  name: string
  contact_name: string | null
  email: string | null
  phone: string | null
  country: string | null
  notes: string | null
  is_active: boolean
  created_at: string
}

export interface FinishedProduct {
  id: string
  name: string
  sku: string
  description: string | null
  units_per_box: number
  unit_cost: number | null
  use_manual_cost: boolean
  sale_price: number | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ProductRawMaterial {
  id: string
  product_id: string
  raw_material_id: string
  quantity_per_unit: number
  notes: string | null
}

export interface ProductSupply {
  id: string
  product_id: string
  supply_id: string
  quantity_per_unit: number
  notes: string | null
}

export interface ClientProductConfig {
  id: string
  client_id: string
  product_id: string
  moq: number
  dias_cartera: number
  sale_price_override: number | null
  is_active: boolean
  notes: string | null
}

export interface SalesOrder {
  id: string
  order_number: string
  client_id: string
  order_type: 'confirmed' | 'forecast'
  status: 'draft' | 'confirmed' | 'in_production' | 'shipped' | 'delivered' | 'cancelled'
  requested_date: string
  notes: string | null
  created_at: string
  updated_at: string
}

export interface SalesOrderLine {
  id: string
  sales_order_id: string
  product_id: string
  quantity: number
  unit_price: number | null
  notes: string | null
}

export interface PurchaseOrder {
  id: string
  po_number: string
  component_type: 'raw_material' | 'supply'
  raw_material_id: string | null
  supply_id: string | null
  supplier_id: string | null
  quantity_ordered: number
  unit_cost: number | null
  total_cost: number | null
  order_date: string | null
  expected_arrival: string | null
  status: 'suggested' | 'draft' | 'sent' | 'confirmed' | 'received' | 'cancelled'
  notes: string | null
  created_at: string
}

export interface StockMovement {
  id: string
  component_type: 'raw_material' | 'supply'
  raw_material_id: string | null
  supply_id: string | null
  movement_type: 'receipt' | 'consumption' | 'adjustment' | 'return'
  quantity: number
  reference_type: string | null
  reference_id: string | null
  notes: string | null
  created_at: string
  created_by: string | null
}

export interface UserRole {
  user_id: string
  role: 'admin' | 'planner' | 'viewer'
  created_at: string
}
