CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL UNIQUE, full_name text NOT NULL,
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'owner' CHECK(role IN ('platform_admin','owner','manager','salesperson','cashier','staff')),
 email_verified_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), disabled_at timestamptz
);
CREATE TABLE IF NOT EXISTS businesses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_user_id uuid NOT NULL REFERENCES users(id), name text NOT NULL,
 category text NOT NULL DEFAULT 'other', phone text, email text, address text, currency text NOT NULL DEFAULT 'MWK',
 timezone text NOT NULL DEFAULT 'Africa/Blantyre', logo_url text, settings jsonb NOT NULL DEFAULT '{}'::jsonb,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','suspended','banned')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS business_members (
 business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 role text NOT NULL CHECK(role IN ('owner','manager','salesperson','cashier','staff')),
 permissions jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(business_id,user_id)
);
CREATE TABLE IF NOT EXISTS subscription_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, price_mwk integer NOT NULL CHECK(price_mwk>=0), duration_days integer NOT NULL DEFAULT 30,
 features jsonb NOT NULL DEFAULT '[]'::jsonb, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO subscription_plans(name,price_mwk,duration_days,features) SELECT 'Business',5000,30,'["Business management modules","WhatsApp companion when connected","Reports and exports"]'::jsonb WHERE NOT EXISTS(SELECT 1 FROM subscription_plans);
CREATE TABLE IF NOT EXISTS subscriptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), plan_id uuid NOT NULL REFERENCES subscription_plans(id),
 status text NOT NULL DEFAULT 'inactive' CHECK(status IN ('inactive','pending','active','expired','suspended')),
 starts_at timestamptz, expires_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscriptions_business_idx ON subscriptions(business_id,created_at DESC);
CREATE TABLE IF NOT EXISTS payment_submissions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), subscription_id uuid REFERENCES subscriptions(id),
 method text NOT NULL CHECK(method IN ('airtel_money','tnm_mpamba')), reference text NOT NULL, payer_phone text NOT NULL,
 amount_mwk integer NOT NULL CHECK(amount_mwk>0), note text, receipt_path text,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','flagged')),
 reviewed_by uuid REFERENCES users(id), reviewed_at timestamptz, rejection_reason text,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(method,reference)
);
CREATE UNIQUE INDEX IF NOT EXISTS payment_reference_global_unique ON payment_submissions(lower(reference));
CREATE TABLE IF NOT EXISTS customers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 name text NOT NULL, phone text, email text, location text, category text, notes text, archived_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customers_search_idx ON customers(business_id,name,phone);
CREATE TABLE IF NOT EXISTS products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 name text NOT NULL, sku text, kind text NOT NULL DEFAULT 'product' CHECK(kind IN ('product','service')),
 category text, description text, selling_price numeric(14,2) NOT NULL DEFAULT 0, cost_price numeric(14,2) NOT NULL DEFAULT 0,
 stock_quantity numeric(14,3) NOT NULL DEFAULT 0, low_stock_threshold numeric(14,3) NOT NULL DEFAULT 0,
 track_inventory boolean NOT NULL DEFAULT true, active boolean NOT NULL DEFAULT true, metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,sku)
);
CREATE TABLE IF NOT EXISTS suppliers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 name text NOT NULL, phone text, email text, address text, notes text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 customer_id uuid REFERENCES customers(id), order_number bigserial, status text NOT NULL DEFAULT 'pending', payment_status text NOT NULL DEFAULT 'unpaid',
 subtotal numeric(14,2) NOT NULL DEFAULT 0, discount numeric(14,2) NOT NULL DEFAULT 0, total numeric(14,2) NOT NULL DEFAULT 0,
 notes text, source text NOT NULL DEFAULT 'website', request_key text, completed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS orders_request_key_unique ON orders(business_id,request_key) WHERE request_key IS NOT NULL;
CREATE TABLE IF NOT EXISTS order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 product_id uuid REFERENCES products(id), description text NOT NULL, quantity numeric(14,3) NOT NULL CHECK(quantity>0), unit_price numeric(14,2) NOT NULL CHECK(unit_price>=0), line_total numeric(14,2) NOT NULL
);
CREATE TABLE IF NOT EXISTS inventory_movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 product_id uuid NOT NULL REFERENCES products(id), order_id uuid REFERENCES orders(id), movement_type text NOT NULL,
 quantity numeric(14,3) NOT NULL, note text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS financial_transactions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 customer_id uuid REFERENCES customers(id), order_id uuid REFERENCES orders(id), type text NOT NULL CHECK(type IN ('income','expense','payment','refund')),
 amount numeric(14,2) NOT NULL CHECK(amount>0), method text, reference text, description text, received_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid REFERENCES users(id), UNIQUE(business_id,reference)
);
CREATE TABLE IF NOT EXISTS bookings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 customer_id uuid REFERENCES customers(id), staff_user_id uuid REFERENCES users(id), service_name text NOT NULL,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, status text NOT NULL DEFAULT 'pending', deposit numeric(14,2) NOT NULL DEFAULT 0,
 balance numeric(14,2) NOT NULL DEFAULT 0, notes text, created_at timestamptz NOT NULL DEFAULT now(), CHECK(ends_at>starts_at)
);
CREATE INDEX IF NOT EXISTS bookings_overlap_idx ON bookings(business_id,staff_user_id,starts_at,ends_at);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='bookings_no_staff_overlap') THEN ALTER TABLE bookings ADD CONSTRAINT bookings_no_staff_overlap EXCLUDE USING gist (business_id WITH =, (COALESCE(staff_user_id,'00000000-0000-0000-0000-000000000000'::uuid)) WITH =, tstzrange(starts_at,ends_at,'[)') WITH &&) WHERE (status NOT IN ('cancelled','missed')); END IF; END $$;
CREATE TABLE IF NOT EXISTS employees (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 user_id uuid REFERENCES users(id), name text NOT NULL, phone text, position text, status text NOT NULL DEFAULT 'active', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tasks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 assigned_to uuid REFERENCES users(id), title text NOT NULL, description text, due_at timestamptz, status text NOT NULL DEFAULT 'open', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS purchases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 supplier_id uuid REFERENCES suppliers(id), reference text, total numeric(14,2) NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'draft', received_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS purchase_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), purchase_id uuid NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
 product_id uuid REFERENCES products(id), description text NOT NULL, quantity numeric(14,3) NOT NULL, unit_cost numeric(14,2) NOT NULL
);
CREATE TABLE IF NOT EXISTS automations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 name text NOT NULL, trigger_type text NOT NULL, config jsonb NOT NULL DEFAULT '{}'::jsonb, enabled boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS campaigns (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 name text NOT NULL, template_name text, audience jsonb NOT NULL DEFAULT '{}'::jsonb, scheduled_at timestamptz,
 status text NOT NULL DEFAULT 'draft', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS conversations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 customer_id uuid REFERENCES customers(id), channel text NOT NULL DEFAULT 'whatsapp', external_id text, status text NOT NULL DEFAULT 'open',
 assigned_to uuid REFERENCES users(id), last_message_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
 direction text NOT NULL, body text NOT NULL, provider_message_id text UNIQUE, status text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 customer_id uuid REFERENCES customers(id), order_id uuid REFERENCES orders(id), type text NOT NULL, number text NOT NULL,
 payload jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,number)
);
CREATE TABLE IF NOT EXISTS audit_logs (
 id bigserial PRIMARY KEY, business_id uuid REFERENCES businesses(id), actor_user_id uuid REFERENCES users(id),
 action text NOT NULL, entity_type text, entity_id text, details jsonb NOT NULL DEFAULT '{}'::jsonb, ip_address inet, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS password_resets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash text NOT NULL, expires_at timestamptz NOT NULL, used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS whatsapp_connections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 phone_number_id text NOT NULL UNIQUE, waba_id text, display_phone text, access_token_encrypted text,
 connected_at timestamptz, status text NOT NULL DEFAULT 'pending', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS webhook_events (
 id bigserial PRIMARY KEY, provider_event_id text UNIQUE, payload jsonb NOT NULL, processed_at timestamptz, error text, created_at timestamptz NOT NULL DEFAULT now()
);
