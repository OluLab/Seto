import { expect, test } from "@playwright/test";
import { addDays, londonNow } from "../../src/lib/dates";
import { addTask, noSidewaysScroll, signUpAndLogIn } from "./helpers";

test("a goal, its log, and a savings task that adds to it", async ({ page }, info) => {
  await signUpAndLogIn(page);
  const today = londonNow().date;
  await page.goto("/money");
  await page.getByRole("button", { name: "New goal" }).click();
  await page.getByLabel("Name").fill("Trip to Lagos");
  await page.getByLabel("Target (£)").fill("1,000");
  await page.getByLabel("Target date (optional)").fill(addDays(today, 70));
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("£100 a week")).toBeVisible(); // £1,000 over ten weeks

  await page.getByRole("link", { name: /Trip to Lagos/ }).click();
  const log = async (kind: string, amount: string) => {
    await page.getByRole("button", { name: kind, exact: true }).click();
    await page.getByLabel("Amount (£)").fill(amount);
    await page.getByRole("button", { name: "Save", exact: true }).click();
  };
  await log("Deposit", "250.50");
  await expect(page.getByText("£250.50").first()).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
  await expect(page.getByText("£749.50 left")).toBeVisible();
  await log("Withdraw", "300");
  await expect(page.getByText("more than you've saved")).toBeVisible();
  await page.getByLabel("Amount (£)").fill("50.50");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("£800 left")).toBeVisible();

  await page.getByRole("button", { name: "Add savings task" }).click();
  await page.getByLabel("Title").fill("Move £50 on payday");
  await expect(page.getByLabel("Savings goal")).toHaveValue(/.+/);
  await page.getByLabel("Amount (£)").fill("50");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await noSidewaysScroll(page);
  await page.screenshot({ path: info.outputPath("goal.png"), fullPage: true });

  await page.goto("/calendar");
  await expect(page.getByRole("button", { name: /Move £50 on payday/ }).filter({ visible: true }).first()).toBeVisible();

  // Ticking it offers to log the deposit, and the offer waits for an answer.
  await page.goto("/tasks");
  await addTask(page, "Something else");
  await page.getByRole("button", { name: "Complete Move £50 on payday" }).click();
  await expect(page.getByText("Log £50 to Trip to Lagos?")).toBeVisible();
  await page.getByRole("button", { name: "Complete Something else" }).click();
  await page.getByRole("button", { name: "Log deposit" }).click();
  await expect(page.getByText("£50 added to Trip to Lagos.")).toBeVisible();
  await page.goto("/money");
  await expect(page.getByText("£750 left")).toBeVisible();

  // Undoing asks about the deposit.
  await page.goto("/tasks?view=completed");
  await page.getByRole("button", { name: "Mark Move £50 on payday as not done" }).click();
  await page.getByRole("button", { name: "Remove deposit" }).click();
  await expect(page.getByRole("button", { name: /Mark Move £50/ })).toBeHidden();
  await page.goto("/money");
  await expect(page.getByText("£800 left")).toBeVisible();

  await page.getByRole("link", { name: /Trip to Lagos/ }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Delete goal" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("What are you saving for?")).toBeVisible();
});
