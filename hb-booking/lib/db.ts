import "server-only";
import pg from "pg";

// Return SQL `date` columns as plain "YYYY-MM-DD" strings instead of JS Dates
// shifted into the server's local time zone.
pg.types.setTypeParser(1082, (v) => v);

const globalForPg = globalThis as unknown as { hbPool?: pg.Pool };

function createPool() {
  const url = new URL(process.env.PG_URL ?? "");
  return new pg.Pool({
    host: url.hostname,
    port: Number(url.port) || 5432,
    database: url.pathname.slice(1),
    user: process.env.PG_USER,
    password: process.env.PG_PASS,
    max: Number(process.env.PG_POOL_MAX) || 10,
  });
}

// Reuse one pool across hot reloads in development.
export const pool = globalForPg.hbPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForPg.hbPool = pool;

export async function query<T extends pg.QueryResultRow>(text: string, params: unknown[] = []) {
  const res = await pool.query<T>(text, params);
  return res.rows;
}
