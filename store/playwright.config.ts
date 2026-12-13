import { defineConfig, devices } from "@playwright/test";

// End-to-end tests drive a real browser against a running store with a real
// database. Start the app first (npm run dev, or npm run build && npm start),
// with a seeded database and an admin created via `npm run admin:create`.
//   E2E_BASE_URL        default http://localhost:3000
//   E2E_ADMIN_EMAIL     admin login for the admin suite
//   E2E_ADMIN_PASSWORD
export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 } } }],
});
