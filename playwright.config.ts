import { defineConfig, devices } from "@playwright/test";
import { localSupabase } from "./tests/local-supabase";

// Browser tests always use the local Supabase from `npm run db:start`, whatever is in
// .env.local, so they can never touch your real account.
const local = localSupabase();
process.env.TEST_SUPABASE_URL = local.url;
process.env.TEST_SUPABASE_KEY = local.key;

const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: { baseURL, trace: "off", screenshot: "only-on-failure" },
  projects: [
    { name: "laptop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    // Chromium at iPhone size. It checks layout, not Safari's own quirks.
    { name: "phone", use: { ...devices["iPhone 15"], defaultBrowserType: "chromium", viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: "npm run build && npm run start -- -p 3100",
    url: `${baseURL}/login`,
    timeout: 180_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: local.url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.key,
      SITE_URL: baseURL,
      CALENDAR_ENCRYPTION_KEY: Buffer.alloc(32, "test").toString("base64"),
    },
  },
});
