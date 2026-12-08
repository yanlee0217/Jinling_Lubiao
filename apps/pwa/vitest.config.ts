import { defineConfig } from "vitest/config";

// Playwright owns e2e/*.spec.ts; Vitest runs only unit and integration tests.
export default defineConfig({ test: { include: ["src/**/*.test.ts", "test/**/*.test.ts"] } });
