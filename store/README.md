# Jaypee Sports online store

The online shop for Jaypee Sports (Ranchi and Kolkata). Customers browse,
search, order and pay. The owner runs everything (products, prices, photos,
stock, orders, customers, coupons, banners, delivery charges, tax) from a
private admin panel at `/admin`. No code changes are needed.

- **Website:** Next.js 16 (React 19) with Tailwind CSS, hosted on **Vercel**
- **Database:** PostgreSQL on **Supabase**. Product photos go in Supabase Storage.
- **Payments:** Cash on Delivery works out of the box. Online payments (UPI,
  cards, netbanking, wallets) use **Razorpay**.
- **Email (optional):** order confirmations and status updates use **Resend**.

This guide has five parts:
1. [Put the shop online](#part-1-put-the-shop-online), done once
2. [Before you open the shop](#part-2-before-you-open-the-shop)
3. [Running the shop day to day](#part-3-running-the-shop-day-to-day)
4. [How the shop is kept secure](#part-4-how-the-shop-is-kept-secure)
5. [Developer notes](#part-5-developer-notes)

---

## Part 1: Put the shop online

You need four free accounts:
- **GitHub**: you already have this. The code lives in this repository.
- **Supabase**: https://supabase.com, for the database and photos.
- **Vercel**: https://vercel.com, to host the website. Sign up with your GitHub account.
- **Razorpay**: https://razorpay.com, for online payments. This is optional, and you can add it later.

Allow about an hour. Keep a private note of every password and key you create.
Never paste them into chats, emails or the code.

### Step 1: Create the database (Supabase)

1. In Supabase, click **New project**.
   - Name: `jaypee-store`
   - Region: **South Asia (Mumbai)**
   - Create a strong **database password** and save it.
2. When the project is ready, click **Connect** at the top of the dashboard. You need two connection strings:
   - **Transaction pooler** (ends in `:6543/postgres`). The website uses this one.
   - **Session pooler** (ends in `:5432/postgres`). You use this once, for the set-up commands in Step 2.

   In both, replace `[YOUR-PASSWORD]` with your database password. If the password contains symbols such as `@ # / ? %`, either pick one without symbols or URL-encode them (`@` becomes `%40`).
3. Go to **Storage** and click **New bucket**.
   - Name: `product-images`
   - Turn **Public bucket** on, so shoppers can see photos.
4. Go to **Project Settings → API Keys** and copy:
   - the **Project URL**, which looks like `https://abcd1234.supabase.co`
   - a **secret key** (`sb_secret_…`), or the legacy **service_role** key

   This key has full access. It only ever goes into Vercel's settings, never into the website code.

> The free Supabase plan is fine to start. It pauses a project after a week with
> no activity, and it has no automatic backups. Once real orders are coming in,
> the Pro plan is worth it for daily backups and no pausing.

### Step 2: Set up the tables, categories and admin login (one time)

This runs from any computer with **Node.js 20 or newer** (https://nodejs.org).
A developer can do it for you in five minutes.

```bash
git clone https://github.com/shridhar-014/superpowersg.git
cd superpowersg/store
npm ci

# Use the SESSION pooler string (port 5432) from Step 1 for these three commands.
export DATABASE_URL='postgresql://postgres.abcd1234:YOUR-PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres'

npm run db:migrate   # creates every table and locks them down
npm run db:seed      # adds the 13 categories, starting products, banners and default settings
ADMIN_EMAIL='you@example.com' ADMIN_PASSWORD='a-long-passphrase-you-will-remember' ADMIN_NAME='Owner' npm run admin:create
```

- The admin password must be at least 12 characters. A short sentence works well.
- All three commands are safe to run again. `db:seed` never overwrites anything you have changed.
- To reset a forgotten admin password, run `admin:create` again with the same email and a new password. This also signs that account out everywhere.
- To add a second admin (for example a shop manager), run `admin:create` with their email.

### Step 3: Put the website on Vercel

1. In Vercel, click **Add New → Project** and import the `superpowersg` repository.
2. Set **Root Directory** to `store`. This step is important. The framework (Next.js) is detected automatically.
3. Open **Environment Variables** and add these. The full list, with explanations, is in [`.env.example`](.env.example).

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the **Transaction pooler** string (port **6543**) |
   | `SITE_URL` | `https://shop.jaypeesports.in`, or the `…vercel.app` address until the domain is connected |
   | `SUPABASE_URL` | the Project URL from Step 1 |
   | `SUPABASE_SERVICE_ROLE_KEY` | the secret key from Step 1 |
   | `SUPABASE_STORAGE_BUCKET` | `product-images` |
   | `CRON_SECRET` | any random text of 32+ characters (for example, run `openssl rand -hex 32`) |

   Add the Razorpay and Resend variables later, when you set those up.
4. Click **Deploy**.

**Good to know:**
- **Changing settings:** after you change any environment variable, open **Deployments**, click the three dots on the latest one and choose **Redeploy**. Changes only apply to new deployments.
- **Server location:** the website's server functions run in Mumbai (`bom1`, set in `vercel.json`), next to the database, so pages load quickly.
- **Unpaid orders:** a scheduled job (`vercel.json`) runs once a night at 03:00 IST. It cancels online orders that were never paid and returns their stock. The free Vercel plan only allows daily jobs, so the shop also does this clean-up whenever someone adds to cart or checks out. An unpaid order never holds stock for more than 30 minutes.
- **Production branch:** Vercel builds the live site from the `main` branch. Until the `store` folder is merged into `main`, open **Settings → Git** and set the production branch to the branch that has it.

### Step 4: Connect `shop.jaypeesports.in` (GoDaddy)

Your portfolio site stays at `jaypeesports.in`. The shop gets its own sub-domain.

1. In Vercel, go to **Project → Settings → Domains**, add `shop.jaypeesports.in`, and keep the page open.
2. In GoDaddy, go to **My Products → jaypeesports.in → DNS → Add New Record**:
   - Type: **CNAME**
   - Name: `shop`
   - Value: the exact target Vercel shows (something like `xxxx.vercel-dns-0xx.com`)
   - TTL: 1 hour
3. Within a few minutes Vercel shows **Valid Configuration** and issues the HTTPS certificate itself.
4. Change `SITE_URL` in Vercel to `https://shop.jaypeesports.in` and **Redeploy**.
5. Add a **Shop** button on the portfolio site that links to the shop.

Do not change the existing A records or the `www` record. They keep the portfolio site working.

> **Full move instead (optional):** to make `jaypeesports.in` itself the shop,
> add the apex domain in Vercel, replace the four GitHub A records in GoDaddy
> with the A record Vercel shows, and point `www` at Vercel. The portfolio
> pages would then no longer be online.

### Step 5: Turn on online payments (Razorpay)

Cash on Delivery works without this step.

1. In the Razorpay Dashboard, switch to **Test Mode**. Go to **Account & Settings → API Keys → Generate Key**.
   - Add the **Key ID** to Vercel as `RAZORPAY_KEY_ID` (`rzp_test_…`).
   - Add the **Key Secret** as `RAZORPAY_KEY_SECRET`.
2. Go to **Account & Settings → Webhooks → Add New Webhook**:
   - URL: `https://shop.jaypeesports.in/api/payments/razorpay/webhook`
   - Secret: make up a long random string, and add the same value to Vercel as `RAZORPAY_WEBHOOK_SECRET`.
   - Active events: tick `payment.captured`, `payment.failed` and `order.paid`.
3. Under **Account & Settings → Payment capture**, make sure payments are **captured automatically**.
4. Redeploy, then place a test order. Razorpay's test page lists test card and UPI details.
5. After Razorpay approves your KYC, switch to **Live Mode**:
   - Generate live keys (`rzp_live_…`) and replace the test keys in Vercel.
   - Add the webhook again in Live Mode, then redeploy.

**How payment works:**
- An order only counts as paid after the server checks the payment with Razorpay. A customer cannot fake a payment from the browser.
- If a customer closes the payment window, the order waits 30 minutes. During that time they can pay from the order page; after that, it cancels automatically.

### Step 6: Order emails (optional)

1. Create a Resend account (https://resend.com). Add the domain `jaypeesports.in` and enter the DNS records it shows in GoDaddy.
2. Add these in Vercel, then redeploy:
   - `RESEND_API_KEY`
   - `EMAIL_FROM`, for example `Jaypee Sports <orders@jaypeesports.in>`
   - `ORDER_NOTIFY_EMAIL`: the inbox that should get "new order" alerts

Customers then receive an order confirmation and updates when an order is confirmed, shipped, delivered, cancelled or refunded.

Without email set up, orders still work. Customers see everything on their order page and can use **Track order**.

---

## Part 2: Before you open the shop

Sign in at `https://shop.jaypeesports.in/admin` and work through this list:

- [ ] **Settings → Store details:** check the address, phone, email, WhatsApp, social links and GSTIN.
- [ ] **Settings → Shipping, Tax, Payments.** The starting values are:
  - ₹99 delivery, free above ₹999
  - GST 12%, included in prices
  - COD allowed up to ₹10,000

  **Check the GST rate with your accountant.**
- [ ] **Policy pages.** Read Shipping, Returns, Privacy and Terms in the shop footer. They use your settings automatically. To change the wording itself, ask a developer.
- [ ] **Products.** The starting list comes from your price sheet, with placeholder stock (20 each).
  - Add photos to every product.
  - Set real prices and stock.
  - Mark anything you don't sell as **Inactive**.
- [ ] **Categories.** Several categories have no products yet. Add products to them, or mark them inactive so they're hidden.
- [ ] **Coupons.** `WELCOME10` (10% off above ₹999, max ₹300) is ready but **inactive**. Switch it on when you want it.
- [ ] **Banners & reviews.** Replace the starting banners and add real customer reviews. The reviews section stays hidden until you add some.
- [ ] **Test orders.**
  - Place one COD order and one online test order.
  - Move them through the statuses in **Orders**, then cancel them. Stock comes back automatically.

---

## Part 3: Running the shop day to day

Everything is at **`/admin`**. It works on a phone too. Changes appear on the shop straight away.

| Section | What you do there |
|---|---|
| **Dashboard** | Today's and this month's sales, a 14-day sales chart, pending orders, recent orders, low-stock alerts and the last 30 days' best sellers. |
| **Orders** | See every order. Move it through **Pending → Confirmed → Processing → Shipped → Delivered**, add the courier and tracking number, cancel, or mark refunded. Cancelling or refunding puts the stock back (you choose for refunds). The menu badge shows how many orders are pending. |
| **Products** | Add, edit, hide or delete products. Set the name, description, brand, prices (MRP and selling price; the discount % is worked out for you), SKU, photos (choose which one is the main photo), sizes and colours with their own stock, "featured on homepage" and "best seller" flags, and search-engine text. New products appear under **New arrivals** automatically. |
| **Categories** | Add categories and sub-categories with images, and change their order. A category that still has products **cannot be deleted by accident**: move its products to another category first, or type `DELETE` to confirm that its products should be deleted too. |
| **Inventory** | Low-stock list, quick stock adjustments (restock, adjustment, damage, return) with a note, and the full stock history. Stock goes down automatically when an order is placed, and nobody can buy more than you have. |
| **Customers** | Customer details, addresses, order history and total spend. You can disable an account so it can't sign in. |
| **Coupons** | Percentage or fixed-amount codes, with minimum order value, maximum discount, start and end dates, and usage limits. |
| **Banners & reviews** | Homepage promo banners and customer testimonials. |
| **Settings** | Store details, delivery charges, tax, payment options (COD on/off, COD limit, online on/off), and the announcement bar. |
| **Audit log** | A permanent record of who changed what and when: products, prices, stock, orders, settings and admin sign-ins. Nobody can edit or delete it, including admins. |

**Refunds for online payments:** marking an order **Refunded** records the refund
and restocks the items, but it does **not** send money back. Issue the refund itself
from the Razorpay Dashboard (**Transactions → Payments → the payment → Refund**).

---

## Part 4: How the shop is kept secure

- **Admin sign-in is separate from customer sign-in.**
  - Every admin page and every admin action checks on the server that the person is a signed-in admin. A customer account cannot reach them.
  - Admin sessions expire after 12 hours.
  - Repeated wrong passwords are slowed down. The limit is per email and per network address.
- **Passwords are never stored.** Only a one-way scrypt hash is kept. Sessions are random tokens, and the database stores just a fingerprint of each one.
- **The database is locked down.**
  - Row-level security is on for every table, and Supabase's public API roles have no access at all.
  - Only the website's server, using the private connection string, can read or write data.
- **All input is checked.**
  - Every form is validated on the server.
  - All database queries use parameters, so SQL injection isn't possible.
  - Uploaded photos are re-encoded, which strips hidden data and rejects files that aren't real images.
- **Prices are worked out on the server** from the database. A shopper cannot change a price, discount or delivery charge from their browser.
- **Secret keys stay on the server.** Database, Supabase, Razorpay and Resend keys are never sent to the browser.
- **Security headers** are set on every page:
  - a strict Content-Security-Policy
  - HTTPS-only (HSTS)
  - no embedding in other sites
  - forms post only to this site
- **Audit log.** Important admin actions are recorded permanently.

---

## Part 5: Developer notes

### Run it locally

You need Node 20.9+ and PostgreSQL 15+ (Docker is easiest).

```bash
docker run -d --name jaypee-pg -e POSTGRES_PASSWORD=devpass -p 5433:5432 postgres:16
docker exec jaypee-pg createdb -U postgres jaypee_dev
docker exec jaypee-pg createdb -U postgres jaypee_test

cp .env.example .env.local
# set DATABASE_URL=postgres://postgres:devpass@127.0.0.1:5433/jaypee_dev
# leave the Supabase values empty: images are then saved to ./storage-local

npm ci
npm run db:migrate && npm run db:seed
ADMIN_EMAIL=admin@example.test ADMIN_PASSWORD='local-dev-password' npm run admin:create
npm run dev          # http://localhost:3000 (shop) and http://localhost:3000/admin
```

### Checks

```bash
npm run typecheck
npm run lint
# Unit and database tests use TEST_DATABASE_URL
# (default postgres://postgres:devpass@127.0.0.1:5433/jaypee_test). Migrate it once;
# the tests empty its tables as they run, so never point it at real data.
DATABASE_URL=postgres://postgres:devpass@127.0.0.1:5433/jaypee_test npm run db:migrate
npm test
npm run build

# Browser tests against a running copy (dev or `npm run build && npm start`).
# The admin suite runs only when the admin credentials are given; it cleans up its own data.
E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… npm run e2e
```

The browser tests create real orders and accounts. Run them against a development database, never the live one.

### Layout

```
migrations/          SQL schema (applied in order by `npm run db:migrate`)
scripts/             migrate, seed, create-admin
src/proxy.ts         early redirect for signed-out visitors (the real checks live in src/lib/auth)
src/lib/             server-only core: env, db, auth, orders/pricing/inventory, storage, razorpay, email, audit
src/lib/queries/     read-only queries used by pages
src/app/(shop)/      storefront pages + server actions
src/app/admin/       admin panel pages + server actions
src/app/api/         Razorpay webhook, scheduled clean-up
src/app/media/       serves locally stored images in development
tests/               Vitest (validation, pricing, orders, payments, database rules)
e2e/                 Playwright (shop and admin journeys)
```

### Design decisions

- **Login is handled by the app**, not by Supabase Auth: scrypt hashing, sessions stored in the database, and separate admin and customer cookies. This keeps role checks in one place on the server, lets the full sign-in flow be tested against a plain PostgreSQL database, and leaves no public database API to secure. Supabase is used for PostgreSQL and file storage.
- **Money** is stored as `numeric` in the database and handled as whole paise in the code. Stock changes lock the product rows and are recorded in `inventory_logs`. An order and its stock deduction succeed or fail together.
- **Cache Components** are on. Pages are a static shell, with live data streamed in. Every admin change calls `revalidatePath`, so the storefront updates immediately.
