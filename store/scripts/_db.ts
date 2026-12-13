import { loadEnvConfig } from "@next/env";
import postgres from "postgres";

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

export function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
    process.exit(1);
  }
  // Supabase's transaction pooler (port 6543) does not support prepared statements.
  const pooled = /:6543\//.test(url) || process.env.DATABASE_POOLED === "true";
  return postgres(url, { max: 1, prepare: !pooled, onnotice: () => {} });
}
