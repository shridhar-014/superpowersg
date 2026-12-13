import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { sql, type Tx } from "./db";
import { applyStockChange, StockError } from "./inventory";
import { toPaise, toRupeeString, type Paise } from "./money";
import { computeTotals, unitPrice, type CouponRow, type Totals } from "./pricing";
import { loadSettings } from "./settings";
import type { OrderStatus } from "./validation";

export type CartLine = { productId: number; variantId: number | null; quantity: number };

export type CheckoutDetails = {
  name: string;
  email: string;
  phone: string;
  address_line: string;
  city: string;
  state: string;
  postal_code: string;
  notes: string | null;
  payment_method: "cod" | "online";
  coupon_code: string | null;
  save_address: boolean;
};

export type PlacedOrder = {
  id: number;
  orderNumber: string;
  accessToken: string;
  total: Paise;
  paymentMethod: "cod" | "online";
};

export class CheckoutError extends Error {
  constructor(message: string, readonly field?: string) {
    super(message);
  }
}

export const MAX_LINES = 50;
export const MAX_QTY = 100;

/** Merges duplicate lines and enforces basic limits. */
export function normaliseLines(lines: CartLine[]): CartLine[] {
  const map = new Map<string, CartLine>();
  for (const l of lines) {
    if (!Number.isInteger(l.productId) || l.productId <= 0) continue;
    if (l.variantId !== null && (!Number.isInteger(l.variantId) || l.variantId <= 0)) continue;
    const q = Math.floor(l.quantity);
    if (!(q > 0)) continue;
    const key = `${l.productId}:${l.variantId ?? 0}`;
    const prev = map.get(key);
    map.set(key, { ...l, quantity: Math.min(MAX_QTY, (prev?.quantity ?? 0) + q) });
  }
  return [...map.values()].slice(0, MAX_LINES);
}

type LockedProduct = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  price: string;
  discounted_price: string | null;
  stock_quantity: number;
  status: string;
  image_url: string | null;
};
type LockedVariant = {
  id: number;
  product_id: number;
  size: string | null;
  colour: string | null;
  sku: string;
  price: string | null;
  stock_quantity: number;
  is_active: boolean;
};

export type PricedLine = {
  line: CartLine;
  product: LockedProduct;
  variant: LockedVariant | null;
  unit: Paise;
};

async function lockAndPrice(tx: Tx, lines: CartLine[]): Promise<PricedLine[]> {
  const productIds = [...new Set(lines.map((l) => l.productId))].sort((a, b) => a - b);
  const products = await tx<LockedProduct[]>`
    select p.id, p.name, p.slug, p.sku, p.price, p.discounted_price, p.stock_quantity,
           case when c.status = 'active' then p.status else 'inactive' end as status,
           (select i.image_url from product_images i where i.product_id = p.id order by i.display_order, i.id limit 1) as image_url
      from products p join categories c on c.id = p.category_id
     where p.id in ${tx(productIds)} order by p.id for update of p`;
  const variants = await tx<LockedVariant[]>`
    select id, product_id, size, colour, sku, price, stock_quantity, is_active
      from product_variants where product_id in ${tx(productIds)} order by id for update`;

  const byId = new Map(products.map((p) => [p.id, p]));
  const priced: PricedLine[] = [];
  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product || product.status !== "active") throw new CheckoutError("An item in your cart is no longer available. Please review your cart.");
    const productVariants = variants.filter((v) => v.product_id === product.id && v.is_active);
    let variant: LockedVariant | null = null;
    if (productVariants.length > 0) {
      variant = productVariants.find((v) => v.id === line.variantId) ?? null;
      if (!variant) throw new CheckoutError(`Please choose a size/colour for ${product.name}.`);
    } else if (line.variantId !== null) {
      throw new CheckoutError(`The selected option for ${product.name} is no longer available.`);
    }
    const available = variant ? variant.stock_quantity : product.stock_quantity;
    if (available < line.quantity) {
      const label = variant ? `${product.name} (${[variant.size, variant.colour].filter(Boolean).join(" / ")})` : product.name;
      throw new CheckoutError(available === 0 ? `${label} is out of stock.` : `Only ${available} left of ${label}.`);
    }
    priced.push({ line, product, variant, unit: unitPrice(product, variant?.price) });
  }
  return priced;
}

function newOrderNumber(seq: number | string, now = new Date()) {
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `JPS${yy}${mm}-${seq}`;
}

/**
 * Places an order atomically: locks the products, re-checks price and stock on
 * the server (client prices are never trusted), applies the coupon, reserves
 * stock, and writes the order, items, payment, inventory and history rows.
 */
export async function placeOrder(input: {
  lines: CartLine[];
  details: CheckoutDetails;
  userId: number | null;
  onlinePaymentsAvailable: boolean;
}): Promise<PlacedOrder> {
  const lines = normaliseLines(input.lines);
  if (lines.length === 0) throw new CheckoutError("Your cart is empty.");
  const d = input.details;

  return sql.begin(async (tx) => {
    const settings = await loadSettings(tx);
    if (d.payment_method === "cod" && !settings.payments.cod_enabled)
      throw new CheckoutError("Cash on Delivery is currently unavailable.", "payment_method");
    if (d.payment_method === "online" && !(settings.payments.online_enabled && input.onlinePaymentsAvailable))
      throw new CheckoutError("Online payment is currently unavailable.", "payment_method");

    const priced = await lockAndPrice(tx, lines);
    const subtotal = priced.reduce((s, p) => s + p.unit * p.line.quantity, 0);

    let coupon: CouponRow | null = null;
    if (d.coupon_code) {
      [coupon] = await tx<CouponRow[]>`select * from coupons where upper(code) = upper(${d.coupon_code}) for update`;
      coupon ??= null;
      if (!coupon) throw new CheckoutError("This coupon code is not valid.", "coupon_code");
    }
    const totals = computeTotals(subtotal, settings, coupon);
    if (totals.couponError) throw new CheckoutError(totals.couponError, "coupon_code");

    if (d.payment_method === "cod" && settings.payments.cod_max_order > 0 && totals.total > settings.payments.cod_max_order * 100)
      throw new CheckoutError(`Cash on Delivery is available for orders up to ₹${settings.payments.cod_max_order}. Please pay online.`, "payment_method");

    const customerId = await findOrCreateCustomer(tx, input.userId, d);

    const [{ seq }] = await tx<{ seq: string }[]>`select nextval('order_number_seq') as seq`;
    const orderNumber = newOrderNumber(seq);
    const accessToken = randomBytes(24).toString("base64url");
    const isCod = d.payment_method === "cod";

    const [order] = await tx<{ id: number }[]>`
      insert into orders (customer_id, order_number, access_token, subtotal, discount, shipping_charge, tax, total_amount,
                          tax_inclusive, coupon_id, coupon_code, payment_method, payment_status, order_status,
                          shipping_name, shipping_phone, shipping_email, shipping_address_line, shipping_city,
                          shipping_state, shipping_postal_code, customer_notes)
      values (${customerId}, ${orderNumber}, ${accessToken}, ${toRupeeString(totals.subtotal)}, ${toRupeeString(totals.discount)},
              ${toRupeeString(totals.shipping)}, ${toRupeeString(totals.tax)}, ${toRupeeString(totals.total)},
              ${totals.taxInclusive}, ${totals.coupon?.id ?? null}, ${totals.coupon?.code ?? null}, ${d.payment_method},
              ${isCod ? "cod" : "pending"}, 'pending',
              ${d.name}, ${d.phone}, ${d.email}, ${d.address_line}, ${d.city}, ${d.state}, ${d.postal_code}, ${d.notes})
      returning id`;

    for (const p of priced) {
      await tx`insert into order_items (order_id, product_id, variant_id, product_name, product_slug, sku, size, colour,
                                        image_url, quantity, unit_price, total_price)
               values (${order.id}, ${p.product.id}, ${p.variant?.id ?? null}, ${p.product.name}, ${p.product.slug},
                       ${p.variant?.sku ?? p.product.sku}, ${p.variant?.size ?? null}, ${p.variant?.colour ?? null},
                       ${p.product.image_url}, ${p.line.quantity}, ${toRupeeString(p.unit)}, ${toRupeeString(p.unit * p.line.quantity)})`;
      await applyStockChange(tx, {
        productId: p.product.id,
        variantId: p.variant?.id ?? null,
        delta: -p.line.quantity,
        type: "sale",
        remarks: `Order ${orderNumber}`,
        orderId: order.id,
      });
      await tx`update products set sold_count = sold_count + ${p.line.quantity} where id = ${p.product.id}`;
    }

    await tx`insert into payments (order_id, payment_method, provider, amount, payment_status)
             values (${order.id}, ${d.payment_method}, ${isCod ? "none" : "razorpay"}, ${toRupeeString(totals.total)}, ${isCod ? "cod" : "pending"})`;
    if (totals.coupon) await tx`update coupons set used_count = used_count + 1 where id = ${totals.coupon.id}`;
    await tx`insert into order_status_history (order_id, from_status, to_status, note)
             values (${order.id}, null, 'pending', ${isCod ? "Order placed (Cash on Delivery)" : "Order placed — awaiting online payment"})`;

    if (d.save_address && input.userId) {
      const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from addresses where customer_id = ${customerId}`;
      const [dup] = await tx`select 1 from addresses where customer_id = ${customerId} and address_line = ${d.address_line} and postal_code = ${d.postal_code}`;
      if (!dup && n < 10) {
        await tx`insert into addresses (customer_id, full_name, phone, address_line, city, state, postal_code, is_default)
                 values (${customerId}, ${d.name}, ${d.phone}, ${d.address_line}, ${d.city}, ${d.state}, ${d.postal_code}, ${n === 0})`;
      }
    }

    return { id: order.id, orderNumber, accessToken, total: totals.total, paymentMethod: d.payment_method };
  });
}

async function findOrCreateCustomer(tx: Tx, userId: number | null, d: CheckoutDetails): Promise<number> {
  if (userId) {
    const [existing] = await tx<{ id: number }[]>`select id from customers where user_id = ${userId}`;
    if (existing) {
      await tx`update customers set phone = coalesce(phone, ${d.phone}) where id = ${existing.id}`;
      return existing.id;
    }
    const [u] = await tx<{ name: string; email: string; phone: string | null }[]>`select name, email, phone from users where id = ${userId}`;
    const [c] = await tx<{ id: number }[]>`
      insert into customers (user_id, name, email, phone) values (${userId}, ${u.name}, ${u.email}, ${u.phone ?? d.phone}) returning id`;
    return c.id;
  }
  // Guest: reuse the guest customer record for the same email so the admin sees one history.
  const [guest] = await tx<{ id: number }[]>`
    select id from customers where user_id is null and lower(email) = lower(${d.email}) order by id limit 1 for update`;
  if (guest) {
    await tx`update customers set name = ${d.name}, phone = ${d.phone} where id = ${guest.id}`;
    return guest.id;
  }
  const [c] = await tx<{ id: number }[]>`insert into customers (name, email, phone) values (${d.name}, ${d.email}, ${d.phone}) returning id`;
  return c.id;
}

/** Quote for the cart page (no locks, no writes). */
export async function quoteCart(lines: CartLine[], couponCode: string | null) {
  const clean = normaliseLines(lines);
  const settings = await loadSettings();
  if (clean.length === 0) return { items: [], totals: computeTotals(0, settings), settings };
  const ids = [...new Set(clean.map((l) => l.productId))];
  const products = await sql<(LockedProduct & { has_variants: boolean })[]>`
    select p.id, p.name, p.slug, p.sku, p.price, p.discounted_price, p.stock_quantity,
           case when c.status = 'active' then p.status else 'inactive' end as status,
           (select i.image_url from product_images i where i.product_id = p.id order by i.display_order, i.id limit 1) as image_url,
           exists (select 1 from product_variants v where v.product_id = p.id and v.is_active) as has_variants
      from products p join categories c on c.id = p.category_id where p.id in ${sql(ids)}`;
  const variants = await sql<LockedVariant[]>`
    select id, product_id, size, colour, sku, price, stock_quantity, is_active from product_variants where product_id in ${sql(ids)}`;
  const items = clean.map((line) => {
    const product = products.find((p) => p.id === line.productId) ?? null;
    const variant = line.variantId ? (variants.find((v) => v.id === line.variantId && v.product_id === line.productId) ?? null) : null;
    let problem: string | null = null;
    if (!product || product.status !== "active") problem = "No longer available";
    else if (product.has_variants && (!variant || !variant.is_active)) problem = "Option unavailable — please re-select";
    const available = variant ? variant.stock_quantity : (product?.stock_quantity ?? 0);
    if (!problem && available < line.quantity) problem = available === 0 ? "Out of stock" : `Only ${available} left`;
    const unit = product ? unitPrice(product, variant?.price) : 0;
    return { line, product, variant, unit, lineTotal: unit * line.quantity, available, problem };
  });
  const subtotal = items.filter((i) => !i.problem).reduce((s, i) => s + i.lineTotal, 0);
  let coupon: CouponRow | null = null;
  if (couponCode) [coupon] = await sql<CouponRow[]>`select * from coupons where upper(code) = upper(${couponCode})`;
  const totals: Totals = couponCode
    ? computeTotals(subtotal, settings, coupon ?? ({ status: "inactive" } as CouponRow))
    : computeTotals(subtotal, settings);
  return { items, totals, settings };
}

// ───────────────────────── order lifecycle ─────────────────────────

export const STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "processing", "cancelled"],
  confirmed: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "cancelled"],
  delivered: ["refunded"],
  cancelled: ["refunded"],
  refunded: [],
};

type OrderRow = {
  id: number;
  order_number: string;
  order_status: OrderStatus;
  payment_method: "cod" | "online";
  payment_status: string;
  stock_restored: boolean;
  coupon_id: number | null;
};

async function lockOrder(tx: Tx, orderId: number): Promise<OrderRow> {
  const [o] = await tx<OrderRow[]>`
    select id, order_number, order_status, payment_method, payment_status, stock_restored, coupon_id
      from orders where id = ${orderId} for update`;
  if (!o) throw new CheckoutError("Order not found.");
  return o;
}

async function restock(tx: Tx, order: OrderRow, type: "cancellation" | "return", userId: number | null) {
  if (order.stock_restored) return;
  const items = await tx<{ product_id: number | null; variant_id: number | null; quantity: number }[]>`
    select product_id, variant_id, quantity from order_items where order_id = ${order.id} order by product_id, variant_id`;
  for (const it of items) {
    if (!it.product_id) continue; // product was deleted; nothing to restock
    // If the variant was deleted, the product's remaining variants can't absorb it; skip safely.
    try {
      await applyStockChange(tx, {
        productId: it.product_id,
        variantId: it.variant_id,
        delta: it.quantity,
        type,
        remarks: `Order ${order.order_number} ${type === "return" ? "returned/refunded" : "cancelled"}`,
        orderId: order.id,
        userId,
      });
    } catch (e) {
      if (!(e instanceof StockError)) throw e;
    }
    await tx`update products set sold_count = greatest(sold_count - ${it.quantity}, 0) where id = ${it.product_id}`;
  }
  if (order.coupon_id) await tx`update coupons set used_count = greatest(used_count - 1, 0) where id = ${order.coupon_id}`;
  await tx`update orders set stock_restored = true where id = ${order.id}`;
}

export async function changeOrderStatus(input: {
  orderId: number;
  to: OrderStatus;
  actorUserId: number | null;
  note?: string | null;
  restock?: boolean;
  tracking?: { courier_name: string | null; tracking_number: string | null; tracking_url: string | null };
  /** Abort unless the order is still an unpaid pending online order (used by the timeout job). */
  onlyIfUnpaid?: boolean;
}) {
  return sql.begin(async (tx) => {
    const order = await lockOrder(tx, input.orderId);
    if (input.onlyIfUnpaid && (order.payment_status !== "pending" || order.order_status !== "pending"))
      throw new CheckoutError("Order was paid or changed meanwhile.");
    const from = order.order_status;
    if (from === input.to) {
      if (input.tracking) await saveTracking(tx, order.id, input.tracking);
      return { changed: false };
    }
    if (!STATUS_TRANSITIONS[from].includes(input.to))
      throw new CheckoutError(`An order that is ${from} cannot be marked ${input.to}.`);

    if (input.to === "cancelled") {
      await restock(tx, order, "cancellation", input.actorUserId);
      await tx`update orders set order_status = 'cancelled', cancelled_at = now(),
                 payment_status = case when payment_status in ('pending', 'cod') then 'failed' else payment_status end
               where id = ${order.id}`;
      await tx`update payments set payment_status = 'failed' where order_id = ${order.id} and payment_status in ('pending', 'cod')`;
    } else if (input.to === "refunded") {
      if (input.restock !== false) await restock(tx, order, "return", input.actorUserId);
      await tx`update orders set order_status = 'refunded',
                 payment_status = case when payment_status = 'paid' then 'refunded' else payment_status end
               where id = ${order.id}`;
      await tx`update payments set payment_status = 'refunded' where order_id = ${order.id} and payment_status = 'paid'`;
    } else {
      await tx`update orders set order_status = ${input.to} where id = ${order.id}`;
      if (input.to === "delivered" && order.payment_method === "cod") {
        await tx`update orders set payment_status = 'paid' where id = ${order.id}`;
        await tx`update payments set payment_status = 'paid' where order_id = ${order.id} and payment_status = 'cod'`;
      }
    }
    if (input.tracking) await saveTracking(tx, order.id, input.tracking);
    await tx`insert into order_status_history (order_id, from_status, to_status, note, created_by)
             values (${order.id}, ${from}, ${input.to}, ${input.note ?? null}, ${input.actorUserId})`;
    return { changed: true, from };
  });
}

async function saveTracking(tx: Tx, orderId: number, t: { courier_name: string | null; tracking_number: string | null; tracking_url: string | null }) {
  await tx`update orders set courier_name = ${t.courier_name}, tracking_number = ${t.tracking_number}, tracking_url = ${t.tracking_url}
           where id = ${orderId}`;
}

/** Customer self-service cancellation (only before dispatch). */
export async function cancelOwnOrder(orderId: number, customerUserId: number) {
  const [o] = await sql<{ order_status: OrderStatus; user_id: number | null }[]>`
    select o.order_status, c.user_id from orders o join customers c on c.id = o.customer_id where o.id = ${orderId}`;
  if (!o || o.user_id !== customerUserId) throw new CheckoutError("Order not found.");
  if (!["pending", "confirmed"].includes(o.order_status))
    throw new CheckoutError("This order is already being processed. Please contact us to cancel it.");
  return changeOrderStatus({ orderId, to: "cancelled", actorUserId: customerUserId, note: "Cancelled by customer" });
}

/** Marks an online order as paid. Idempotent; safe to call from both the browser callback and the webhook. */
export async function markOrderPaid(input: { providerOrderId: string; paymentId: string; amountPaise?: number; source: string }) {
  return sql.begin(async (tx) => {
    const [pay] = await tx<{ id: number; order_id: number; amount: string; payment_status: string }[]>`
      select id, order_id, amount, payment_status from payments where provider_order_id = ${input.providerOrderId} for update`;
    if (!pay) throw new CheckoutError("Payment record not found.");
    if (pay.payment_status === "paid") return { orderId: pay.order_id, alreadyPaid: true };
    if (input.amountPaise !== undefined && input.amountPaise !== toPaise(pay.amount))
      throw new CheckoutError("Paid amount does not match the order total.");
    const order = await lockOrder(tx, pay.order_id);
    await tx`update payments set payment_status = 'paid', transaction_id = ${input.paymentId},
               details = details || ${tx.json({ source: input.source, paid_at: new Date().toISOString() })}
             where id = ${pay.id}`;
    await tx`update orders set payment_status = 'paid' where id = ${order.id}`;
    if (order.order_status === "pending") {
      await tx`update orders set order_status = 'confirmed' where id = ${order.id}`;
      await tx`insert into order_status_history (order_id, from_status, to_status, note)
               values (${order.id}, 'pending', 'confirmed', 'Online payment received')`;
    } else if (order.order_status === "cancelled") {
      await tx`insert into order_status_history (order_id, from_status, to_status, note)
               values (${order.id}, 'cancelled', 'cancelled', 'Payment received after cancellation — refund required')`;
    }
    return { orderId: order.id, alreadyPaid: false };
  });
}

export async function markPaymentFailed(providerOrderId: string, reason: string) {
  await sql`update payments set details = details || ${sql.json({ last_error: reason.slice(0, 200) })}
            where provider_order_id = ${providerOrderId} and payment_status = 'pending'`;
}

/** Cancels online orders whose payment never completed, returning their stock. */
export async function releaseUnpaidOrders(olderThanMinutes = 30): Promise<number> {
  const stale = await sql<{ id: number }[]>`
    select id from orders
     where payment_method = 'online' and payment_status = 'pending' and order_status = 'pending'
       and created_at < now() - make_interval(mins => ${olderThanMinutes})
     order by id limit 200`;
  let n = 0;
  for (const o of stale) {
    try {
      await changeOrderStatus({ orderId: o.id, to: "cancelled", actorUserId: null, note: "Payment not completed in time — stock released", onlyIfUnpaid: true });
      n++;
    } catch {
      // status changed concurrently (e.g. just got paid) — skip
    }
  }
  return n;
}

export function tokensMatch(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
