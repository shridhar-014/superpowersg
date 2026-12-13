import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().url(),
  DATABASE_POOLED: z.enum(["true", "false"]).optional(),
  SITE_URL: z.string().url().default("http://localhost:3000"),
  // Supabase Storage (product images). Optional in development: falls back to local disk.
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  SUPABASE_STORAGE_BUCKET: z.string().regex(/^[a-z0-9-]{3,63}$/).default("product-images"),
  // Razorpay (online payments). Optional: without keys the store runs COD-only.
  RAZORPAY_KEY_ID: z.string().regex(/^rzp_(test|live)_[A-Za-z0-9]+$/).optional(),
  RAZORPAY_KEY_SECRET: z.string().min(10).optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(8).optional(),
  // Shared secret for the scheduled cleanup endpoint.
  CRON_SECRET: z.string().min(16).optional(),
  // Optional transactional email via Resend.
  RESEND_API_KEY: z.string().min(10).optional(),
  EMAIL_FROM: z.string().min(3).optional(),
  ORDER_NOTIFY_EMAIL: z.string().email().optional(),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

/** Validated server-side environment. Secrets never leave the server: this module is server-only. */
export function env(): Env {
  if (cached) return cached;
  const raw = Object.fromEntries(
    Object.keys(schema.shape).map((k) => [k, process.env[k] === "" ? undefined : process.env[k]]),
  );
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration — ${issues}`);
  }
  cached = parsed.data;
  return cached;
}

export const isProduction = process.env.NODE_ENV === "production";
