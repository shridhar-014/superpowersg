"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/ui/form";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/dal";
import { sql } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { settingsSchemas, type Settings } from "@/lib/settings";
import { fieldErrors } from "@/lib/validation";

const BOOLEAN_FIELDS = new Set(["inclusive", "cod_enabled", "online_enabled", "enabled"]);

export async function saveSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const group = String(fd.get("group")) as keyof Settings;
  const schema = settingsSchemas[group];
  if (!schema) return { message: "Unknown settings section." };

  const raw: Record<string, unknown> = {};
  for (const key of Object.keys(schema.shape)) {
    raw[key] = BOOLEAN_FIELDS.has(key) ? fd.get(key) === "on" : (fd.get(key) ?? undefined);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };

  await sql.begin(async (tx) => {
    const [old] = await tx<{ value: unknown }[]>`select value from settings where key = ${group}`;
    await tx`insert into settings (key, value, updated_at) values (${group}, ${tx.json(parsed.data as never)}, now())
             on conflict (key) do update set value = excluded.value, updated_at = now()`;
    await audit(tx, admin, "settings.update", "settings", group, { before: old?.value ?? null, after: parsed.data }, await clientIp());
  });
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved. The store uses them immediately." };
}
