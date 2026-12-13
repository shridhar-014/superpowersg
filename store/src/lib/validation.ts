import { z } from "zod";

// ── shared field rules ─────────────────────────────────────────────

const trimmed = (min: number, max: number, label: string) =>
  z.string().trim().min(min, `${label} is required.`).max(max, `${label} is too long (max ${max}).`);

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter a valid email address.");

/** Indian mobile: accepts "+91 98765 43210", "098765-43210" etc., stores 10 digits. */
export const phoneField = z
  .string()
  .transform((v) => v.replace(/[\s()-]/g, "").replace(/^(\+?91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."));

export const pincodeField = z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit PIN code.");

export const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password is too long.")
  .regex(/[A-Za-z]/, "Password must contain a letter.")
  .regex(/\d/, "Password must contain a number.");

export const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .max(90)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens only.");

export const moneyField = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,2})?$/, `${label} must be a number like 499 or 499.50.`)
    .refine((v) => Number(v) > 0, `${label} must be greater than zero.`);

export const optionalMoney = (label: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null)
    .refine((v) => v === null || (/^\d{1,9}(\.\d{1,2})?$/.test(v) && Number(v) > 0), `${label} must be a positive number.`);

export const intField = (label: string, min = 0, max = 1_000_000) =>
  z.coerce
    .number({ error: `${label} must be a whole number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} must be at most ${max}.`);

/** HTML checkbox: browsers omit unticked boxes entirely, so a missing key means false. */
export const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal(""), z.null()])
  .optional()
  .transform((v) => v === "on" || v === "true" || v === "1");

export const idField = z.coerce.number().int().positive();

// ── auth ───────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Enter your password.").max(128),
});

export const registerSchema = z.object({
  name: trimmed(2, 120, "Name"),
  email: emailField,
  phone: phoneField,
  password: passwordField,
});

// ── catalogue ──────────────────────────────────────────────────────

export const categorySchema = z.object({
  name: trimmed(1, 80, "Name"),
  slug: z.union([slugField, z.literal("")]).optional(),
  description: optionalText(2000),
  parent_category_id: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v > 0), "Invalid parent category."),
  status: z.enum(["active", "inactive"]),
  sort_order: intField("Sort order", -10000, 10000).default(0),
});

export const productSchema = z
  .object({
    name: trimmed(2, 160, "Product name"),
    slug: z.union([slugField, z.literal("")]).optional(),
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9-]{1,39}$/, "SKU must be 2–40 characters: letters, numbers and hyphens."),
    short_description: optionalText(300),
    description: optionalText(10000),
    category_id: idField,
    subcategory_id: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : null))
      .refine((v) => v === null || (Number.isInteger(v) && v > 0), "Invalid sub-category."),
    brand: optionalText(60),
    price: moneyField("Price"),
    discounted_price: optionalMoney("Sale price"),
    stock_quantity: intField("Stock", 0, 1_000_000).default(0),
    low_stock_threshold: intField("Low-stock alert level", 0, 100_000).default(5),
    status: z.enum(["active", "inactive", "draft"]),
    is_featured: checkbox,
    is_bestseller: checkbox,
    meta_title: optionalText(120),
    meta_description: optionalText(300),
  })
  .refine((d) => d.discounted_price === null || Number(d.discounted_price) <= Number(d.price), {
    path: ["discounted_price"],
    message: "Sale price cannot be higher than the original price.",
  });

export const variantRowSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  size: optionalText(30),
  colour: optionalText(40),
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{1,49}$/, "Variant SKU must be letters, numbers and hyphens."),
  price: optionalMoney("Variant price"),
  stock_quantity: intField("Variant stock", 0, 1_000_000),
  is_active: z.boolean().default(true),
}).refine((v) => v.size || v.colour, { message: "Each variant needs a size or a colour.", path: ["size"] });

export const stockAdjustSchema = z.object({
  product_id: idField,
  variant_id: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null)),
  mode: z.enum(["add", "remove", "set"]),
  quantity: intField("Quantity", 0, 1_000_000),
  movement_type: z.enum(["restock", "adjustment", "damage", "return"]),
  remarks: optionalText(300),
});

export const couponSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, "Code must be 3–32 letters, numbers, - or _."),
    description: optionalText(200),
    discount_type: z.enum(["percentage", "fixed"]),
    discount_value: moneyField("Discount value"),
    min_order_amount: z.string().trim().regex(/^\d{1,9}(\.\d{1,2})?$/, "Minimum order must be a number.").default("0"),
    max_discount: optionalMoney("Maximum discount"),
    usage_limit: z
      .string()
      .optional()
      .transform((v) => (v ? Number(v) : null))
      .refine((v) => v === null || (Number.isInteger(v) && v > 0), "Usage limit must be a positive whole number."),
    // Dates come from <input type="date"> and are interpreted in India time (IST).
    starts_at: z.string().optional().transform((v) => (v ? new Date(`${v}T00:00:00+05:30`) : null)),
    expiry_date: z.string().optional().transform((v) => (v ? new Date(`${v}T23:59:59+05:30`) : null)),
    status: z.enum(["active", "inactive"]),
  })
  .refine((d) => d.discount_type !== "percentage" || Number(d.discount_value) <= 100, {
    path: ["discount_value"],
    message: "A percentage discount cannot exceed 100.",
  })
  .refine((d) => !d.starts_at || !Number.isNaN(d.starts_at.getTime()), { path: ["starts_at"], message: "Invalid start date." })
  .refine((d) => !d.expiry_date || !Number.isNaN(d.expiry_date.getTime()), { path: ["expiry_date"], message: "Invalid expiry date." })
  .refine((d) => !d.starts_at || !d.expiry_date || d.expiry_date > d.starts_at, {
    path: ["expiry_date"],
    message: "Expiry must be after the start date.",
  });

// ── customers & checkout ───────────────────────────────────────────

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;

export const addressSchema = z.object({
  label: optionalText(30),
  full_name: trimmed(2, 120, "Full name"),
  phone: phoneField,
  address_line: trimmed(5, 300, "Address"),
  city: trimmed(2, 80, "City"),
  state: z.enum(INDIAN_STATES, { error: "Choose a state." }),
  postal_code: pincodeField,
  is_default: checkbox,
});

export const checkoutSchema = z.object({
  name: trimmed(2, 120, "Full name"),
  email: emailField,
  phone: phoneField,
  address_line: trimmed(5, 300, "Address"),
  city: trimmed(2, 80, "City"),
  state: z.enum(INDIAN_STATES, { error: "Choose a state." }),
  postal_code: pincodeField,
  notes: optionalText(500),
  payment_method: z.enum(["cod", "online"], { error: "Choose a payment method." }),
  coupon_code: z
    .string()
    .trim()
    .toUpperCase()
    .max(32)
    .optional()
    .transform((v) => (v ? v : null)),
  save_address: checkbox,
});

export const bannerSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(120),
  subtitle: optionalText(240),
  cta_label: optionalText(40),
  cta_href: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .refine((v) => v === null || /^\/[A-Za-z0-9/_?=&%.-]*$/.test(v), "Link must be a page on this site, e.g. /category/football"),
  status: z.enum(["active", "inactive"]),
  sort_order: intField("Sort order", -10000, 10000).default(0),
});

export const testimonialSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(80),
  location: optionalText(80),
  quote: z.string().trim().min(5, "Quote is too short.").max(600),
  rating: intField("Rating", 1, 5),
  status: z.enum(["active", "inactive"]),
  sort_order: intField("Sort order", -10000, 10000).default(0),
});

export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Field errors keyed by field name, for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_form");
    out[key] ??= issue.message;
  }
  return out;
}

/** FormData → plain object of strings (ignores File entries). */
export function formToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$ACTION")) out[k] = v;
  return out;
}
