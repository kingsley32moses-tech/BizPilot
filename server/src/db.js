'use strict';

const { Pool } = require('pg');

const { resolveDatabaseConfig } = require('./db-config');

const config = resolveDatabaseConfig();
const pool = new Pool(config);

pool.on('error', (error) => {
  // Do not print the error message: some PostgreSQL errors can contain
  // connection details. The error code is sufficient for operational logs.
  console.error('Unexpected PostgreSQL pool error', {
    code: error && error.code ? error.code : 'UNKNOWN'
  });
});

async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Preserve the original transaction error.
    }
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  pool,
  tx,
  databaseHost: new URL(config.connectionString).hostname,
  isSupabaseDatabase: (() => {
    const host = new URL(config.connectionString).hostname.toLowerCase();
    return host.endsWith('.supabase.co') || host.endsWith('.pooler.supabase.com');
  })(),
  resolveDatabaseConfig
};
