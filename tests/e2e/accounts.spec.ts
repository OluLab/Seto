import { expect, test } from "@playwright/test";
import { emailLink, logIn, newEmail, PASSWORD, signUpAndLogIn } from "./helpers";

const SUPABASE_KEY = process.env.TEST_SUPABASE_KEY!;

test("guests are sent to login", async ({ page }) => {
  for (const path of ["/", "/tasks", "/calendar", "/money", "/settings", "/new-password"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
  }
});

test("sign up, use the app, log out", async ({ page }) => {
  const email = await signUpAndLogIn(page);
  await page.goto("/login");
  await expect(page).toHaveURL("/"); // already logged in
  await page.goto("/settings");
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/settings");
  await expect(page).toHaveURL("/login");
});

test("a made-up session cookie doesn't get in", async ({ page, context, baseURL }) => {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: "someone", email: "a@b.co", exp: 9999999999 })}.bm9wZQ`;
  const session = { access_token: token, refresh_token: "x", expires_at: 9999999999, expires_in: 3600, token_type: "bearer", user: { id: "someone" } };
  await context.addCookies([{ name: "sb-127-auth-token", value: `base64-${encode(session)}`, url: baseURL! }]);
  await page.goto("/settings");
  await expect(page).toHaveURL("/login");
});

test("a reset link works in a different browser and logs out other devices", async ({ page, browser }) => {
  const email = await signUpAndLogIn(page); // "the laptop"

  const requester = await (await browser.newContext()).newPage(); // "the installed iPhone app"
  await requester.goto("/forgot-password");
  await requester.getByLabel("Email").fill(email);
  await requester.getByRole("button", { name: "Send link" }).click();
  await expect(requester.getByText("Check your email")).toBeVisible();

  const link = await emailLink(email, /reset/i);
  const safari = await (await browser.newContext()).newPage(); // where the link opens
  await safari.goto(link);
  await expect(safari).toHaveURL("/new-password");
  await expect(safari.getByText(email)).toBeVisible();
  await safari.getByLabel("New password").fill("a-brand-new-password");
  await safari.getByLabel("Type it again").fill("a-brand-new-password");
  await safari.getByRole("button", { name: "Save password" }).click();
  await expect(safari).toHaveURL("/");

  // The laptop can no longer renew its session.
  const cookies = (await page.context().cookies())
    .filter((c) => c.name.includes("auth-token"))
    .sort((a, b) => a.name.localeCompare(b.name));
  const value = decodeURIComponent(cookies.map((c) => c.value).join("")).replace("base64-", "");
  const { refresh_token } = JSON.parse(Buffer.from(value, "base64url").toString());
  expect(refresh_token).toBeTruthy();
  const refresh = await fetch("http://127.0.0.1:54321/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
    body: JSON.stringify({ refresh_token }),
  });
  expect(refresh.status).toBe(400);
  expect((await refresh.json()).error_code).toBe("refresh_token_not_found");

  await requester.goto("/login");
  await logIn(requester, email, PASSWORD);
  await expect(requester.getByText("don't match")).toBeVisible();
  await logIn(requester, email, "a-brand-new-password");
  await expect(requester).toHaveURL("/");

  // Single use: the same link must not work twice.
  const again = await (await browser.newContext()).newPage();
  await again.goto(link);
  await expect(again.getByText("This link doesn't work")).toBeVisible();
});

test("mistakes are explained", async ({ page }) => {
  await page.goto("/login");
  await logIn(page, newEmail(), "wrong-password");
  await expect(page.getByText("That email and password don't match.")).toBeVisible();
  await page.goto("/signup");
  await page.getByLabel("Email").fill("nope");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
});
