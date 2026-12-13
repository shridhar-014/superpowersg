import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

// Admin journey: categories, product CRUD with image upload, live storefront
// updates, stock adjustment, category-deletion safeguards, order workflow,
// audit log and sign-out. Creates its own data and deletes it again.

const EMAIL = process.env.E2E_ADMIN_EMAIL;
const PASSWORD = process.env.E2E_ADMIN_PASSWORD;
const IMAGE = path.join(__dirname, "..", "public", "seed", "showcase-1.jpg");

test.describe.configure({ mode: "serial" });
test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run the admin suite.");

let admin: Page;
let shop: Page;
const stamp = Date.now().toString().slice(-6);
const catName = `E2E Sport ${stamp}`;
const subName = `E2E Sub ${stamp}`;
const prodName = `E2E Product ${stamp}`;
let productId = "";
let productUrl = "";

test.beforeAll(async ({ browser }) => {
  admin = await browser.newPage();
  admin.on("dialog", (d) => d.accept());
  shop = await (await browser.newContext()).newPage();
});
test.afterAll(async () => {
  await admin.close();
  await shop.close();
});

test("rejects a wrong password, then signs in", async () => {
  await admin.goto("/admin/login");
  await admin.fill("input[name=email]", EMAIL!);
  await admin.fill("input[name=password]", "definitely-wrong-password");
  await admin.getByRole("button", { name: /sign in/i }).click();
  await expect(admin.getByText("Incorrect email or password.").first()).toBeVisible();
  await admin.fill("input[name=password]", PASSWORD!);
  await admin.getByRole("button", { name: /sign in/i }).click();
  await expect(admin).toHaveURL(/\/admin$/);
});

test("creates a category with image and a sub-category; shop shows it", async () => {
  await admin.goto("/admin/categories/new");
  await admin.fill("input[name=name]", catName);
  await admin.fill("textarea[name=description]", "Created by the end-to-end test.");
  await admin.setInputFiles("input[name=image]", IMAGE);
  await admin.getByRole("button", { name: "Create category" }).click();
  await expect(admin.getByText("Category created.").first()).toBeVisible({ timeout: 20_000 });
  await admin.goto("/admin/categories/new");
  await admin.fill("input[name=name]", subName);
  await admin.selectOption("select[name=parent_category_id]", { label: catName });
  await admin.getByRole("button", { name: "Create category" }).click();
  await expect(admin.getByText("Category created.").first()).toBeVisible({ timeout: 20_000 });
  await shop.goto("/");
  await expect(shop.getByRole("link", { name: new RegExp(catName) }).first()).toBeVisible();
});

test("creates a product with an image and discount; it is live at once", async () => {
  await admin.goto("/admin/products/new");
  await admin.fill("input[name=name]", prodName);
  await admin.fill("input[name=sku]", `E2E-${stamp}`);
  await admin.fill("input[name=brand]", "Jaypee Sports");
  await admin.selectOption("select[name=category_id]", { label: catName });
  await admin.selectOption("select[name=subcategory_id]", { label: subName });
  await admin.fill("input[name=price]", "2500");
  await admin.fill("input[name=discounted_price]", "1999");
  await admin.fill("input[name=stock_quantity]", "5");
  await admin.setInputFiles("input[name=images]", IMAGE);
  await admin.getByRole("button", { name: "Create product" }).click();
  await expect(admin).toHaveURL(/\/admin\/products\/\d+\?created=/, { timeout: 30_000 });
  productId = admin.url().match(/products\/(\d+)/)![1];

  await shop.goto(`/category/${catName.toLowerCase().replace(/\s+/g, "-")}`);
  await shop.getByRole("link", { name: prodName }).first().click();
  await expect(shop).toHaveURL(/\/product\//);
  await expect(shop.getByRole("heading", { name: prodName })).toBeVisible();
  await expect(shop.getByText("20% off").first()).toBeVisible();
  productUrl = shop.url();
  const src = await shop.locator("main img").first().getAttribute("src");
  expect((await shop.request.get(new URL(src!, shop.url()).toString())).status()).toBe(200);
});

test("edits the price; storefront updates immediately", async () => {
  await admin.goto(`/admin/products/${productId}`);
  await admin.fill("input[name=discounted_price]", "1799");
  await admin.getByRole("button", { name: "Save changes" }).click();
  await expect(admin.getByText("Product saved.").first()).toBeVisible();
  await shop.goto(productUrl);
  await expect(shop.getByText("₹1,799").first()).toBeVisible();
});

test("rejects a sale price above the MRP", async () => {
  await admin.goto(`/admin/products/${productId}`);
  await admin.fill("input[name=discounted_price]", "9999");
  await admin.getByRole("button", { name: "Save changes" }).click();
  await expect(admin.getByText("Sale price cannot be higher than the original price.").first()).toBeVisible();
});

test("adjusts stock with a logged movement", async () => {
  await admin.goto(`/admin/inventory?product=${productId}`);
  const form = admin.locator("form", { has: admin.getByRole("button", { name: "Update stock" }) });
  await form.locator("input[name=quantity]").fill("10");
  await form.getByRole("button", { name: "Update stock" }).click();
  await expect(admin.getByText("now 15 in stock").first()).toBeVisible();
});

test("won't delete a category with products until they are handled", async () => {
  await admin.goto("/admin/categories");
  await admin.getByRole("link", { name: subName }).first().click();
  await admin.locator("input[value=delete_products]").check();
  await admin.getByRole("button", { name: "Delete category" }).click();
  await expect(admin.getByText(/Type DELETE/).first()).toBeVisible();
  await shop.goto(productUrl);
  await expect(shop.getByRole("heading", { name: prodName })).toBeVisible();
  // Move the products to the parent and delete the sub-category.
  await admin.locator("input[value=move]").check();
  await admin.getByRole("button", { name: "Delete category" }).click();
  await expect(admin).toHaveURL(/\/admin\/categories\?deleted=1/);
  await shop.goto(productUrl);
  await expect(shop.getByRole("heading", { name: prodName })).toBeVisible();
});

test("deactivating hides the product; deleting removes it", async () => {
  await admin.goto(`/admin/products/${productId}`);
  await admin.selectOption("select[name=status]", "inactive");
  await admin.getByRole("button", { name: "Save changes" }).click();
  await expect(admin.getByText("Product saved.").first()).toBeVisible();
  await shop.goto(productUrl);
  await expect(shop.getByText("We couldn't find that page").first()).toBeVisible();
  await admin.getByRole("button", { name: "Delete permanently" }).click();
  await expect(admin).toHaveURL(/\/admin\/products(\?.*)?$/);
  await expect(admin.getByRole("link", { name: prodName })).toHaveCount(0);
  await admin.goto("/admin/categories");
  await admin.getByRole("link", { name: catName, exact: true }).first().click();
  await admin.getByRole("button", { name: "Delete category" }).click();
  await expect(admin).toHaveURL(/\/admin\/categories\?deleted=1/);
});

test("moves an order through confirm, ship (tracking required) and deliver", async () => {
  await admin.goto("/admin/orders?status=pending");
  const first = admin.locator('main a[href^="/admin/orders/"]').first();
  await first.waitFor({ timeout: 10_000 }).catch(() => {});
  test.skip((await first.count()) === 0, "No pending order to work with (run the shop suite first).");
  await first.click();
  const form = admin.locator("form", { has: admin.getByRole("button", { name: /Mark as|Save tracking/ }) });
  await form.locator("select[name=status]").selectOption("confirmed");
  await admin.getByRole("button", { name: /Mark as confirmed/ }).click();
  await expect(admin.getByText("Order updated.").first()).toBeVisible();
  await form.locator("select[name=status]").selectOption("shipped");
  await admin.getByRole("button", { name: /Mark as shipped/ }).click();
  await expect(admin.getByText(/courier name or tracking number/).first()).toBeVisible();
  await admin.fill("input[name=courier_name]", "Delhivery");
  await admin.fill("input[name=tracking_number]", `DLV${stamp}`);
  await admin.getByRole("button", { name: /Mark as shipped/ }).click();
  await expect(admin.getByText("Order updated.").first()).toBeVisible();
  await form.locator("select[name=status]").selectOption("delivered");
  await admin.getByRole("button", { name: /Mark as delivered/ }).click();
  await expect(admin.getByText("Order updated.").first()).toBeVisible();
  await expect(admin.locator("main .badge", { hasText: /^delivered$/i }).first()).toBeVisible();
  await expect(admin.locator("main .badge", { hasText: /^paid$/i }).first()).toBeVisible();
});

test("audit log records the changes, and sign-out locks the panel", async () => {
  await admin.goto("/admin/audit");
  await expect(admin.locator("table tbody tr").first()).toBeVisible();
  for (const action of ["product.create", "product.update", "product.delete", "category.delete", "inventory.adjust"]) {
    await expect(admin.getByText(action, { exact: true }).first()).toBeVisible();
  }
  await admin.goto("/admin");
  await admin.getByRole("button", { name: /sign out/i }).first().click();
  await expect(admin).toHaveURL(/\/admin\/login/);
  await admin.goto("/admin/products");
  await expect(admin).toHaveURL(/\/admin\/login/);
});
