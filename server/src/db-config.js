'use strict';

function resolveDatabaseConfig(env = process.env) {
  // DATABASE_URL is deliberately the only supported production connection source.
  // Do not fall back to DB_HOST, PGHOST, or a platform-provided service alias.
  const rawUrl = String(env.DATABASE_URL || '').trim();
  if (!rawUrl) {
    throw new Error('DATABASE_URL is required. Set it to the Supabase PostgreSQL connection string in SkyHost.');
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid PostgreSQL URL. Copy the complete connection string from Supabase.');
  }

  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('DATABASE_URL must use the postgres:// or postgresql:// protocol.');
  }
  if (!parsed.hostname) {
    throw new Error('DATABASE_URL must include a PostgreSQL hostname.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'base' || hostname === 'db' || hostname === 'postgres') {
    throw new Error(
      `DATABASE_URL currently resolves to the internal hostname "${hostname}". ` +
      'Replace the complete value in SkyHost with the Supabase Session Pooler or Direct connection string.'
    );
  }

  const requireSupabase = env.NODE_ENV === 'production' &&
    String(env.REQUIRE_SUPABASE_DATABASE || 'true').toLowerCase() !== 'false';
  const isSupabaseHost =
    hostname.endsWith('.supabase.co') ||
    hostname.endsWith('.pooler.supabase.com');

  if (requireSupabase && !isSupabaseHost) {
    throw new Error(
      `DATABASE_URL hostname "${hostname}" is not a recognized Supabase PostgreSQL host. ` +
      'SkyHost must use the Supabase connection string, not its previous database URL.'
    );
  }

  // pg's connection-string parser can override an explicitly supplied SSL object
  // when sslmode/sslrootcert options are embedded in the URL. Remove those URL
  // parameters so the policy below is authoritative.
  for (const key of ['sslmode', 'ssl', 'sslrootcert', 'sslcert', 'sslkey']) {
    parsed.searchParams.delete(key);
  }

  const sslDisabled = String(env.DATABASE_SSL || '').toLowerCase() === 'false';
  if (sslDisabled && env.NODE_ENV === 'production') {
    throw new Error('DATABASE_SSL=false is not permitted in production. Supabase connections must use TLS.');
  }

  const max = Number(env.DB_POOL_MAX || 5);
  if (!Number.isInteger(max) || max < 1 || max > 30) {
    throw new Error('DB_POOL_MAX must be an integer between 1 and 30.');
  }

  return {
    connectionString: parsed.toString(),
    ssl: sslDisabled ? false : { rejectUnauthorized: false },
    max,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: Number(env.DB_CONNECTION_TIMEOUT_MS || 15000),
    keepAlive: true,
    application_name: 'bizpilot'
  };
}


module.exports = { resolveDatabaseConfig };
