import "server-only";
import { cookies } from "next/headers";
import { isProduction } from "./env";
import { normaliseLines, type CartLine } from "./orders";

// The cart lives in an httpOnly cookie as [[productId, variantId|0, qty], …].
// It only holds IDs and quantities: prices, stock and availability are always
// re-read from the database, so tampering with it can't change what you pay.

const CART_COOKIE = "jp_cart";
const COUPON_COOKIE = "jp_coupon";
const MAX_AGE = 60 * 60 * 24 * 30;

export async function readCart(): Promise<CartLine[]> {
  const raw = (await cookies()).get(CART_COOKIE)?.value;
  if (!raw || raw.length > 3000) return [];
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return normaliseLines(
      data
        .filter((r): r is [number, number, number] => Array.isArray(r) && r.length === 3 && r.every((n) => Number.isInteger(n)))
        .map(([p, v, q]) => ({ productId: p, variantId: v > 0 ? v : null, quantity: q })),
    );
  } catch {
    return [];
  }
}

export async function writeCart(lines: CartLine[]) {
  const clean = normaliseLines(lines);
  const store = await cookies();
  if (clean.length === 0) {
    store.set(CART_COOKIE, "", { path: "/", maxAge: 0 });
    return;
  }
  store.set(CART_COOKIE, JSON.stringify(clean.map((l) => [l.productId, l.variantId ?? 0, l.quantity])), {
    path: "/",
    maxAge: MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
  });
}

export async function cartCount(): Promise<number> {
  return (await readCart()).reduce((n, l) => n + l.quantity, 0);
}

export async function readCoupon(): Promise<string | null> {
  const v = (await cookies()).get(COUPON_COOKIE)?.value ?? "";
  return /^[A-Z0-9_-]{3,32}$/.test(v) ? v : null;
}

export async function writeCoupon(code: string | null) {
  const store = await cookies();
  if (!code) store.set(COUPON_COOKIE, "", { path: "/", maxAge: 0 });
  else store.set(COUPON_COOKIE, code, { path: "/", maxAge: MAX_AGE, httpOnly: true, sameSite: "lax", secure: isProduction });
}
