import { test as base, expect, type Page } from "@playwright/test";

/** D-013: any request that is not localhost is recorded; tests assert the list is empty. */
export const test = base.extend<{ offender: string[] }>({
  offender: async ({ page }, use) => {
    const bad: string[] = [];
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "localhost" || url.protocol === "data:" || url.protocol === "blob:") return route.continue();
      bad.push(url.href);
      return route.abort();
    });
    await use(bad);
  },
});
export { expect };

export async function waitForController(page: Page): Promise<void> {
  await page.evaluate(() => navigator.serviceWorker.ready);
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) {
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  }
}
