-- FlowCast MRP - Seed Data
-- Run AFTER migrations

-- Suppliers
INSERT INTO suppliers (id, name, contact_name, email, phone, country, notes) VALUES
  ('11111111-0000-0000-0000-000000000001', 'ChemCorp', 'John Smith', 'jsmith@chemcorp.com', '+1-555-0100', 'USA', 'Primary API supplier'),
  ('11111111-0000-0000-0000-000000000002', 'PackCo', 'Maria Garcia', 'mgarcia@packco.com', '+1-555-0200', 'Mexico', 'Packaging supplier'),
  ('11111111-0000-0000-0000-000000000003', 'LabelPrint', 'David Chen', 'dchen@labelprint.com', '+1-555-0300', 'USA', 'Label printing');

-- Raw Materials
INSERT INTO raw_materials (id, name, sku, description, unit, unit_cost, current_stock, reorder_point, lead_time_days, supplier_id) VALUES
  ('22222222-0000-0000-0000-000000000001', 'Ibuprofen API', 'API-IBU-500', 'Ibuprofen active pharmaceutical ingredient', 'g', 0.045, 15000, 20000, 21, '11111111-0000-0000-0000-000000000001'),
  ('22222222-0000-0000-0000-000000000002', 'Acetaminophen API', 'API-ACETA-500', 'Acetaminophen active pharmaceutical ingredient', 'g', 0.032, 25000, 15000, 18, '11111111-0000-0000-0000-000000000001'),
  ('22222222-0000-0000-0000-000000000003', 'Omeprazole API', 'API-OMEP-20', 'Omeprazole active pharmaceutical ingredient', 'mg', 0.28, 8000, 10000, 25, '11111111-0000-0000-0000-000000000001');

-- Supplies
INSERT INTO supplies (id, name, sku, description, unit, unit_cost, current_stock, reorder_point, lead_time_days, supplier_id) VALUES
  ('33333333-0000-0000-0000-000000000001', 'Frasco HDPE 100cc', 'PKG-FRASCO-100', 'HDPE bottle 100cc white', 'pcs', 0.18, 800, 5000, 30, '11111111-0000-0000-0000-000000000002'),
  ('33333333-0000-0000-0000-000000000002', 'Tapa CRC Blanca', 'PKG-TAPA-CRC', 'Child-resistant cap white', 'pcs', 0.06, 12000, 5000, 12, '11111111-0000-0000-0000-000000000002'),
  ('33333333-0000-0000-0000-000000000003', 'Etiqueta Cliente A IBU', 'LBL-A-IBU-100', 'Label for Client A Ibuprofen 100ct', 'pcs', 0.12, 4000, 2000, 14, '11111111-0000-0000-0000-000000000003'),
  ('33333333-0000-0000-0000-000000000004', 'Etiqueta Cliente B IBU', 'LBL-B-IBU-100', 'Label for Client B Ibuprofen 100ct', 'pcs', 0.12, 1500, 2000, 14, '11111111-0000-0000-0000-000000000003'),
  ('33333333-0000-0000-0000-000000000005', 'Blister PVC/Alu', 'PKG-BLISTER-10', 'PVC/Aluminum blister 10 cavity', 'pcs', 0.22, 3000, 2000, 20, '11111111-0000-0000-0000-000000000002'),
  ('33333333-0000-0000-0000-000000000006', 'Etiqueta Cliente A ACETA', 'LBL-A-ACETA-100', 'Label for Client A Acetaminophen 100ct', 'pcs', 0.12, 3000, 2000, 14, '11111111-0000-0000-0000-000000000003');

-- Finished Products
INSERT INTO finished_products (id, name, sku, description, units_per_box, sale_price) VALUES
  ('44444444-0000-0000-0000-000000000001', 'IBU 500mg 100ct - Cliente A', 'FP-IBU-A-100', 'Ibuprofen 500mg 100ct bottles for Client A', 12, 8.50),
  ('44444444-0000-0000-0000-000000000002', 'IBU 500mg 100ct - Cliente B', 'FP-IBU-B-100', 'Ibuprofen 500mg 100ct bottles for Client B', 12, 8.00),
  ('44444444-0000-0000-0000-000000000003', 'ACETA 500mg 100ct - Cliente A', 'FP-ACETA-A-100', 'Acetaminophen 500mg 100ct bottles for Client A', 12, 7.50);

-- Product Raw Materials (formula)
-- IBU-A: 50g API per unit
INSERT INTO product_raw_materials (product_id, raw_material_id, quantity_per_unit) VALUES
  ('44444444-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001', 50),
  ('44444444-0000-0000-0000-000000000002', '22222222-0000-0000-0000-000000000001', 50),
  ('44444444-0000-0000-0000-000000000003', '22222222-0000-0000-0000-000000000002', 50);

-- Product Supplies
INSERT INTO product_supplies (product_id, supply_id, quantity_per_unit) VALUES
  -- IBU-A: frasco + tapa + etiqueta-A
  ('44444444-0000-0000-0000-000000000001', '33333333-0000-0000-0000-000000000001', 1),
  ('44444444-0000-0000-0000-000000000001', '33333333-0000-0000-0000-000000000002', 1),
  ('44444444-0000-0000-0000-000000000001', '33333333-0000-0000-0000-000000000003', 1),
  -- IBU-B: frasco + tapa + etiqueta-B
  ('44444444-0000-0000-0000-000000000002', '33333333-0000-0000-0000-000000000001', 1),
  ('44444444-0000-0000-0000-000000000002', '33333333-0000-0000-0000-000000000002', 1),
  ('44444444-0000-0000-0000-000000000002', '33333333-0000-0000-0000-000000000004', 1),
  -- ACETA-A: frasco + tapa + etiqueta-A-aceta
  ('44444444-0000-0000-0000-000000000003', '33333333-0000-0000-0000-000000000001', 1),
  ('44444444-0000-0000-0000-000000000003', '33333333-0000-0000-0000-000000000002', 1),
  ('44444444-0000-0000-0000-000000000003', '33333333-0000-0000-0000-000000000006', 1);

-- Clients
INSERT INTO clients (id, name, contact_name, email, phone, country) VALUES
  ('55555555-0000-0000-0000-000000000001', 'Cliente A', 'Ana Lopez', 'alopez@clientea.com', '+1-555-1001', 'USA'),
  ('55555555-0000-0000-0000-000000000002', 'Cliente B', 'Bob Johnson', 'bjohnson@clienteb.com', '+1-555-1002', 'Canada');

-- Client Product Config
INSERT INTO client_product_config (client_id, product_id, moq, dias_cartera, sale_price_override) VALUES
  -- Cliente A: MOQ 1000, 90 days cartera
  ('55555555-0000-0000-0000-000000000001', '44444444-0000-0000-0000-000000000001', 1000, 90, 8.50),
  ('55555555-0000-0000-0000-000000000001', '44444444-0000-0000-0000-000000000003', 1000, 90, 7.50),
  -- Cliente B: MOQ 500, 60 days cartera
  ('55555555-0000-0000-0000-000000000002', '44444444-0000-0000-0000-000000000002', 500, 60, 8.00);

-- Sales Orders (generating MRP alerts)
-- Order 1: Cliente A, confirmed, requested in ~15 days (urgent for frascos!)
INSERT INTO sales_orders (id, order_number, client_id, order_type, status, requested_date, notes) VALUES
  ('66666666-0000-0000-0000-000000000001', 'SO-2026-001', '55555555-0000-0000-0000-000000000001', 'confirmed', 'confirmed',
   (CURRENT_DATE + INTERVAL '15 days')::date, 'Urgent order - fast delivery'),
  ('66666666-0000-0000-0000-000000000002', 'SO-2026-002', '55555555-0000-0000-0000-000000000002', 'confirmed', 'confirmed',
   (CURRENT_DATE + INTERVAL '25 days')::date, 'Standard order'),
  ('66666666-0000-0000-0000-000000000003', 'SO-2026-003', '55555555-0000-0000-0000-000000000001', 'forecast', 'draft',
   (CURRENT_DATE + INTERVAL '60 days')::date, 'Q3 forecast');

-- Sales Order Lines
INSERT INTO sales_order_lines (sales_order_id, product_id, quantity, unit_price) VALUES
  -- SO-001: 2000 units IBU-A (needs 100kg API + 2000 frascos + tapas + etiquetas)
  ('66666666-0000-0000-0000-000000000001', '44444444-0000-0000-0000-000000000001', 2000, 8.50),
  -- SO-002: 1500 units IBU-B (needs 75kg API + 1500 frascos - frasco OVERDUE!)
  ('66666666-0000-0000-0000-000000000002', '44444444-0000-0000-0000-000000000002', 1500, 8.00),
  -- SO-003: 3000 units IBU-A + 1500 ACETA-A
  ('66666666-0000-0000-0000-000000000003', '44444444-0000-0000-0000-000000000001', 3000, 8.50),
  ('66666666-0000-0000-0000-000000000003', '44444444-0000-0000-0000-000000000003', 1500, 7.50);
