import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { sql } from "../db";
import { likePattern } from "../sql-helpers";

// Storefront reads. Everything is read live from the database on each request
// (prices, stock and visibility must never be stale), deduplicated per request.

export type ProductCardData = {
  id: number;
  name: string;
  slug: string;
  brand: string | null;
  price: string;
  discounted_price: string | null;
  stock_quantity: number;
  image: string | null;
  has_variants: boolean;
  category: string;
};

const cardColumns = (s = sql) => s`
  p.id, p.name, p.slug, p.brand, p.price, p.discounted_price, p.stock_quantity, c.name as category,
  (select i.image_url from product_images i where i.product_id = p.id order by i.display_order, i.id limit 1) as image,
  exists (select 1 from product_variants v where v.product_id = p.id and v.is_active) as has_variants`;

/** Products customers may see: active product in an active category. */
const visible = () => sql`p.status = 'active' and c.status = 'active'`;

export type NavCategory = { id: number; name: string; slug: string; image_url: string | null; description: string | null; subs: { id: number; name: string; slug: string }[]; count: number };

export const getNavCategories = cache(async (): Promise<NavCategory[]> => {
  await connection();
  const rows = await sql<{ id: number; name: string; slug: string; image_url: string | null; description: string | null; parent_category_id: number | null; count: number }[]>`
    select c.id, c.name, c.slug, c.image_url, c.description, c.parent_category_id,
           (select count(*)::int from products p where (p.category_id = c.id or p.subcategory_id = c.id) and p.status = 'active') as count
      from categories c
      left join categories parent on parent.id = c.parent_category_id
     where c.status = 'active' and (parent.id is null or parent.status = 'active')
     order by c.sort_order, c.name`;
  return rows
    .filter((r) => r.parent_category_id === null)
    .map((r) => ({ ...r, subs: rows.filter((s) => s.parent_category_id === r.id).map(({ id, name, slug }) => ({ id, name, slug })) }));
});

export type ListingFilters = {
  q?: string;
  categoryId?: number;
  subcategoryId?: number;
  brands?: string[];
  min?: number;
  max?: number;
  inStock?: boolean;
  onSale?: boolean;
  sort?: string;
  page: number;
  perPage?: number;
};

export const SORTS = {
  popular: "Most popular",
  newest: "Newest first",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
} as const;

export async function listProducts(f: ListingFilters) {
  await connection();
  const perPage = f.perPage ?? 24;
  const price = sql`coalesce(p.discounted_price, p.price)`;
  const q = f.q?.trim();
  const order =
    f.sort === "price_asc" ? sql`${price} asc, p.id`
    : f.sort === "price_desc" ? sql`${price} desc, p.id`
    : f.sort === "newest" ? sql`p.created_at desc, p.id desc`
    : q ? sql`ts_rank(p.search, websearch_to_tsquery('simple', ${q})) desc, p.sold_count desc, p.id`
    : sql`p.is_bestseller desc, p.sold_count desc, p.is_featured desc, p.id`;

  const rows = await sql<(ProductCardData & { total: number })[]>`
    select ${cardColumns()}, count(*) over ()::int as total
      from products p join categories c on c.id = p.category_id
     where ${visible()}
       ${q ? sql`and (p.search @@ websearch_to_tsquery('simple', ${q}) or p.name ilike ${likePattern(q)} or p.brand ilike ${likePattern(q)} or c.name ilike ${likePattern(q)})` : sql``}
       ${f.categoryId ? sql`and p.category_id = ${f.categoryId}` : sql``}
       ${f.subcategoryId ? sql`and p.subcategory_id = ${f.subcategoryId}` : sql``}
       ${f.brands?.length ? sql`and lower(p.brand) in ${sql(f.brands.map((b) => b.toLowerCase()))}` : sql``}
       ${f.min !== undefined ? sql`and ${price} >= ${f.min}` : sql``}
       ${f.max !== undefined ? sql`and ${price} <= ${f.max}` : sql``}
       ${f.inStock ? sql`and p.stock_quantity > 0` : sql``}
       ${f.onSale ? sql`and p.discounted_price is not null` : sql``}
     order by ${order}
     limit ${perPage} offset ${(f.page - 1) * perPage}`;
  return { items: rows, total: rows[0]?.total ?? 0, pages: Math.ceil((rows[0]?.total ?? 0) / perPage) };
}

export async function listBrands(categoryId?: number) {
  await connection();
  return sql<{ brand: string; count: number }[]>`
    select p.brand, count(*)::int as count
      from products p join categories c on c.id = p.category_id
     where ${visible()} and p.brand is not null ${categoryId ? sql`and p.category_id = ${categoryId}` : sql``}
     group by p.brand order by count(*) desc, p.brand`;
}

export const getCategoryBySlug = cache(async (slug: string) => {
  await connection();
  const [cat] = await sql<{ id: number; name: string; slug: string; description: string | null; image_url: string | null; parent_category_id: number | null; parent_name: string | null; parent_slug: string | null }[]>`
    select c.id, c.name, c.slug, c.description, c.image_url, c.parent_category_id, p.name as parent_name, p.slug as parent_slug
      from categories c left join categories p on p.id = c.parent_category_id
     where c.slug = ${slug} and c.status = 'active' and (p.id is null or p.status = 'active')`;
  return cat ?? null;
});

export type ProductDetail = {
  id: number; name: string; slug: string; sku: string; short_description: string | null; description: string | null; brand: string | null;
  price: string; discounted_price: string | null; stock_quantity: number; is_bestseller: boolean; meta_title: string | null; meta_description: string | null;
  category_id: number; category_name: string; category_slug: string; subcategory_id: number | null; subcategory_name: string | null; subcategory_slug: string | null;
  images: { id: number; image_url: string; alt_text: string | null }[];
  variants: { id: number; size: string | null; colour: string | null; price: string | null; stock_quantity: number }[];
};

export const getProductBySlug = cache(async (slug: string): Promise<ProductDetail | null> => {
  await connection();
  const [p] = await sql<Omit<ProductDetail, "images" | "variants">[]>`
    select p.id, p.name, p.slug, p.sku, p.short_description, p.description, p.brand, p.price, p.discounted_price, p.stock_quantity,
           p.is_bestseller, p.meta_title, p.meta_description, p.category_id, c.name as category_name, c.slug as category_slug,
           p.subcategory_id, s.name as subcategory_name, s.slug as subcategory_slug
      from products p join categories c on c.id = p.category_id left join categories s on s.id = p.subcategory_id
     where p.slug = ${slug} and ${visible()}`;
  if (!p) return null;
  const [images, variants] = await Promise.all([
    sql<ProductDetail["images"]>`select id, image_url, alt_text from product_images where product_id = ${p.id} order by display_order, id`,
    sql<ProductDetail["variants"]>`select id, size, colour, price, stock_quantity from product_variants where product_id = ${p.id} and is_active order by id`,
  ]);
  return { ...p, images, variants };
});

export async function getRelated(p: { id: number; category_id: number; subcategory_id: number | null }, limit = 4) {
  await connection();
  return sql<ProductCardData[]>`
    select ${cardColumns()}
      from products p join categories c on c.id = p.category_id
     where ${visible()} and p.id <> ${p.id} and p.category_id = ${p.category_id}
     order by (p.subcategory_id is not distinct from ${p.subcategory_id}) desc, (p.stock_quantity > 0) desc, p.sold_count desc, p.id
     limit ${limit}`;
}

export async function getHomeShelves() {
  await connection();
  const [featured, bestsellers, newest, offers] = await Promise.all([
    sql<ProductCardData[]>`select ${cardColumns()} from products p join categories c on c.id = p.category_id
      where ${visible()} and p.is_featured order by p.updated_at desc limit 8`,
    sql<ProductCardData[]>`select ${cardColumns()} from products p join categories c on c.id = p.category_id
      where ${visible()} and (p.is_bestseller or p.sold_count > 0) order by p.sold_count desc, p.is_bestseller desc, p.id limit 8`,
    sql<ProductCardData[]>`select ${cardColumns()} from products p join categories c on c.id = p.category_id
      where ${visible()} order by p.created_at desc, p.id desc limit 8`,
    sql<ProductCardData[]>`select ${cardColumns()} from products p join categories c on c.id = p.category_id
      where ${visible()} and p.discounted_price is not null
      order by (p.price - p.discounted_price) / p.price desc limit 8`,
  ]);
  return { featured, bestsellers, newest, offers };
}

export async function getBanners() {
  await connection();
  return sql<{ id: number; title: string; subtitle: string | null; image_url: string | null; cta_label: string | null; cta_href: string | null }[]>`
    select id, title, subtitle, image_url, cta_label, cta_href from banners where status = 'active' order by sort_order, id limit 6`;
}

export async function getTestimonials() {
  await connection();
  return sql<{ id: number; name: string; location: string | null; quote: string; rating: number }[]>`
    select id, name, location, quote, rating from testimonials where status = 'active' order by sort_order, id limit 6`;
}

export async function getProductsByIds(ids: number[]) {
  if (ids.length === 0) return [];
  await connection();
  return sql<ProductCardData[]>`
    select ${cardColumns()} from products p join categories c on c.id = p.category_id where ${visible()} and p.id in ${sql(ids)}`;
}
