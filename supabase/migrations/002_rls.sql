-- Row Level Security Policies

ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE raw_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplies ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE finished_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_raw_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_supplies ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_product_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_order_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user role
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS text AS $$
  SELECT role FROM user_roles WHERE user_id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- All authenticated users can read everything
CREATE POLICY "authenticated_read_suppliers" ON suppliers FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_raw_materials" ON raw_materials FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_supplies" ON supplies FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_clients" ON clients FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_products" ON finished_products FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_prm" ON product_raw_materials FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_ps" ON product_supplies FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_cpc" ON client_product_config FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_so" ON sales_orders FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_sol" ON sales_order_lines FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_po" ON purchase_orders FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_sm" ON stock_movements FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "authenticated_read_ur" ON user_roles FOR SELECT USING (auth.role() = 'authenticated');

-- Admin + Planner can insert/update most tables
CREATE POLICY "planner_write_suppliers" ON suppliers FOR INSERT WITH CHECK (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_update_suppliers" ON suppliers FOR UPDATE USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_raw_materials" ON raw_materials FOR INSERT WITH CHECK (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_update_raw_materials" ON raw_materials FOR UPDATE USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_supplies" ON supplies FOR INSERT WITH CHECK (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_update_supplies" ON supplies FOR UPDATE USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_clients" ON clients FOR INSERT WITH CHECK (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_update_clients" ON clients FOR UPDATE USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_products" ON finished_products FOR INSERT WITH CHECK (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_update_products" ON finished_products FOR UPDATE USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_prm" ON product_raw_materials FOR ALL USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_ps" ON product_supplies FOR ALL USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_cpc" ON client_product_config FOR ALL USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_so" ON sales_orders FOR INSERT WITH CHECK (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_update_so" ON sales_orders FOR UPDATE USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_sol" ON sales_order_lines FOR ALL USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_po" ON purchase_orders FOR ALL USING (get_user_role() IN ('admin','planner'));
CREATE POLICY "planner_write_sm" ON stock_movements FOR INSERT WITH CHECK (get_user_role() IN ('admin','planner'));

-- Only admin can delete
CREATE POLICY "admin_delete_suppliers" ON suppliers FOR DELETE USING (get_user_role() = 'admin');
CREATE POLICY "admin_delete_raw_materials" ON raw_materials FOR DELETE USING (get_user_role() = 'admin');
CREATE POLICY "admin_delete_supplies" ON supplies FOR DELETE USING (get_user_role() = 'admin');
CREATE POLICY "admin_delete_clients" ON clients FOR DELETE USING (get_user_role() = 'admin');
CREATE POLICY "admin_delete_products" ON finished_products FOR DELETE USING (get_user_role() = 'admin');
CREATE POLICY "admin_delete_so" ON sales_orders FOR DELETE USING (get_user_role() = 'admin');
CREATE POLICY "admin_delete_po" ON purchase_orders FOR DELETE USING (get_user_role() = 'admin');

-- Admin can manage user roles
CREATE POLICY "admin_manage_roles" ON user_roles FOR ALL USING (get_user_role() = 'admin');
