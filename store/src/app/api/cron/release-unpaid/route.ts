import { timingSafeEqual } from "node:crypto";
import { pruneRateLimits } from "@/lib/auth/rate-limit";
import { env } from "@/lib/env";
import { releaseUnpaidOrders } from "@/lib/orders";

// Scheduled job (Vercel Cron; daily on the Hobby plan, every 15 min on Pro): cancels online orders that were
// never paid, returning their reserved stock, and clears old rate-limit rows.
// Vercel sends "Authorization: Bearer $CRON_SECRET". The same release also runs
// whenever someone adds to cart or checks out, so stock is never held for long.

function authorised(req: Request) {
  const secret = env().CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(req: Request) {
  if (!authorised(req)) return new Response("Unauthorized", { status: 401 });
  const released = await releaseUnpaidOrders(30);
  await pruneRateLimits();
  return Response.json({ ok: true, released });
}
