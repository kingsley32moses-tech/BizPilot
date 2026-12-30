# BizPilot — integrated business management platform

BizPilot is a conventional, non-AI, multi-tenant business management application. It uses one PostgreSQL database and a Node.js API for the website and WhatsApp webhook/command companion.

## Implemented in this deliverable

- Responsive WhatsApp-inspired public site and authenticated workspace.
- PostgreSQL schema for users, businesses, memberships/roles, subscriptions, manual payment claims, customers, products, suppliers, orders/order items, stock movements, financial transactions, bookings, employees, tasks, purchases, automations, campaigns, conversations/messages, documents, audit logs, password resets, WhatsApp connections and webhook events.
- Password hashing (bcrypt), signed HTTP-only session cookie, rate limiting on auth endpoints, server-side role checks and business-scoped queries.
- Business registration, login/logout, password-reset token flow (SMTP delivery when configured), business profile update.
- Subscription plan listing and manual payment submission using Airtel Money / TNM Mpamba number `0880902836`; duplicate references are rejected; admin approval activates the plan; rejection records a reason; scheduled expiry changes status to expired.
- Separate platform administrator access bootstrapped from environment variables; payment review, business listing, suspension/ban, plan creation and editing.
- Customer, product/service, supplier, order, booking, employee, task, purchase, automation, campaign and conversation record APIs with tenant scoping.
- Purchase-order workspace: create draft purchases, add product-linked or non-stock line items, calculate totals, review item lists and receive a purchase exactly once; receiving updates product stock and inventory movement history.
- Supplier ledger: supplier statements, purchase-linked payment recording and supplier settlement history. Supplier payment records also create expense transactions.
- Returns and refunds: validate refunds against recorded customer receipts, record refund transactions and optionally return physically received goods to inventory with movement history.
- Quotations and invoices: create numbered business documents with line items, due/validity dates and downloadable PDF layouts. Customer statements show orders, receipts and balances and can be downloaded as PDFs. Supplier statements are also downloadable.
- WhatsApp campaigns: save campaigns using approved Meta template names, send immediately or schedule them, track delivery results, and restrict recipients to customers with an explicit WhatsApp marketing opt-in.
- Scheduled operational automations: daily low-stock reports, overdue-order summaries and daily business summaries can be sent to the configured owner through the connected WhatsApp Cloud API. Each automation is limited to one run per day.
- Built-in bookkeeping without a bank connection: cash/bank/mobile-money account registers with opening balances, income/expense categories, dated and categorised transactions, budgets with spend tracking, payroll records and date-filtered profit-and-loss reporting. These are business records only; BizPilot does not hold, move or access funds.
- Date-filtered financial reporting and export-ready report data.
- Staff task board: create tasks, assign them to a business team member, set due dates and update task status.
- Transactional order creation with idempotency keys, optional inventory deduction, stock adjustment with movement history, purchase receiving into stock, financial transaction recording and order payment-status updates.
- Booking-overlap protection using a PostgreSQL exclusion constraint; business-owned foreign references are checked before writes.
- Dashboard calculations from actual database records (empty states return zero, not fake demo metrics).
- Daily sales report endpoint and generated PDF order receipt.
- WhatsApp Cloud API connection credential verification, encrypted token-at-rest storage (AES-256-GCM), webhook signature verification, deduplicated webhook events, inbound conversation capture and deterministic owner commands for sales, customers, orders, payments, stock and upcoming bookings.
- No AI packages, AI endpoints, AI-generated content or AI-dependent workflows.

## Production readiness and external requirements

This release includes the business workflows listed above, but a source ZIP passing static tests is not proof of a production deployment. The application still requires a real PostgreSQL installation, secrets, HTTPS hosting, device testing and live third-party verification before accepting real customers. In particular:

- WhatsApp Cloud API requires a Meta app, the correct permissions, webhook subscription, eligible connected number, approved templates and a valid access token. BizPilot cannot activate Meta approval or connect a number without the business owner's credentials and actions. Existing WhatsApp Business App history is not automatically imported.
- Campaign dispatch sends only the approved template name and language, without dynamic template variables. Templates that require variables need an additional template-component mapping before use. Meta pricing, template approval, opt-in and messaging policies apply.
- Scheduled campaigns and automation jobs run inside the Node process. For production, deploy a single scheduler instance or move jobs to a dedicated worker/queue to avoid duplicate execution across multiple app instances.
- SMTP is required for password-reset email. Payment claims remain manually verified by the platform administrator in the actual Airtel Money/TNM Mpamba wallet; a submitted reference is not proof of payment.
- Full end-to-end testing with real PostgreSQL, SMTP, Meta credentials, mobile browsers, backup/restore and production security review remains a launch requirement.

Do not describe the service as live-connected until the Meta webhook, outbound template/text delivery, database migrations, payment approval, and backup/restore processes have been tested in the actual hosting environment.

## Requirements

- Node.js 20+
- PostgreSQL 14+
- A deployment with HTTPS for production
- Optional SMTP credentials for password-reset emails
- Optional Meta WhatsApp Business Platform app, access token and webhook configuration

## Local setup

1. Create a PostgreSQL database and user. `docker-compose.yml` is provided for a local database.
2. Copy `.env.example` to `.env` and set secure values. Generate `JWT_SECRET` (at least 32 random characters) and `WA_TOKEN_ENCRYPTION_KEY` (exactly 64 hexadecimal characters / 32 random bytes).
3. Set `DATABASE_URL`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` before first startup. The first administrator is created once from these environment variables.
4. Install dependencies: `npm install`.
5. Start: `npm start`.
6. Open `http://localhost:3000`.

The server runs the idempotent SQL migrations on startup (`001_initial.sql`, `002_complete_workflows.sql` and `003_finance_management.sql`). Back up the database before applying future schema changes.

## Environment variables

See `.env.example`. Never commit `.env`, Meta access tokens, database credentials, SMTP passwords or encryption keys. Set `COOKIE_SECURE=true` in production. Set `NODE_ENV=production`, `APP_URL` to the HTTPS origin, and a strong unique `JWT_SECRET`.

## Manual subscription payments

- Airtel Money: `0880902836`
- TNM Mpamba: `0880902836`
- Default plan: MWK 15,000 / 30 days (seeded by migration; can be changed in the database/admin API)
- Customer submits method, transaction reference, payer number and amount.
- The same transaction reference cannot be submitted twice (case-insensitive unique index).
- Admin reviews the claim and approves/rejects it. Approval activates the subscription; rejection requires a reason.
- An expiry worker runs every 15 minutes and marks elapsed subscriptions expired. API access also checks for an active, unexpired subscription.

## WhatsApp Cloud API setup

1. Create/configure a Meta app and WhatsApp Business Platform account.
2. Set `META_APP_SECRET`, `META_VERIFY_TOKEN`, `WA_TOKEN_ENCRYPTION_KEY`, and the Graph API version in `.env`.
3. Configure the public webhook URL as `https://YOUR_DOMAIN/webhooks/whatsapp`, subscribe to the `messages` webhook field, and use the exact verify token from `.env`.
4. In a subscribed business workspace, connect an eligible number with its Phone Number ID, WABA ID and a token that has the required WhatsApp permissions. The server validates the phone number ID with Graph API before saving the connection.
5. Set the business owner's command number in Settings in international format. Verify that it is the intended authorised operator number.
6. Keep the webhook URL publicly reachable over HTTPS. Test inbound and outbound messaging with Meta's test number before production.

The access token is encrypted at rest using AES-256-GCM. If `WA_TOKEN_ENCRYPTION_KEY` is lost or changed, stored tokens cannot be decrypted and each number must be reconnected. The webhook uses the Meta app secret to verify `X-Hub-Signature-256`.

## API overview

- `POST /api/auth/register`, `/api/auth/login`, `/api/auth/logout`
- `GET /api/auth/me`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- `GET /api/plans`, `GET /api/subscription`, `POST /api/subscription/submit-payment`
- `GET /api/admin/overview`, `/api/admin/payments`, `/api/admin/businesses`
- `POST /api/admin/payments/:id/approve|reject`
- `POST /api/admin/businesses/:id/suspend|ban`
- `GET /api/workspace/dashboard`
- `GET|POST /api/workspace/:resource`, `GET|PATCH|DELETE /api/workspace/:resource/:id`
- `POST /api/workspace/orders`, `POST /api/workspace/finance`, `POST /api/workspace/inventory/adjust`
- `POST /api/workspace/purchases/:id/items`, `POST /api/workspace/purchases/:id/receive`
- `GET /api/workspace/reports/sales`, `GET /api/workspace/reports/summary`, `GET /api/workspace/documents/:orderId/receipt.pdf`
- `GET|POST /api/workspace/documents`, `GET /api/workspace/documents/:id/pdf`, customer and supplier statement endpoints
- `POST /api/workspace/orders/:id/refunds`, `POST /api/workspace/suppliers/:id/payments`
- `POST /api/workspace/campaigns/:id/dispatch`, `GET /api/workspace/campaigns/:id/deliveries`
- `GET /api/workspace/whatsapp/status`, `POST /api/workspace/whatsapp/connect`
- `GET /api/workspace/conversations/:id/messages`, `POST /api/workspace/conversations/:id/reply`
- `GET|POST /webhooks/whatsapp`

Workspace API requests use the authenticated session and `x-business-id` header to select a business. Every business query is scoped by membership and business ID.

## Tests and validation

Run `npm test` and `npm run check`. The JavaScript syntax checks can run without external services. Full integration tests require installed dependencies, a PostgreSQL instance, SMTP (for email delivery) and Meta credentials (for WhatsApp end-to-end tests). Never treat an API health response as proof that WhatsApp or payment wallets are live.

## Deploy to Render

This repository includes `render.yaml` for a Render Blueprint deployment. Push the project root (the folder containing `render.yaml` and `package.json`) to a GitHub repository, then in Render choose **New → Blueprint** and select that repository. Render provisions a Node web service and a managed PostgreSQL database in Singapore. During setup, provide a dedicated `ADMIN_EMAIL` and a strong unique `ADMIN_PASSWORD`; Render generates `JWT_SECRET`. Keep optional Meta and SMTP values blank until those services are configured. The service health check is `/api/health`.

After the first deploy, open the service logs and confirm all three migrations completed and the initial administrator was created. Then test registration, login, create a business, submit a manual subscription payment, approve it from the platform administrator account, and confirm the workspace opens. Do not invite paying customers until database backups, restore, tenant isolation, and the complete workflow have been checked.

The default `APP_URL` in `render.yaml` assumes the Render service hostname `bizpilot-platform.onrender.com`. If Render assigns a different hostname or you attach a custom domain, update `APP_URL` to the exact public HTTPS origin and redeploy.

## Deployment notes

Use a managed PostgreSQL database, HTTPS, persistent environment secrets, automated encrypted backups, centralized logs, monitoring and a process manager/container. Restrict administrator access, rotate secrets, configure Meta webhook retries and test restore procedures before inviting real businesses.

## Subscription and mobile refinements (2026-12-30)
- The public pricing section and in-workspace subscription page both display the MWK 15,000 / 30-day Business plan and the Malawi Airtel Money / TNM Mpamba payment number.
- Transaction reference is optional. Payment method, payer phone and amount remain required.
- Submitting payment details activates the workspace immediately for the plan duration. The payment claim remains visible to the administrator for wallet verification; rejecting an unverified claim revokes that provisional subscription.
- The database migration `004_optional_payment_reference.sql` makes the reference nullable and only enforces uniqueness when a reference is supplied. The server applies this migration during startup.
- Mobile CSS prevents horizontal overflow and refines the subscription/payment layout.

**Important payment behaviour:** immediate activation is provisional because BizPilot does not currently receive a real-time Airtel Money or TNM Mpamba confirmation callback. Administrators should verify claims in their wallet and reject invalid claims.
