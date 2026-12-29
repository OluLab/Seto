import { expect, test, type Page } from "@playwright/test";
import { signUpAndLogIn } from "./helpers";

async function noSidewaysScroll(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(extra).toBeLessThanOrEqual(0);
}

test("every screen fits, with the right navigation", async ({ page, isMobile }, info) => {
  for (const path of ["/login", "/signup", "/forgot-password"]) {
    await page.goto(path);
    await noSidewaysScroll(page);
  }
  await page.screenshot({ path: info.outputPath("forgot.png") });
  await signUpAndLogIn(page);
  await expect(page.getByRole("complementary")).toBeVisible({ visible: !isMobile });

  const nav = page.getByRole("navigation", { name: "Main" });
  for (const name of ["Tasks", "Calendar", "Money", "Home"]) {
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    await noSidewaysScroll(page);
  }
  await page.screenshot({ path: info.outputPath("home.png") });
});

test("the chosen theme is kept after a reload", async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: "light" });
  await signUpAndLogIn(page);
  await page.goto("/settings");
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await background();
  await page.getByText("dark", { exact: true }).click();
  await expect.poll(background).not.toBe(light);
  await page.reload();
  await expect.poll(background).not.toBe(light);
  await expect(page.getByRole("radio", { name: "dark" })).toBeChecked();
  await page.screenshot({ path: info.outputPath("settings-dark.png") });
});

test("the app can be installed", async ({ page, request }) => {
  await page.goto("/login");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ name: "Seto", display: "standalone", start_url: "/" });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  expect((await request.get(apple!)).headers()["content-type"]).toContain("image/png");
});
