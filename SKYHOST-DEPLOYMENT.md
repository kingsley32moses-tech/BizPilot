# BizPilot deployment: SkyHost + Supabase PostgreSQL

## 1. Configure Supabase

1. Open your Supabase project and choose **Connect**.
2. Copy the **Session pooler** PostgreSQL URI for a persistent Node.js web service. Use the host, port, database, and username exactly as Supabase supplies them.
3. Replace the password placeholder with your Supabase database password. URL-encode reserved characters in the password (`@`, `#`, `?`, `/`, spaces, etc.).
4. Do not use the Supabase `anon` or `service_role` API key as `DATABASE_URL`; this variable must contain a PostgreSQL connection URI.

## 2. Set SkyHost environment variables

In the SkyHost `web` service environment settings, set:

Required:
- `NODE_ENV=production`
- `DATABASE_URL=<complete Supabase Session Pooler URI>`
- `DATABASE_SSL=true`
- `REQUIRE_SUPABASE_DATABASE=true`
- `JWT_SECRET=<unique random value, at least 32 characters>`
- `APP_URL=https://<your-public-domain>`
- `COOKIE_SECURE=true`

Optional first-admin bootstrap:
- `ADMIN_EMAIL=<administrator email>`
- `ADMIN_PASSWORD=<strong unique password>`

Optional integrations:
- `WA_TOKEN_ENCRYPTION_KEY=<64 hexadecimal characters>`
- `META_APP_SECRET`
- `META_VERIFY_TOKEN`
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_BUSINESS_ACCOUNT_ID`
- `WHATSAPP_GRAPH_VERSION=v22.0`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`

SkyHost injects `PORT` automatically. Do not add a conflicting fixed `PORT` value in the production service. `DB_HOST` is not used and should be removed from the service environment to avoid confusion.

## 3. Configure the service

- Repository: `kingsley32moses-tech/BizPilot`
- Branch: `main`
- Runtime: Node.js 22
- Start command: `node server/src/index.js` (or `npm start`)
- Build/install: install dependencies from the root `package.json`
- Health check, if supported: `/api/health`

The Dockerfile uses Node 22 and starts the same server process. The application binds to `0.0.0.0` and the injected `PORT`.

## 4. Deploy and verify

1. Take a Supabase backup/snapshot before the first migration against a database that may contain existing records.
2. Save the environment variables and trigger a fresh deployment.
3. In startup logs, look for `PostgreSQL connection established` with `provider: supabase`, the expected Supabase hostname, and the expected database name.
4. Confirm `BizPilot listening on 0.0.0.0:<injected-port>`.
5. Open `https://<your-public-domain>/api/health`. It should return `status: ok` and `database: connected`.
6. Test login and registration using a test account, inspect the existing business records, and exercise the admin and business workspace workflows.

If startup reports `DATABASE_URL currently resolves to the internal hostname "base"`, the SkyHost environment value is still wrong. Replace the entire `DATABASE_URL` value with the Supabase URI, remove any old value/duplicate environment entry, save, and redeploy. Do not try to fix this by setting `DB_HOST`.

## 5. Data safety

- The application runs its existing four SQL migrations on startup. They use create-if-not-exists and additive alterations; migration `004` adjusts payment-reference nullability and its related uniqueness constraint.
- No migration in this package drops a table or column. Still, back up any non-empty database before deployment and review the schema against the target Supabase project.
- Migrations are not a data-copy mechanism. If the old SkyHost database contains users or business records that must be retained, export and import that data into Supabase separately before switching traffic.
- Never put database credentials, JWT secrets, Meta tokens, or SMTP passwords in GitHub or frontend files.
- A successful build or a successful `SELECT 1` proves connectivity, not that every business workflow, WhatsApp message, payment verification, or backup restore has been tested.
