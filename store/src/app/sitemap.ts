import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { siteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // always generated from the live catalogue, never at build time
  const base = siteUrl();
  const [categories, products] = await Promise.all([
    sql<{ slug: string; updated_at: Date }[]>`
      select c.slug, c.updated_at from categories c left join categories p on p.id = c.parent_category_id
       where c.status = 'active' and (p.id is null or p.status = 'active')`,
    sql<{ slug: string; updated_at: Date; image: string | null }[]>`
      select p.slug, p.updated_at,
             (select i.image_url from product_images i where i.product_id = p.id order by i.display_order, i.id limit 1) as image
        from products p join categories c on c.id = p.category_id
       where p.status = 'active' and c.status = 'active' order by p.id limit 45000`,
  ]);
  const abs = (u: string) => (u.startsWith("http") ? u : `${base}${u}`);
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/shop`, changeFrequency: "daily", priority: 0.9 },
    ...categories.map((c) => ({ url: `${base}/category/${c.slug}`, lastModified: c.updated_at, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...products.map((p) => ({ url: `${base}/product/${p.slug}`, lastModified: p.updated_at, changeFrequency: "weekly" as const, priority: 0.7, images: p.image ? [abs(p.image)] : undefined })),
    ...["shipping", "returns", "privacy", "terms", "contact"].map((s) => ({ url: `${base}/policies/${s}`, changeFrequency: "monthly" as const, priority: 0.3 })),
    { url: `${base}/track`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
