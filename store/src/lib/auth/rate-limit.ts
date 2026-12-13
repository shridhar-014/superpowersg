import "server-only";
import { sql } from "../db";

/**
 * Fixed-window rate limiter stored in Postgres so it works across serverless
 * instances. Returns ok=false once `limit` hits within `windowSeconds`.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const [row] = await sql<{ count: number; window_start: Date }[]>`
    insert into rate_limits as r (key, count, window_start) values (${key}, 1, now())
    on conflict (key) do update set
      count = case when r.window_start < now() - make_interval(secs => ${windowSeconds}) then 1 else r.count + 1 end,
      window_start = case when r.window_start < now() - make_interval(secs => ${windowSeconds}) then now() else r.window_start end
    returning count, window_start`;
  const retryAfter = Math.max(0, Math.ceil((row.window_start.getTime() + windowSeconds * 1000 - Date.now()) / 1000));
  return { ok: row.count <= limit, retryAfter };
}

export async function clearRateLimit(key: string) {
  await sql`delete from rate_limits where key = ${key}`;
}

/** Housekeeping, called by the cron endpoint. */
export async function pruneRateLimits() {
  await sql`delete from rate_limits where window_start < now() - interval '1 day'`;
}
