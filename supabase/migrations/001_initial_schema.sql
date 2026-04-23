-- FlowCast MRP - Initial Schema
-- Run in Supabase SQL Editor

CREATE TABLE suppliers (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  contact_name  text,
  email         text,
  phone         text,
  country       text,
  notes         text,
  is_active     boolean DEFAULT true,
  created_at    timestamptz DEFAULT now()
);

CREATE TABLE raw_materials (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  sku             text UNIQUE NOT NULL,
  description     text,
  unit            text NOT NULL,
  unit_cost       decimal(14,6),
  current_stock   decimal(14,4) DEFAULT 0,
  reorder_point   decimal(14,4),
  lead_time_days  integer NOT NULL DEFAULT 30,
  supplier_id     uuid REFERENCES suppliers(id),
  notes           text,
  is_active       boolean DEFAULT true,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

CREATE TABLE supplies (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  sku             text UNIQUE NOT NULL,
  description     text,
  unit            text NOT NULL DEFAULT 'pcs',
  unit_cost       decimal(14,6),
  current_stock   decimal(14,4) DEFAULT 0,
  reorder_point   decimal(14,4),
  lead_time_days  integer NOT NULL DEFAULT 15,
  supplier_id     uuid REFERENCES suppliers(id),
  notes           text,
  is_active       boolean DEFAULT true,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

CREATE TABLE clients (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  contact_name  text,
  email         text,
  phone         text,
  country       text,
  notes         text,
  is_active     boolean DEFAULT true,
  created_at    timestamptz DEFAULT now()
);

CREATE TABLE finished_products (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  sku             text UNIQUE NOT NULL,
  description     text,
  units_per_box   integer NOT NULL DEFAULT 1,
  unit_cost       decimal(14,4),
  use_manual_cost boolean DEFAULT false,
  sale_price      decimal(14,4),
  notes           text,
  is_active       boolean DEFAULT true,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

CREATE TABLE product_raw_materials (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id          uuid NOT NULL REFERENCES finished_products(id) ON DELETE CASCADE,
  raw_material_id     uuid NOT NULL REFERENCES raw_materials(id),
  quantity_per_unit   decimal(14,6) NOT NULL,
  notes               text,
  UNIQUE(product_id, raw_material_id)
);

CREATE TABLE product_supplies (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id          uuid NOT NULL REFERENCES finished_products(id) ON DELETE CASCADE,
  supply_id           uuid NOT NULL REFERENCES supplies(id),
  quantity_per_unit   decimal(14,6) NOT NULL DEFAULT 1,
  notes               text,
  UNIQUE(product_id, supply_id)
);

CREATE TABLE client_product_config (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id               uuid NOT NULL REFERENCES clients(id),
  product_id              uuid NOT NULL REFERENCES finished_products(id),
  moq                     integer NOT NULL DEFAULT 1,
  dias_cartera            integer NOT NULL DEFAULT 30,
  sale_price_override     decimal(14,4),
  is_active               boolean DEFAULT true,
  notes                   text,
  UNIQUE(client_id, product_id)
);

CREATE TABLE sales_orders (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number    text UNIQUE NOT NULL,
  client_id       uuid NOT NULL REFERENCES clients(id),
  order_type      text NOT NULL CHECK (order_type IN ('confirmed','forecast')),
  status          text NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft','confirmed','in_production','shipped','delivered','cancelled')),
  requested_date  date NOT NULL,
  notes           text,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

CREATE TABLE sales_order_lines (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_id  uuid NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  product_id      uuid NOT NULL REFERENCES finished_products(id),
  quantity        decimal(14,4) NOT NULL,
  unit_price      decimal(14,4),
  notes           text
);

CREATE TABLE purchase_orders (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number         text UNIQUE NOT NULL,
  component_type    text NOT NULL CHECK (component_type IN ('raw_material','supply')),
  raw_material_id   uuid REFERENCES raw_materials(id),
  supply_id         uuid REFERENCES supplies(id),
  supplier_id       uuid REFERENCES suppliers(id),
  quantity_ordered  decimal(14,4) NOT NULL,
  unit_cost         decimal(14,6),
  total_cost        decimal(14,4),
  order_date        date,
  expected_arrival  date,
  status            text NOT NULL DEFAULT 'suggested'
                    CHECK (status IN ('suggested','draft','sent','confirmed','received','cancelled')),
  notes             text,
  created_at        timestamptz DEFAULT now()
);

CREATE TABLE stock_movements (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  component_type  text NOT NULL CHECK (component_type IN ('raw_material','supply')),
  raw_material_id uuid REFERENCES raw_materials(id),
  supply_id       uuid REFERENCES supplies(id),
  movement_type   text NOT NULL CHECK (movement_type IN ('receipt','consumption','adjustment','return')),
  quantity        decimal(14,4) NOT NULL,
  reference_type  text,
  reference_id    uuid,
  notes           text,
  created_at      timestamptz DEFAULT now(),
  created_by      uuid REFERENCES auth.users(id)
);

CREATE TABLE user_roles (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id),
  role       text NOT NULL CHECK (role IN ('admin','planner','viewer')),
  created_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX idx_sales_orders_requested_date ON sales_orders(requested_date);
CREATE INDEX idx_sales_orders_status ON sales_orders(status);
CREATE INDEX idx_sales_orders_client ON sales_orders(client_id);
CREATE INDEX idx_sales_order_lines_order ON sales_order_lines(sales_order_id);
CREATE INDEX idx_sales_order_lines_product ON sales_order_lines(product_id);
CREATE INDEX idx_purchase_orders_status ON purchase_orders(status);
CREATE INDEX idx_stock_movements_component ON stock_movements(component_type, raw_material_id, supply_id);
CREATE INDEX idx_stock_movements_created ON stock_movements(created_at);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER raw_materials_updated_at BEFORE UPDATE ON raw_materials FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER supplies_updated_at BEFORE UPDATE ON supplies FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER finished_products_updated_at BEFORE UPDATE ON finished_products FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER sales_orders_updated_at BEFORE UPDATE ON sales_orders FOR EACH ROW EXECUTE FUNCTION update_updated_at();
