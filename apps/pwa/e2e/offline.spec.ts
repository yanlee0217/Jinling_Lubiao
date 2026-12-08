import { test, expect, waitForController } from "./fixtures";

test("REQ-PWA-01 cold reload with the network down serves the app shell", async ({ page, context, offender }) => {
  await page.goto("/");
  await expect(page.getByTestId("build")).toHaveText("build-1");
  await waitForController(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId("build")).toHaveText("build-1");
  expect(offender).toEqual([]);
});

test("REQ-NET-01 a normal load contacts only localhost", async ({ page, offender }) => {
  await page.goto("/");
  await expect(page.getByTestId("build")).toBeVisible();
  expect(offender).toEqual([]);
});
