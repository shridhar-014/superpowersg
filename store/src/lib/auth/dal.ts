import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { readSession, type SessionUser } from "./session";

// Data Access Layer: the single place that decides who the caller is.
// Every admin page AND every admin Server Action calls requireAdmin(); the
// proxy and layouts are only a convenience, never the security boundary.

export const getAdmin = cache(async (): Promise<SessionUser | null> => readSession("admin"));
export const getCustomer = cache(async (): Promise<SessionUser | null> => readSession("customer"));

export async function requireAdmin(): Promise<SessionUser> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function requireCustomer(next = "/account"): Promise<SessionUser> {
  const user = await getCustomer();
  if (!user) redirect(`/login?next=${encodeURIComponent(safeNext(next))}`);
  return user;
}

/** Only allow same-site relative redirects (prevents open redirects via ?next=). */
export function safeNext(next: string | null | undefined, fallback = "/account"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\") || next.startsWith("/admin")) return fallback;
  return next.slice(0, 300);
}
