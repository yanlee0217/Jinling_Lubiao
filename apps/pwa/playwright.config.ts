import { defineConfig, devices } from "@playwright/test";
import { assertNotProduction } from "../../scripts/guard-env.ts";

assertNotProduction(process.env);

const projects = [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }];
// WebKit needs system libraries; CI installs them with --with-deps.
if (process.env.CI || process.env.PW_WEBKIT) projects.push({ name: "webkit", use: { ...devices["Desktop Safari"] } });

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  fullyParallel: false,
  projects,
  use: { baseURL: "http://localhost:4173" },
  webServer: {
    command: "BUILD_ID=build-1 pnpm build && pnpm preview",
    url: "http://localhost:4173",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
