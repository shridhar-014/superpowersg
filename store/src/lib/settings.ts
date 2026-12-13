import "server-only";
import { cache } from "react";
import { z } from "zod";
import { sql, type Db } from "./db";

const money = z.coerce.number().min(0).max(10_000_000);

export const settingsSchemas = {
  store: z.object({
    name: z.string().trim().min(1).max(80),
    tagline: z.string().trim().max(120).default(""),
    email: z.string().trim().max(254).default(""),
    phone: z.string().trim().max(20).default(""),
    whatsapp: z.string().trim().regex(/^\d{0,15}$/, "WhatsApp number: digits only, with country code (e.g. 919155142770).").default(""),
    address: z.string().trim().max(300).default(""),
    gstin: z.string().trim().toUpperCase().regex(/^$|^[0-9A-Z]{15}$/, "GSTIN must be 15 characters.").default(""),
    facebook: z.string().trim().regex(/^$|^https:\/\//, "Must start with https://").max(300).default(""),
    instagram: z.string().trim().regex(/^$|^https:\/\//, "Must start with https://").max(300).default(""),
    youtube: z.string().trim().regex(/^$|^https:\/\//, "Must start with https://").max(300).default(""),
  }),
  shipping: z.object({ flat_rate: money, free_above: money }),
  tax: z.object({ rate: z.coerce.number().min(0).max(40), inclusive: z.boolean(), label: z.string().trim().max(20).default("GST") }),
  payments: z.object({ cod_enabled: z.boolean(), cod_max_order: money, online_enabled: z.boolean() }),
  announcement: z.object({ enabled: z.boolean(), text: z.string().trim().max(160).default("") }),
};

export type Settings = { [K in keyof typeof settingsSchemas]: z.infer<(typeof settingsSchemas)[K]> };

export const DEFAULT_SETTINGS: Settings = {
  store: {
    name: "Jaypee Sports", tagline: "Quality Par Excellence", email: "", phone: "", whatsapp: "",
    address: "", gstin: "", facebook: "", instagram: "", youtube: "",
  },
  shipping: { flat_rate: 99, free_above: 999 },
  tax: { rate: 0, inclusive: true, label: "GST" },
  payments: { cod_enabled: true, cod_max_order: 10000, online_enabled: true },
  announcement: { enabled: false, text: "" },
};

export async function loadSettings(db: Db = sql): Promise<Settings> {
  const rows = await db<{ key: string; value: unknown }[]>`select key, value from settings`;
  const out = structuredClone(DEFAULT_SETTINGS) as Record<string, unknown>;
  for (const row of rows) {
    const schema = settingsSchemas[row.key as keyof Settings];
    if (!schema) continue;
    const parsed = schema.safeParse({ ...(out[row.key] as object), ...(row.value as object) });
    if (parsed.success) out[row.key] = parsed.data;
  }
  return out as Settings;
}

/** Per-request memoised settings for Server Components. */
export const getSettings = cache(() => loadSettings());
