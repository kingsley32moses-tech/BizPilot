const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveDatabaseConfig } = require('../src/db-config');

const validSupabaseUrl = 'postgresql://postgres.project:example-password@aws-0-region.pooler.supabase.com:5432/postgres';

test('DATABASE_URL is the sole database source and Supabase SSL is enabled', () => {
  const config = resolveDatabaseConfig({
    DATABASE_URL: validSupabaseUrl,
    DB_HOST: 'base',
    NODE_ENV: 'production'
  });
  assert.equal(new URL(config.connectionString).hostname, 'aws-0-region.pooler.supabase.com');
  assert.deepEqual(config.ssl, { rejectUnauthorized: false });
});

test('rejects the old internal hostname instead of silently using it', () => {
  assert.throws(() => resolveDatabaseConfig({
    DATABASE_URL: 'postgresql://user:pass@base:5432/app',
    NODE_ENV: 'production'
  }), /internal hostname "base"/);
});

test('rejects non-Supabase production database URLs by default', () => {
  assert.throws(() => resolveDatabaseConfig({
    DATABASE_URL: 'postgresql://user:pass@old-db.example.com:5432/app',
    NODE_ENV: 'production'
  }), /not a recognized Supabase PostgreSQL host/);
});

test('does not allow disabling TLS in production', () => {
  assert.throws(() => resolveDatabaseConfig({
    DATABASE_URL: validSupabaseUrl,
    DATABASE_SSL: 'false',
    NODE_ENV: 'production'
  }), /not permitted in production/);
});

test('allows a local PostgreSQL URL for local development only', () => {
  const config = resolveDatabaseConfig({
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/app',
    DATABASE_SSL: 'false',
    NODE_ENV: 'development'
  });
  assert.equal(config.ssl, false);
});
