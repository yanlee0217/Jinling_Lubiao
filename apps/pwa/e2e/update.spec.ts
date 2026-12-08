import { execSync } from "node:child_process";
import { test, expect, waitForController } from "./fixtures";

test("REQ-PWA-02 a new build is staged, never reloads the open page, and applies on tap", async ({ page }) => {
  await page.goto("/");
  await waitForController(page);
  await page.evaluate(() => ((window as unknown as { marker: string }).marker = "still-here"));
  await expect(page.getByTestId("build")).toHaveText("build-1");
  await expect(page.getByRole("button", { name: "Update available" })).toHaveCount(0);

  execSync("BUILD_ID=build-2 pnpm build", { cwd: process.cwd(), stdio: "pipe" });
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());

  const button = page.getByRole("button", { name: "Update available" });
  await expect(button).toBeVisible();
  // staged, not applied: the page was not reloaded and still shows the old build
  expect(await page.evaluate(() => (window as unknown as { marker: string }).marker)).toBe("still-here");
  await expect(page.getByTestId("build")).toHaveText("build-1");

  await button.click();
  await expect(page.getByTestId("build")).toHaveText("build-2");
});
