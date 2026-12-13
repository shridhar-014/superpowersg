import { expect, test, type Page } from "@playwright/test";

// Customer journey against the seeded catalogue: browse, cart, guest COD
// checkout, order privacy, tracking, account, addresses, wishlist, cancel.

test.describe.configure({ mode: "serial" });

let page: Page;
let simpleProduct = "";
let sizedProduct = "";
let orderUrl = "";
const stamp = Date.now();

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});
test.afterAll(async () => page.close());

test("homepage shows categories and products from the database", async () => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Shop by sport" })).toBeVisible();
  const links = page.locator('main a[href^="/product/"]');
  await expect(links.first()).toBeVisible();
  // Pick an in-stock product without sizes and one with sizes for later steps.
  await page.goto("/shop?stock=1");
  await expect(page.locator('main a[href^="/product/"]').first()).toBeVisible();
  const hrefs = await page.locator('main a[href^="/product/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
  for (const href of hrefs) {
    await page.goto(href);
    await expect(page.getByRole("button", { name: "Add to cart" })).toBeVisible();
    const sized = (await page.getByRole("group", { name: "Quantity" }).count()) > 0 && (await page.locator("legend", { hasText: "Size" }).count()) > 0;
    if (sized && !sizedProduct) sizedProduct = href;
    if (!sized && !simpleProduct) simpleProduct = href;
    if (simpleProduct && sizedProduct) break;
  }
  expect(simpleProduct, "need an in-stock product without sizes").not.toBe("");
});

test("search and filters", async () => {
  await page.goto("/");
  await page.locator("#q-header").fill("ball");
  await page.locator("#q-header").press("Enter");
  await expect(page).toHaveURL(/\/shop\?q=ball/);
  await expect(page.getByText(/products? for/).first()).toBeVisible();
  await page.goto("/shop");
  await page.locator("aside input[name=stock]").check();
  await page.locator("aside button", { hasText: "Apply filters" }).click();
  await expect(page).toHaveURL(/stock=1/);
  await page.selectOption("select[name=sort]", "price_asc");
  await expect(page).toHaveURL(/sort=price_asc/);
});

test("add to cart, change quantity, invalid coupon", async () => {
  await page.goto(simpleProduct);
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to cart").first()).toBeVisible();
  await expect(page.getByTestId("cart-count")).toHaveText("2");
  if (sizedProduct) {
    await page.goto(sizedProduct);
    await expect(page.getByRole("button", { name: "Add to cart" })).toBeDisabled();
    await page.locator("fieldset").filter({ hasText: "Size" }).locator("button:not([disabled])").first().click();
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByText("Added to cart").first()).toBeVisible();
  }
  await page.goto("/cart");
  await page.locator("select[name=quantity]").first().selectOption("1");
  await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
  await page.locator("#coupon_code").fill(`NOPE${stamp}`.slice(0, 20));
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText(/not valid/).first()).toBeVisible();
});

test("guest Cash-on-Delivery checkout", async () => {
  await page.goto("/checkout");
  await page.fill("input[name=name]", "E2E Buyer");
  await page.fill("input[name=phone]", "12345");
  await page.getByRole("button", { name: /Place order|Pay/ }).click();
  await expect(page.getByText("Please check the highlighted fields.").first()).toBeVisible();
  await expect(page.locator("input[name=name]")).toHaveValue("E2E Buyer");
  await page.fill("input[name=phone]", "9876543210");
  await page.fill("input[name=email]", `e2e-${stamp}@example.com`);
  await page.fill("textarea[name=address_line]", "12 Main Road, Near Park");
  await page.fill("input[name=city]", "Ranchi");
  await page.fill("input[name=postal_code]", "834001");
  await page.locator("input[value=cod]").check();
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect(page).toHaveURL(/\/order\/JPS\d{4}-\d+\?t=/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Your order has been placed." })).toBeVisible();
  await expect(page.getByTestId("cart-count")).toHaveCount(0);
  orderUrl = page.url();
});

test("orders are private without the access link", async () => {
  const u = new URL(orderUrl);
  await page.goto(u.pathname);
  await expect(page.getByText("We couldn't find that page").first()).toBeVisible();
  await page.goto(`${u.pathname}?t=wrong`);
  await expect(page.getByText("We couldn't find that page").first()).toBeVisible();
  await expect(page.getByText("Delivery to")).toHaveCount(0);
});

test("track order by number and phone", async () => {
  await page.goto("/track");
  await page.fill("input[name=order_number]", new URL(orderUrl).pathname.split("/").pop()!);
  await page.fill("input[name=contact]", "+91 98765 43210");
  await page.getByRole("button", { name: "Track order" }).click();
  await expect(page).toHaveURL(/\/order\/JPS.*t=/);
});

test("register, save an address, wishlist, order and cancel", async () => {
  await page.goto("/register");
  await page.fill("input[name=name]", "Asha E2E");
  await page.fill("input[name=email]", `asha-${stamp}@example.com`);
  await page.fill("input[name=phone]", "9123456780");
  await page.fill("input[name=password]", "goodpass123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Hi, Asha" })).toBeVisible();

  await page.goto("/account/addresses");
  await page.fill("input[name=label]", "Home");
  await page.fill("input[name=full_name]", "Asha E2E");
  await page.fill("input[name=phone]", "9123456780");
  await page.fill("input[name=postal_code]", "834002");
  await page.fill("textarea[name=address_line]", "45 Station Road, Doranda");
  await page.fill("input[name=city]", "Ranchi");
  await page.getByRole("button", { name: "Add address" }).click();
  await expect(page.getByText("Address saved.").first()).toBeVisible();

  await page.goto(simpleProduct);
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page.getByRole("button", { name: "Saved to wishlist" })).toBeVisible();
  await page.goto("/account/wishlist");
  await expect(page.locator('main a[href^="/product/"]').first()).toBeVisible();

  await page.goto(simpleProduct);
  await page.getByRole("button", { name: "Buy now" }).click();
  await expect(page).toHaveURL(/\/checkout/);
  await expect(page.locator("input[name=city]")).toHaveValue("Ranchi");
  await page.locator("input[value=cod]").check();
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect(page).toHaveURL(/\/order\/JPS/, { timeout: 20_000 });
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("This order was cancelled.").first()).toBeVisible();
});

test("signed-out visitors are sent to sign in; admin is protected", async ({ browser }) => {
  const anon = await browser.newPage();
  await anon.goto("/account/orders");
  await expect(anon).toHaveURL(/\/login\?next=%2Faccount%2Forders/);
  await anon.goto("/admin/products");
  await expect(anon).toHaveURL(/\/admin\/login/);
  await anon.close();
  // A signed-in customer is not an admin.
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("SEO basics", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/product/");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
  await page.goto(simpleProduct);
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
});
