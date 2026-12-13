import type { Db } from "./db";

export function slugify(input: string, max = 120): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

/** Returns `base`, or `base-2`, `base-3`… — the first slug not used by another row. */
export async function uniqueSlug(db: Db, table: "products" | "categories", base: string, excludeId: number | null = null) {
  const root = slugify(base) || "item";
  const rows = await db<{ slug: string }[]>`
    select slug from ${db(table)} where (slug = ${root} or slug like ${root + "-%"}) and id is distinct from ${excludeId}`;
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(root)) return root;
  for (let i = 2; i < 1000; i++) if (!taken.has(`${root}-${i}`)) return `${root}-${i}`;
  return `${root}-${Date.now()}`;
}
