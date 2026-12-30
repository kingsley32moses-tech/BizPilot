-- Built-in bookkeeping tools. These are records and calculations, not banking rails.
CREATE TABLE IF NOT EXISTS finance_accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 name text NOT NULL, account_type text NOT NULL CHECK(account_type IN ('cash','bank','mobile_money','wallet','other')),
 opening_balance numeric(14,2) NOT NULL DEFAULT 0, notes text, active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,name)
);
CREATE TABLE IF NOT EXISTS finance_categories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 name text NOT NULL, flow text NOT NULL CHECK(flow IN ('income','expense')), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(business_id,name,flow)
);
ALTER TABLE financial_transactions ADD COLUMN IF NOT EXISTS account_id uuid REFERENCES finance_accounts(id);
ALTER TABLE financial_transactions ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES finance_categories(id);
ALTER TABLE financial_transactions ADD COLUMN IF NOT EXISTS transaction_date date NOT NULL DEFAULT CURRENT_DATE;
ALTER TABLE financial_transactions ADD COLUMN IF NOT EXISTS notes text;
CREATE TABLE IF NOT EXISTS finance_budgets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 category_id uuid REFERENCES finance_categories(id), name text NOT NULL, amount numeric(14,2) NOT NULL CHECK(amount>0),
 period text NOT NULL DEFAULT 'monthly' CHECK(period IN ('weekly','monthly','yearly')), starts_on date NOT NULL DEFAULT CURRENT_DATE,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS payroll_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 employee_id uuid REFERENCES employees(id), employee_name text NOT NULL, pay_period text NOT NULL,
 gross_pay numeric(14,2) NOT NULL CHECK(gross_pay>=0), deductions numeric(14,2) NOT NULL DEFAULT 0 CHECK(deductions>=0),
 net_pay numeric(14,2) NOT NULL CHECK(net_pay>=0), status text NOT NULL DEFAULT 'recorded' CHECK(status IN ('recorded','paid','void')),
 paid_date date, notes text, created_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS finance_txn_date_idx ON financial_transactions(business_id,transaction_date);
CREATE INDEX IF NOT EXISTS payroll_period_idx ON payroll_records(business_id,pay_period);
