ALTER TABLE customers ADD COLUMN IF NOT EXISTS whatsapp_opt_in boolean NOT NULL DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded_total numeric(14,2) NOT NULL DEFAULT 0;
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS opening_balance numeric(14,2) NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS supplier_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 supplier_id uuid NOT NULL REFERENCES suppliers(id), purchase_id uuid REFERENCES purchases(id), amount numeric(14,2) NOT NULL CHECK(amount>0),
 method text, reference text, note text, paid_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES users(id),
 UNIQUE(business_id,reference)
);
CREATE TABLE IF NOT EXISTS order_refunds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 order_id uuid NOT NULL REFERENCES orders(id), amount numeric(14,2) NOT NULL CHECK(amount>0), reason text NOT NULL,
 method text, reference text, created_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS campaign_deliveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
 customer_id uuid REFERENCES customers(id), recipient text NOT NULL, status text NOT NULL DEFAULT 'queued',
 provider_message_id text, error text, sent_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(campaign_id,recipient)
);
CREATE INDEX IF NOT EXISTS campaigns_due_idx ON campaigns(status,scheduled_at);
CREATE INDEX IF NOT EXISTS supplier_payments_supplier_idx ON supplier_payments(business_id,supplier_id,paid_at DESC);
CREATE INDEX IF NOT EXISTS refunds_order_idx ON order_refunds(order_id,created_at DESC);

CREATE TABLE IF NOT EXISTS automation_runs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), automation_id uuid NOT NULL REFERENCES automations(id) ON DELETE CASCADE,
 run_key text NOT NULL, status text NOT NULL, result jsonb NOT NULL DEFAULT '{}'::jsonb, ran_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(automation_id,run_key)
);
