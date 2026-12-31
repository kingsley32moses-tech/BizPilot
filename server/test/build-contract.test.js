const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('database migration includes tenant-scoped core business tables',()=>{const sql=read('server/migrations/001_initial.sql');for(const t of ['businesses','business_members','customers','products','orders','order_items','financial_transactions','bookings','payment_submissions','whatsapp_connections','audit_logs'])assert.match(sql,new RegExp(`CREATE TABLE IF NOT EXISTS ${t}\\b`));assert.match(sql,/business_id uuid NOT NULL REFERENCES businesses/);});
test('payment workflow requires manual review and duplicate reference protection',()=>{const sql=read('server/migrations/001_initial.sql'),api=read('server/src/index.js');assert.match(sql,/payment_reference_global_unique/);assert.match(api,/reference has already been submitted/);assert.match(api,/payment\.approved/);assert.match(api,/reviewed_by/);});
test('WhatsApp webhook validates signatures and stores deterministic commands',()=>{const wa=read('server/src/whatsapp.js'),api=read('server/src/index.js');assert.match(wa,/X-Hub-Signature|x-hub-signature-256/);assert.match(wa,/sales today/);assert.match(wa,/customer:/);assert.match(wa,/payment:/);assert.match(api,/webhooks\/whatsapp/);});
test('no AI provider or AI dependency is included',()=>{const pkg=JSON.parse(read('package.json'));assert.equal(Object.keys(pkg.dependencies).some(x=>/openai|anthropic|gemini|langchain/i.test(x)),false);assert.doesNotMatch(read('server/src/index.js'),/AI assistant|OpenAI|Anthropic|Gemini/i);});
test('production source does not contain prototype credentials',()=>{const files=['app.js','server/src/index.js','server/src/whatsapp.js'];for(const f of files)assert.doesNotMatch(read(f),/admin@bizpilot\.demo|ChangeMe123!/);});

test('purchase receiving and task assignment workflows are exposed in the workspace UI',()=>{const ui=read('app.js'),api=read('server/src/index.js'),svc=read('server/src/services.js');assert.match(ui,/async function purchasesPage/);assert.match(ui,/data-purchase-receive/);assert.match(ui,/async function tasksPage/);assert.match(ui,/data-task-status/);assert.match(ui,/assigned_to/);assert.match(api,/purchases\/:id\/receive/);assert.match(api,/purchases\/:id\/items/);assert.match(svc,/purchases:\{table:'purchases'/);assert.match(svc,/tasks:\{table:'tasks'/);});

test('WhatsApp customer support can send tenant-scoped replies',()=>{const ui=read('app.js'),api=read('server/src/index.js'),wa=read('server/src/whatsapp.js');assert.match(ui,/Send WhatsApp reply/);assert.match(ui,/conversationReply/);assert.match(api,/conversations\/:id\/reply/);assert.match(api,/reply_conversations/);assert.match(api,/conversation\.reply_sent/);assert.match(wa,/async function sendText/);assert.match(wa,/function decryptToken/);});

test('complete workflows include quotes, invoices, customer statements, refunds and supplier settlements',()=>{const sql=read('server/migrations/002_complete_workflows.sql'),api=read('server/src/index.js'),ui=read('public/app.js');for(const table of ['supplier_payments','order_refunds','campaign_deliveries','automation_runs'])assert.match(sql,new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`));for(const route of ['/api/workspace/documents','/api/workspace/orders/:id/refunds','/api/workspace/suppliers/:id/payments','/api/workspace/customers/:id/statement.pdf','/api/workspace/suppliers/:id/statement.pdf'])assert.ok(api.includes(route),`Missing ${route}`);assert.match(ui,/Create a quotation or invoice/);assert.match(ui,/data-order-refund/);assert.match(ui,/whatsapp_opt_in/);});
test('document collection routes are registered before generic resource routes',()=>{const api=read('server/src/index.js');assert.ok(api.indexOf("app.get('/api/workspace/documents'")<api.indexOf("app.get('/api/workspace/:resource'"));assert.ok(api.indexOf("app.post('/api/workspace/documents'")<api.indexOf("app.post('/api/workspace/:resource'"));});
test('campaign dispatch is restricted to opted-in customers and approved templates',()=>{const api=read('server/src/index.js'),wa=read('server/src/whatsapp.js');assert.match(api,/whatsapp_opt_in=true/);assert.match(api,/approved WhatsApp template name/);assert.match(api,/campaign_deliveries/);assert.match(wa,/async function sendTemplate/);});
test('date-filtered report route is registered before the generic record-detail route',()=>{const api=read('server/src/index.js');assert.ok(api.indexOf("app.get('/api/workspace/reports/summary'")<api.indexOf("app.get('/api/workspace/:resource/:id'"));});

test('built-in finance management is included without requiring a bank connection', () => {
  const migration = fs.readFileSync(path.join(__dirname, '../migrations/003_finance_management.sql'), 'utf8');
  const server = fs.readFileSync(path.join(__dirname, '../src/index.js'), 'utf8');
  const ui = fs.readFileSync(path.join(__dirname, '../../public/app.js'), 'utf8');
  for (const table of ['finance_accounts','finance_categories','finance_budgets','payroll_records']) assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  for (const route of ['/finance/management','/finance/profit-loss','/finance/accounts','/finance/categories','/finance/budgets','/finance/payroll']) assert.ok(server.includes(route));
  for (const feature of ['Income & expense categories','Budgets','Payroll records','Profit & loss','No bank connection required']) assert.ok(ui.includes(feature));
  assert.match(server, /003_finance_management\.sql/);
});

test('subscription accepts optional references and activates workspace immediately on payment submission', () => {
  const api = read('server/src/index.js'), ui = read('public/app.js'), migration = read('server/migrations/004_optional_payment_reference.sql');
  assert.match(api, /reference:z\.string\(\)\.trim\(\)\.max\(100\)\.optional\(\)/);
  assert.match(api, /reference=\(d\.reference\|\|'\'\)\.trim\(\)\|\|null/);
  assert.ok(api.includes("VALUES($1,$2,'active',now(),now()+($3 * interval '1 day'))"));
  assert.match(migration, /ALTER COLUMN reference DROP NOT NULL/);
  assert.match(ui, /Transaction reference <span class="optional-label">Optional/);
  assert.match(ui, /Submit payment & activate workspace/);
});

test('mobile workspace layout prevents horizontal white gutters and displays payment instructions', () => {
  const css = read('public/styles.css'), ui = read('public/app.js'), home = read('public/index.html');
  assert.match(css, /html\{width:100%;max-width:100%;overflow-x:hidden\}/);
  assert.match(css, /\.app-view\{width:100%;max-width:100vw/);
  assert.match(ui, /payment-instructions/);
  assert.doesNotMatch(home, /0880902836/);
  assert.match(home, /MWK 15,000 gives your business 30 days/);
});
