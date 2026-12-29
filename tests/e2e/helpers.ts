import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/lib/database.types";

const MAIL = "http://127.0.0.1:54324/api/v1";
export const PASSWORD = "correct-horse-battery";
export const newEmail = () => `test-${randomUUID()}@example.com`;

/** Waits for an email in the local test inbox and returns the link inside it. */
export async function emailLink(to: string, subject: RegExp) {
  let link = "";
  await expect
    .poll(async () => {
      const found = await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:"${to}"`)}`);
      const { messages } = (await found.json()) as { messages: { ID: string; Subject: string }[] };
      const message = messages.find((m) => subject.test(m.Subject));
      if (!message) return "";
      const body = (await (await fetch(`${MAIL}/message/${message.ID}`)).json()) as { HTML: string };
      link = body.HTML.match(/href="([^"]+verify[^"]+)"/)?.[1].replaceAll("&amp;", "&") ?? "";
      return link;
    }, { timeout: 15_000 })
    .not.toBe("");
  return link;
}

export async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function signUpAndLogIn(page: Page) {
  const email = newEmail();
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();
  await page.goto(await emailLink(email, /confirm/i));
  await expect(page.getByText("Email confirmed")).toBeVisible();
  await logIn(page, email);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  return email;
}

/** Talks to the local database as this user, to set up things the app fetches from outside. */
export async function database(email: string) {
  const client = createClient<Database>(process.env.TEST_SUPABASE_URL!, process.env.TEST_SUPABASE_KEY!, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  return client;
}

export async function noSidewaysScroll(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(extra).toBeLessThanOrEqual(0);
}

export async function addTask(page: Page, title: string, more?: () => Promise<void>) {
  await page.getByRole("button", { name: "Add task" }).click();
  const dialog = page.getByRole("dialog", { name: "New task" });
  await dialog.getByLabel("Title").fill(title);
  await more?.();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}
