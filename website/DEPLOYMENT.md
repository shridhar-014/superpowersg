# Making jaypeesports.in live — step-by-step (no tech knowledge needed)

The website lives in the `website/` folder of this repository. It is a
static site (plain HTML/CSS/JS) — no servers, no monthly hosting bill.
It is hosted for **free** on GitHub Pages, and your GoDaddy domain
`jaypeesports.in` points to it.

There are only two one-time setups: **(A)** turn on GitHub Pages,
**(B)** point the domain from GoDaddy. About 10 minutes total.

---

## A. Turn on GitHub Pages (one time, ~2 minutes)

1. Open your repository on github.com.
2. Click **Settings** (top bar of the repo) → **Pages** (left sidebar).
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. That's it. Every time the `website/` folder changes, the site
   redeploys automatically (the workflow file is
   `.github/workflows/deploy-website.yml`).
5. After the first deploy finishes (check the **Actions** tab — green
   tick), your site is live at:
   `https://shridhar-014.github.io/superpowersg/`

> If the Actions tab shows a failed "Deploy website" run from before you
> did step 3, just open the run and press **Re-run all jobs**.

## B. Connect jaypeesports.in from GoDaddy (one time, ~8 minutes)

### Step 1 — Tell GitHub about your domain

1. Repo **Settings → Pages → Custom domain**: type `jaypeesports.in`
   and click **Save**.
2. GitHub will say "DNS check in progress" — that's expected; finish
   Step 2 below and it will resolve.

### Step 2 — Add DNS records in GoDaddy

1. Log in at godaddy.com → **My Products** → next to
   **jaypeesports.in** click **DNS** (or **Manage DNS**).
2. Delete any existing **A** record with name `@` (often a "Parked"
   record).
3. Add these **four A records** (Type: `A`, Name: `@`, TTL: default):

   | Type | Name | Value             |
   |------|------|-------------------|
   | A    | @    | 185.199.108.153   |
   | A    | @    | 185.199.109.153   |
   | A    | @    | 185.199.110.153   |
   | A    | @    | 185.199.111.153   |

4. Add one **CNAME** record so `www.jaypeesports.in` also works:

   | Type  | Name | Value                      |
   |-------|------|----------------------------|
   | CNAME | www  | shridhar-014.github.io     |

   (If a CNAME named `www` already exists, edit it to this value.)

### Step 3 — Switch on HTTPS

1. Wait 15–60 minutes for DNS to spread across the internet.
2. Back in repo **Settings → Pages**, when the DNS check shows a green
   tick, tick **Enforce HTTPS**.
3. Done — `https://jaypeesports.in` is live, secure, and free.

---

## The enquiry form (one time, ~1 minute)

The custom teamwear form (`website/teamwear.html`) and the Keep-Up game reward
(`website/play.html`) send to **shridhar.govind14.sg@gmail.com** through FormSubmit,
a free form service.

**Important:** the first time a form is used on a new page, FormSubmit may email you an
**activation link**. After publishing, send yourself one test enquiry and click the link
if it arrives. After that, enquiries come straight to your inbox.

To change the receiving email, edit `website/teamwear.html` (the
`action="https://formsubmit.co/..."` line) and `website/game.js`.

## The pages

| Page | File |
|---|---|
| Home | `index.html` |
| Shop and order | `shop.html` (products: see `SHOP-GUIDE.md`) |
| Custom teamwear and quote form | `teamwear.html` |
| Our story, events, clients | `about.html` |
| Stores and contact | `stores.html` |
| Keep-Up Challenge | `play.html` |

Every page shares `styles.css`, `catalogue.js` and `script.js`. After changing one of them,
raise the `?v=` number in the pages so visitors get the new copy.

---

## Later: moving to a dedicated repository (recommended, optional)

This repo originally holds other code. When convenient, create a fresh
repository (e.g. `jaypeesports.in`), copy the `website/` folder and the
workflow into it, and repeat sections A & B. Nothing else changes.
