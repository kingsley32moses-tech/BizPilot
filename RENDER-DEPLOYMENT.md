# BizPilot deployment: Render + Supabase PostgreSQL

## Architecture

- Render hosts the Node.js/Express application.
- Supabase provides the PostgreSQL database only. BizPilot keeps its existing application authentication and database access layer; Supabase Auth and browser-side database access are not required.
- The app applies migrations `001_initial.sql`, `002_complete_workflows.sql`, and `003_finance_management.sql` during startup.

## 1. Create the Supabase database

1. Create a Supabase project and save the database password securely.
2. In the Supabase Dashboard, open **Connect** and select **Session pooler**.
3. Copy the full PostgreSQL connection string. Use the exact host and username Supabase supplies; do not construct the pooler hostname yourself.
4. Replace the password placeholder with the database password. URL-encode reserved characters in the password (for example `@`, `#`, `?`, `/`, or spaces).
5. Keep the connection string private. Never put it in frontend code, GitHub, screenshots, or this ZIP.

A persistent Render web service should use Supabase's **Session pooler** connection (normally port `5432`) for IPv4 compatibility. Supabase direct connections may require IPv6 or an IPv4 add-on. Do not use the Transaction pooler for this app's current transaction/client pattern. See https://supabase.com/docs/guides/database/connecting-to-postgres.

## 2. Deploy to Render

1. Upload the contents of this ZIP to a GitHub repository. `render.yaml` and `package.json` must be at the repository root.
2. In Render, choose **New → Blueprint** and connect that repository.
3. When prompted for unsynced values, set:
   - `DATABASE_URL`: the Supabase **Session pooler** connection string.
   - `ADMIN_EMAIL`: the platform administrator email.
   - `ADMIN_PASSWORD`: a long, unique password (at least 12 characters recommended).
4. Keep `DATABASE_SSL=true`. The app uses TLS for the hosted database connection.
5. Review the Render web-service plan and any charges before confirming.
6. Wait for deployment. Open `/api/health`; success should report `status: ok` and `database: connected`.

## 3. First launch and verification

- The application applies its SQL migrations on startup. Take a Supabase backup/snapshot before applying migrations to any database containing existing data.
- Test administrator login, business registration, tenant separation, subscription payment submission and approval, finance records, inventory, orders, invoices, refunds and mobile layouts.
- Verify the Supabase project is in a suitable region and that database backups/restore are configured for the chosen Supabase plan.
- Configure `APP_URL` to the actual Render URL or custom domain.
- Configure SMTP and test password-reset delivery before inviting users.
- Configure Meta credentials and WhatsApp webhook only after the core application passes live testing. Generate `WA_TOKEN_ENCRYPTION_KEY` as 32 random bytes encoded as exactly 64 hexadecimal characters.

## Security notes

- Keep `DATABASE_URL`, JWT secrets, administrator credentials, Meta secrets and WhatsApp tokens only in Render's environment settings.
- Do not expose the Supabase `service_role` key or database password to the browser.
- BizPilot uses its own server-side authentication and tenant-scoped queries. Supabase is being used as managed PostgreSQL, not as a bank or payment processor.
- A healthy database endpoint confirms connectivity, not that every workflow, WhatsApp integration, SMTP delivery or backup restore has been proven. Complete the full launch checklist before inviting paying businesses.
