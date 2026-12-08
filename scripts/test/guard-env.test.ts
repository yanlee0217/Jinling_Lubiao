import { describe, expect, it } from "vitest";
import { assertNotProduction } from "../guard-env.ts";

describe("assertNotProduction", () => {
  it("REQ-NET-02 passes for a local development environment", () => {
    expect(() => assertNotProduction({ APP_ENV: "development", APP_ORIGIN: "http://localhost:5173" })).not.toThrow();
  });
  it("REQ-NET-02 throws when APP_ORIGIN equals APP_ORIGIN_PROD", () => {
    expect(() => assertNotProduction({ APP_ORIGIN: "https://x.pages.dev", APP_ORIGIN_PROD: "https://x.pages.dev" })).toThrow(/production/i);
  });
  it("REQ-NET-02 throws when APP_ENV is production", () => {
    expect(() => assertNotProduction({ APP_ENV: "production" })).toThrow(/production/i);
  });
  it("REQ-NET-02 throws when the dev Dexie URL equals the production one", () => {
    expect(() => assertNotProduction({ DEXIE_CLOUD_URL_DEV: "https://a.dexie.cloud", DEXIE_CLOUD_URL_PROD: "https://a.dexie.cloud" })).toThrow(/production/i);
  });
  it("REQ-NET-02 throws when a production credential is present", () => {
    expect(() => assertNotProduction({ DEXIE_CLOUD_EXPORT_KEY_PROD: "secret" })).toThrow(/credential/i);
    expect(() => assertNotProduction({ INBOX_KEY: "secret" })).toThrow(/credential/i);
  });
});
