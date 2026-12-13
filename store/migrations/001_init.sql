-- Jaypee Sports store — initial schema.
-- Money is numeric(12,2) in rupees. All IDs are integer identities.
-- The application connects as the table owner; Row Level Security is enabled on
-- every table with NO policies, so Supabase's public `anon` / `authenticated`
-- API roles can never read or write store data directly (see the end of file).

create extension if not exists pg_trgm;

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ───────────────────────────── users & auth ─────────────────────────────

create table users (
  id            integer generated always as identity primary key,
  name          text not null check (char_length(name) between 1 and 120),
  email         text not null check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone         text check (phone ~ '^[6-9][0-9]{9}$'),
  password_hash text not null check (password_hash like 'scrypt$%'),
  role          text not null default 'customer' check (role in ('admin', 'customer')),
  is_active     boolean not null default true,
  last_login_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index users_email_key on users (lower(email));
create index users_role_idx on users (role);
create trigger users_updated_at before update on users for each row execute function set_updated_at();

-- Session tokens live only in an httpOnly cookie; the database stores a SHA-256 hash.
create table sessions (
  id           text primary key check (char_length(id) = 64),
  user_id      integer not null references users (id) on delete cascade,
  kind         text not null check (kind in ('admin', 'customer')),
  expires_at   timestamptz not null,
  ip           text,
  user_agent   text,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index sessions_user_idx on sessions (user_id);
create index sessions_expires_idx on sessions (expires_at);

create table rate_limits (
  key          text primary key,
  count        integer not null default 0,
  window_start timestamptz not null default now()
);

-- Append-only record of admin actions (enforced by trigger below).
create table audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    integer,
  actor_email text,
  action      text not null,
  entity_type text not null,
  entity_id   text,
  details     jsonb not null default '{}'::jsonb,
  ip          text,
  created_at  timestamptz not null default now()
);
create index audit_logs_created_idx on audit_logs (created_at desc);
create index audit_logs_entity_idx on audit_logs (entity_type, entity_id);

create or replace function audit_logs_immutable() returns trigger
language plpgsql as $$
begin
  raise exception 'audit_logs is append-only';
end $$;
create trigger audit_logs_no_update before update or delete on audit_logs
  for each row execute function audit_logs_immutable();

-- ───────────────────────────── catalogue ─────────────────────────────

create table categories (
  id                 integer generated always as identity primary key,
  parent_category_id integer references categories (id) on delete restrict,
  name               text not null check (char_length(name) between 1 and 80),
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 90),
  description        text check (char_length(description) <= 2000),
  image_url          text,
  status             text not null default 'active' check (status in ('active', 'inactive')),
  sort_order         integer not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (parent_category_id is null or parent_category_id <> id)
);
create index categories_parent_idx on categories (parent_category_id);
create trigger categories_updated_at before update on categories for each row execute function set_updated_at();

create table products (
  id                  integer generated always as identity primary key,
  name                text not null check (char_length(name) between 2 and 160),
  slug                text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 180),
  sku                 text not null check (sku ~ '^[A-Z0-9][A-Z0-9-]{1,39}$'),
  short_description   text check (char_length(short_description) <= 300),
  description         text check (char_length(description) <= 10000),
  category_id         integer not null references categories (id) on delete restrict,
  subcategory_id      integer references categories (id) on delete restrict,
  brand               text check (char_length(brand) <= 60),
  price               numeric(12, 2) not null check (price > 0),
  discounted_price    numeric(12, 2) check (discounted_price > 0 and discounted_price <= price),
  stock_quantity      integer not null default 0 check (stock_quantity >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  status              text not null default 'active' check (status in ('active', 'inactive', 'draft')),
  is_featured         boolean not null default false,
  is_bestseller       boolean not null default false,
  sold_count          integer not null default 0 check (sold_count >= 0),
  meta_title          text check (char_length(meta_title) <= 120),
  meta_description    text check (char_length(meta_description) <= 300),
  search              tsvector generated always as (
                        setweight(to_tsvector('simple', coalesce(name, '')), 'A') ||
                        setweight(to_tsvector('simple', coalesce(brand, '') || ' ' || coalesce(sku, '')), 'B') ||
                        setweight(to_tsvector('simple', coalesce(short_description, '')), 'C')
                      ) stored,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create unique index products_sku_key on products (upper(sku));
create index products_category_idx on products (category_id);
create index products_subcategory_idx on products (subcategory_id);
create index products_status_created_idx on products (status, created_at desc);
create index products_featured_idx on products (is_featured) where status = 'active';
create index products_bestseller_idx on products (sold_count desc) where status = 'active';
create index products_brand_idx on products (lower(brand));
create index products_search_idx on products using gin (search);
create index products_name_trgm_idx on products using gin (name gin_trgm_ops);
create trigger products_updated_at before update on products for each row execute function set_updated_at();

create table product_images (
  id            integer generated always as identity primary key,
  product_id    integer not null references products (id) on delete cascade,
  image_url     text not null,
  storage_path  text,
  alt_text      text check (char_length(alt_text) <= 200),
  display_order integer not null default 0,
  created_at    timestamptz not null default now()
);
create index product_images_product_idx on product_images (product_id, display_order);

create table product_variants (
  id             integer generated always as identity primary key,
  product_id     integer not null references products (id) on delete cascade,
  size           text check (char_length(size) <= 30),
  colour         text check (char_length(colour) <= 40),
  sku            text not null check (sku ~ '^[A-Z0-9][A-Z0-9-]{1,49}$'),
  price          numeric(12, 2) check (price > 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (size is not null or colour is not null),
  unique nulls not distinct (product_id, size, colour)
);
create unique index product_variants_sku_key on product_variants (upper(sku));
create index product_variants_product_idx on product_variants (product_id);
create trigger product_variants_updated_at before update on product_variants for each row execute function set_updated_at();

-- When a product has variants, its stock_quantity is the sum of active variant stock.
create or replace function sync_product_stock_from_variants() returns trigger
language plpgsql as $$
declare
  pid integer := coalesce(new.product_id, old.product_id);
begin
  update products p
     set stock_quantity = coalesce((select sum(v.stock_quantity) from product_variants v
                                     where v.product_id = pid and v.is_active), 0)
   where p.id = pid;
  if tg_op = 'UPDATE' and old.product_id <> new.product_id then
    update products p
       set stock_quantity = coalesce((select sum(v.stock_quantity) from product_variants v
                                       where v.product_id = old.product_id and v.is_active), 0)
     where p.id = old.product_id;
  end if;
  return null;
end $$;
create trigger product_variants_sync_stock
  after insert or update of stock_quantity, is_active, product_id or delete on product_variants
  for each row execute function sync_product_stock_from_variants();

-- ───────────────────────────── customers ─────────────────────────────

-- A customer row exists for every buyer. user_id is null for guest checkouts.
create table customers (
  id         integer generated always as identity primary key,
  user_id    integer unique references users (id) on delete set null,
  name       text not null check (char_length(name) between 1 and 120),
  email      text not null check (char_length(email) <= 254),
  phone      text check (phone ~ '^[6-9][0-9]{9}$'),
  notes      text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customers_email_idx on customers (lower(email));
create index customers_phone_idx on customers (phone);
create trigger customers_updated_at before update on customers for each row execute function set_updated_at();

create table addresses (
  id           integer generated always as identity primary key,
  customer_id  integer not null references customers (id) on delete cascade,
  label        text check (char_length(label) <= 30),
  full_name    text not null check (char_length(full_name) between 1 and 120),
  phone        text not null check (phone ~ '^[6-9][0-9]{9}$'),
  address_line text not null check (char_length(address_line) between 5 and 300),
  city         text not null check (char_length(city) between 2 and 80),
  state        text not null check (char_length(state) between 2 and 80),
  postal_code  text not null check (postal_code ~ '^[1-9][0-9]{5}$'),
  is_default   boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index addresses_customer_idx on addresses (customer_id);
create unique index addresses_one_default on addresses (customer_id) where is_default;
create trigger addresses_updated_at before update on addresses for each row execute function set_updated_at();

create table wishlists (
  user_id    integer not null references users (id) on delete cascade,
  product_id integer not null references products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- ───────────────────────────── promotions ─────────────────────────────

create table coupons (
  id               integer generated always as identity primary key,
  code             text not null check (code ~ '^[A-Z0-9_-]{3,32}$'),
  description      text check (char_length(description) <= 200),
  discount_type    text not null check (discount_type in ('percentage', 'fixed')),
  discount_value   numeric(12, 2) not null check (discount_value > 0),
  min_order_amount numeric(12, 2) not null default 0 check (min_order_amount >= 0),
  max_discount     numeric(12, 2) check (max_discount > 0),
  usage_limit      integer check (usage_limit > 0),
  used_count       integer not null default 0 check (used_count >= 0),
  starts_at        timestamptz,
  expiry_date      timestamptz,
  status           text not null default 'active' check (status in ('active', 'inactive')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (discount_type <> 'percentage' or discount_value <= 100),
  check (expiry_date is null or starts_at is null or expiry_date > starts_at)
);
create unique index coupons_code_key on coupons (upper(code));
create trigger coupons_updated_at before update on coupons for each row execute function set_updated_at();

create table banners (
  id         integer generated always as identity primary key,
  title      text not null check (char_length(title) between 1 and 120),
  subtitle   text check (char_length(subtitle) <= 240),
  image_url  text,
  cta_label  text check (char_length(cta_label) <= 40),
  cta_href   text check (cta_href ~ '^/[A-Za-z0-9/_?=&%.-]*$'),
  status     text not null default 'active' check (status in ('active', 'inactive')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger banners_updated_at before update on banners for each row execute function set_updated_at();

create table testimonials (
  id         integer generated always as identity primary key,
  name       text not null check (char_length(name) between 1 and 80),
  location   text check (char_length(location) <= 80),
  quote      text not null check (char_length(quote) between 5 and 600),
  rating     integer not null default 5 check (rating between 1 and 5),
  status     text not null default 'active' check (status in ('active', 'inactive')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table newsletter_subscribers (
  id         integer generated always as identity primary key,
  email      text not null check (char_length(email) <= 254),
  status     text not null default 'subscribed' check (status in ('subscribed', 'unsubscribed')),
  created_at timestamptz not null default now()
);
create unique index newsletter_email_key on newsletter_subscribers (lower(email));

create table settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- ───────────────────────────── orders ─────────────────────────────

create sequence order_number_seq start 10001;

create table orders (
  id                    integer generated always as identity primary key,
  customer_id           integer not null references customers (id) on delete restrict,
  order_number          text not null unique,
  access_token          text not null check (char_length(access_token) >= 32),
  subtotal              numeric(12, 2) not null check (subtotal >= 0),
  discount              numeric(12, 2) not null default 0 check (discount >= 0),
  shipping_charge       numeric(12, 2) not null default 0 check (shipping_charge >= 0),
  tax                   numeric(12, 2) not null default 0 check (tax >= 0),
  total_amount          numeric(12, 2) not null check (total_amount >= 0),
  tax_inclusive         boolean not null default true,
  coupon_id             integer references coupons (id) on delete set null,
  coupon_code           text,
  payment_method        text not null check (payment_method in ('cod', 'online')),
  payment_status        text not null default 'pending'
                          check (payment_status in ('pending', 'paid', 'failed', 'refunded', 'cod')),
  order_status          text not null default 'pending'
                          check (order_status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  shipping_name         text not null,
  shipping_phone        text not null,
  shipping_email        text not null,
  shipping_address_line text not null,
  shipping_city         text not null,
  shipping_state        text not null,
  shipping_postal_code  text not null,
  customer_notes        text check (char_length(customer_notes) <= 500),
  courier_name          text check (char_length(courier_name) <= 80),
  tracking_number       text check (char_length(tracking_number) <= 80),
  tracking_url          text check (tracking_url ~ '^https://'),
  stock_restored        boolean not null default false,
  cancelled_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check (total_amount = subtotal - discount + shipping_charge + case when tax_inclusive then 0 else tax end)
);
create index orders_customer_idx on orders (customer_id, created_at desc);
create index orders_status_idx on orders (order_status, created_at desc);
create index orders_created_idx on orders (created_at desc);
create index orders_unpaid_online_idx on orders (created_at) where payment_method = 'online' and payment_status = 'pending';
create trigger orders_updated_at before update on orders for each row execute function set_updated_at();

create table order_items (
  id           integer generated always as identity primary key,
  order_id     integer not null references orders (id) on delete cascade,
  product_id   integer references products (id) on delete set null,
  variant_id   integer references product_variants (id) on delete set null,
  product_name text not null,
  product_slug text,
  sku          text not null,
  size         text,
  colour       text,
  image_url    text,
  quantity     integer not null check (quantity between 1 and 100),
  unit_price   numeric(12, 2) not null check (unit_price >= 0),
  total_price  numeric(12, 2) not null check (total_price >= 0),
  check (total_price = unit_price * quantity)
);
create index order_items_order_idx on order_items (order_id);
create index order_items_product_idx on order_items (product_id);

create table payments (
  id                integer generated always as identity primary key,
  order_id          integer not null references orders (id) on delete cascade,
  payment_method    text not null check (payment_method in ('cod', 'online')),
  provider          text not null default 'none' check (provider in ('none', 'razorpay')),
  provider_order_id text,
  transaction_id    text,
  amount            numeric(12, 2) not null check (amount >= 0),
  payment_status    text not null default 'pending'
                      check (payment_status in ('pending', 'paid', 'failed', 'refunded', 'cod')),
  details           jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index payments_order_idx on payments (order_id);
create unique index payments_transaction_key on payments (transaction_id) where transaction_id is not null;
create unique index payments_provider_order_key on payments (provider_order_id) where provider_order_id is not null;
create trigger payments_updated_at before update on payments for each row execute function set_updated_at();

create table order_status_history (
  id          integer generated always as identity primary key,
  order_id    integer not null references orders (id) on delete cascade,
  from_status text,
  to_status   text not null,
  note        text check (char_length(note) <= 500),
  created_by  integer references users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index order_status_history_order_idx on order_status_history (order_id, created_at);

create table inventory_logs (
  id               bigint generated always as identity primary key,
  product_id       integer references products (id) on delete set null,
  variant_id       integer references product_variants (id) on delete set null,
  product_name     text not null,
  sku              text,
  quantity_changed integer not null check (quantity_changed <> 0),
  stock_after      integer not null check (stock_after >= 0),
  movement_type    text not null check (movement_type in
                     ('initial', 'restock', 'sale', 'cancellation', 'return', 'adjustment', 'damage')),
  remarks          text check (char_length(remarks) <= 300),
  order_id         integer references orders (id) on delete set null,
  created_by       integer references users (id) on delete set null,
  created_at       timestamptz not null default now()
);
create index inventory_logs_product_idx on inventory_logs (product_id, created_at desc);
create index inventory_logs_created_idx on inventory_logs (created_at desc);

-- ───────────────────────────── access lockdown ─────────────────────────────
-- Every table: RLS on, no policies. Only the owner role the app connects with
-- (which bypasses RLS) can touch data. On Supabase, the public API roles are
-- additionally stripped of all privileges so the auto-generated REST API is inert.

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon';
    execute 'revoke all on all sequences in schema public from anon';
    execute 'revoke all on all functions in schema public from anon';
    execute 'alter default privileges in schema public revoke all on tables from anon';
    execute 'alter default privileges in schema public revoke all on sequences from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on all tables in schema public from authenticated';
    execute 'revoke all on all sequences in schema public from authenticated';
    execute 'revoke all on all functions in schema public from authenticated';
    execute 'alter default privileges in schema public revoke all on tables from authenticated';
    execute 'alter default privileges in schema public revoke all on sequences from authenticated';
  end if;
end $$;
