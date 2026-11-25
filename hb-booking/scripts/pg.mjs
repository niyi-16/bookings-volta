// Shared database connection for the scripts in this folder.
// Loads .env the same way Next.js does, so `\$` escapes behave identically.
import nextEnv from "@next/env";
import pg from "pg";

nextEnv.loadEnvConfig(process.cwd(), false, { info() {}, error: console.error });

export function connect() {
  const url = new URL(process.env.PG_URL);
  return new pg.Client({
    host: url.hostname,
    port: Number(url.port) || 5432,
    database: url.pathname.slice(1),
    user: process.env.PG_USER,
    password: process.env.PG_PASS,
  });
}
