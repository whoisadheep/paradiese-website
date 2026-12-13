import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { attachDatabasePool } from '@vercel/functions';
import * as schema from './schema.js';

let cachedPool = null;
let cachedDb = null;

/**
 * Return a lazily initialized Drizzle ORM client backed by a pooled Postgres connection.
 * Uses @vercel/functions `attachDatabasePool` so Vercel serverless functions cleanly
 * flush idle connections across Fluid Compute invocations.
 * Returns null when DATABASE_URL is not configured yet.
 */
export function getDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return null;
  }

  if (!cachedPool) {
    cachedPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
      statement_timeout: 10000,
    });
    cachedPool.on('error', (err) => {
      console.error('[db] Unexpected Postgres pool error:', err?.message || err);
    });
    attachDatabasePool(cachedPool);
  }

  if (!cachedDb) {
    cachedDb = drizzle(cachedPool, { schema });
  }

  return cachedDb;
}
