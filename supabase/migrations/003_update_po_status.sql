-- Update purchase_orders status to 3-step flow: pending_for_approval → approved → confirmed

ALTER TABLE purchase_orders
  DROP CONSTRAINT IF EXISTS purchase_orders_status_check;

-- Migrate existing rows
UPDATE purchase_orders SET status = 'pending_for_approval' WHERE status IN ('suggested', 'draft');
UPDATE purchase_orders SET status = 'approved'             WHERE status = 'sent';
UPDATE purchase_orders SET status = 'confirmed'            WHERE status = 'received';

ALTER TABLE purchase_orders
  ADD CONSTRAINT purchase_orders_status_check
  CHECK (status IN ('pending_for_approval', 'approved', 'confirmed', 'cancelled'));
