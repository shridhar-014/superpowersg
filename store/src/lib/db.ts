import "server-only";
import postgres from "postgres";
import { env } from "./env";

declare global {
  var __jpSql: postgres.Sql | undefined;
}

function create() {
  const { DATABASE_URL, DATABASE_POOLED } = env();
  // Supabase's transaction pooler (port 6543) cannot use prepared statements.
  const pooled = DATABASE_POOLED === "true" || /:6543\//.test(DATABASE_URL);
  return postgres(DATABASE_URL, {
    max: Number(process.env.DATABASE_POOL_MAX ?? (pooled ? 5 : 10)),
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: !pooled,
    onnotice: () => {},
  });
}

/**
 * Shared connection pool. Every query goes through postgres.js tagged templates,
 * which send values as bound parameters — user input is never spliced into SQL.
 */
export const sql: postgres.Sql = (globalThis.__jpSql ??= create());

export type Tx = postgres.TransactionSql;
export type Db = postgres.Sql | postgres.TransactionSql;
