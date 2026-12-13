"use server";

import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { getAdmin } from "@/lib/auth/dal";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { clearRateLimit, rateLimit } from "@/lib/auth/rate-limit";
import { createSession, destroySession } from "@/lib/auth/session";
import { sql } from "@/lib/db";
import { clientIp, userAgent } from "@/lib/request";
import { loginSchema } from "@/lib/validation";
import type { ActionState } from "@/components/ui/form";

const GENERIC = "Incorrect email or password.";

export async function adminLogin(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ip = await clientIp();
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { message: GENERIC };
  const { email, password } = parsed.data;

  const byIp = await rateLimit(`admin-login:ip:${ip}`, 20, 15 * 60);
  const byEmail = await rateLimit(`admin-login:email:${email}`, 5, 15 * 60);
  if (!byIp.ok || !byEmail.ok) {
    await audit(sql, null, "admin.login_blocked", "user", email, { reason: "rate_limited" }, ip);
    const mins = Math.ceil(Math.max(byIp.retryAfter, byEmail.retryAfter) / 60);
    return { message: `Too many sign-in attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  const [user] = await sql<{ id: number; email: string; password_hash: string; role: string; is_active: boolean }[]>`
    select id, email, password_hash, role, is_active from users where lower(email) = ${email}`;
  // Always run one scrypt verification so response time doesn't reveal whether the email exists.
  const valid = await verifyPassword(password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !valid || user.role !== "admin" || !user.is_active) {
    await audit(sql, null, "admin.login_failed", "user", email, {}, ip);
    return { message: GENERIC };
  }

  await clearRateLimit(`admin-login:email:${email}`);
  await createSession(user.id, "admin", { ip, userAgent: await userAgent() });
  await sql`update users set last_login_at = now() where id = ${user.id}`;
  await audit(sql, { userId: user.id, email: user.email }, "admin.login", "user", user.id, {}, ip);
  redirect("/admin");
}

export async function adminLogout() {
  const admin = await getAdmin();
  if (admin) await audit(sql, admin, "admin.logout", "user", admin.userId, {}, await clientIp());
  await destroySession("admin");
  redirect("/admin/login");
}
