import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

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
