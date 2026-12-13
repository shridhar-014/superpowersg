import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "../db";
import { isProduction } from "../env";

export type SessionKind = "admin" | "customer";

const CONFIG = {
  // Admin cookie is scoped to /admin, expires after 12 h and is SameSite=Strict.
  admin: { cookie: "jp_admin", path: "/admin", ttlSeconds: 12 * 60 * 60, sameSite: "strict" as const },
  customer: { cookie: "jp_session", path: "/", ttlSeconds: 30 * 24 * 60 * 60, sameSite: "lax" as const },
};

export type SessionUser = {
  userId: number;
  name: string;
  email: string;
  phone: string | null;
  role: "admin" | "customer";
};

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Creates a DB session and sets the httpOnly cookie. Call only from Server Actions / Route Handlers. */
export async function createSession(userId: number, kind: SessionKind, meta: { ip?: string; userAgent?: string } = {}) {
  const cfg = CONFIG[kind];
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + cfg.ttlSeconds * 1000);
  await sql`insert into sessions (id, user_id, kind, expires_at, ip, user_agent)
            values (${hashToken(token)}, ${userId}, ${kind}, ${expires}, ${meta.ip ?? null}, ${meta.userAgent ?? null})`;
  // Opportunistic cleanup of this user's expired sessions.
  await sql`delete from sessions where user_id = ${userId} and expires_at < now()`;
  (await cookies()).set(cfg.cookie, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: cfg.sameSite,
    path: cfg.path,
    expires,
    priority: "high",
  });
}

/** Resolves the cookie to an active user of the right role, or null. Safe in Server Components. */
export async function readSession(kind: SessionKind): Promise<SessionUser | null> {
  const token = (await cookies()).get(CONFIG[kind].cookie)?.value;
  if (!token || token.length > 100) return null;
  const role = kind === "admin" ? "admin" : "customer";
  const [row] = await sql<SessionUser[]>`
    select u.id as "userId", u.name, u.email, u.phone, u.role
      from sessions s
      join users u on u.id = s.user_id
     where s.id = ${hashToken(token)}
       and s.kind = ${kind}
       and s.expires_at > now()
       and u.is_active
       and u.role = ${role}`;
  return row ?? null;
}

export async function destroySession(kind: SessionKind) {
  const store = await cookies();
  const token = store.get(CONFIG[kind].cookie)?.value;
  if (token) await sql`delete from sessions where id = ${hashToken(token)}`;
  store.set(CONFIG[kind].cookie, "", { path: CONFIG[kind].path, maxAge: 0, httpOnly: true, secure: isProduction });
}

/** Signs a user out everywhere (password change, deactivation). */
export async function revokeUserSessions(userId: number, exceptCurrent?: SessionKind) {
  let keep: string | null = null;
  if (exceptCurrent) {
    const token = (await cookies()).get(CONFIG[exceptCurrent].cookie)?.value;
    keep = token ? hashToken(token) : null;
  }
  await sql`delete from sessions where user_id = ${userId} and id is distinct from ${keep}`;
}
