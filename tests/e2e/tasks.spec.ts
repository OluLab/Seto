import { expect, test } from "@playwright/test";
import { addDays, londonNow } from "../../src/lib/dates";
import { addTask, logIn, noSidewaysScroll, signUpAndLogIn } from "./helpers";

test("a task added on one device shows on the other", async ({ page, browser }) => {
  const email = await signUpAndLogIn(page);
  await page.goto("/tasks");
  // The title box is ready to type in, which is what makes adding quick.
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByLabel("Title")).toBeFocused();
  await page.keyboard.type("Buy hand wraps");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Complete Buy hand wraps" })).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await other.goto("/login");
  await logIn(other, email);
  await expect(other).toHaveURL("/");
  await other.goto("/tasks");
  await expect(other.getByText("Buy hand wraps")).toBeVisible();

  // Something added meanwhile appears when you come back to the other device.
  await addTask(page, "Added later");
  await other.waitForTimeout(2100);
  await other.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(other.getByText("Added later")).toBeVisible();
});

test("details, views, repeating, completing and undoing", async ({ page }, info) => {
  await signUpAndLogIn(page);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Add category" }).click();
  await page.getByLabel("Name").fill("Uni");
  await page.getByText("sky", { exact: true }).or(page.getByTitle("sky")).first().click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Uni", exact: true })).toBeVisible();

  const today = londonNow().date;
  await page.goto("/tasks");
  await addTask(page, "Read a paper", async () => {
    await page.getByRole("button", { name: "More options" }).click();
    await page.getByLabel("Time (optional)").fill("18:30");
    await page.getByLabel("Repeat").selectOption("daily");
    await page.getByLabel("Priority").selectOption("3");
    await page.getByLabel("Category").selectOption({ label: "Uni" });
    await page.getByLabel("Notes").fill("VLSI");
  });
  await addTask(page, "Someday", () => page.getByRole("button", { name: "No date" }).click());
  await addTask(page, "Late one", () => page.getByLabel("Due date").fill(addDays(today, -2)));

  const paper = page.getByRole("listitem").filter({ hasText: "Read a paper" });
  await expect(paper).toContainText("18:30");
  await expect(paper).toContainText("High");
  await expect(paper).toContainText("Uni");
  await page.screenshot({ path: info.outputPath("today.png") });

  // A daily task ticked today moves to tomorrow.
  await page.getByRole("button", { name: "Complete Read a paper" }).click();
  await expect(page.getByText("Nothing due today")).toBeVisible();
  await expect(page.getByText("1 done this week")).toBeVisible();
  await page.getByRole("link", { name: /upcoming/i }).click();
  await expect(page.getByRole("heading", { name: "Tomorrow" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No date" })).toBeVisible();

  await page.getByRole("link", { name: /overdue/i }).click();
  await expect(page.getByText("Late one")).toBeVisible();
  await page.getByRole("button", { name: "Complete Late one" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Complete Late one" })).toHaveAttribute("aria-pressed", "false");

  await page.getByRole("link", { name: /completed/i }).click();
  await page.getByRole("button", { name: "Mark Read a paper as not done" }).click();
  await expect(page.getByText("Nothing done yet")).toBeVisible();
  await page.getByRole("link", { name: /^today/i }).click();
  await expect(page.getByRole("button", { name: "Complete Read a paper" })).toBeVisible();

  // Editing keeps what was there, and deleting asks first.
  await page.getByRole("button", { name: /^Read a paper/ }).click();
  await expect(page.getByLabel("Notes")).toHaveValue("VLSI");
  await noSidewaysScroll(page);
  await page.screenshot({ path: info.outputPath("edit.png") });
  await page.getByRole("button", { name: "Delete task" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Read a paper")).toBeHidden();
});

test("mistakes are explained and nothing typed is lost", async ({ page, context }) => {
  await signUpAndLogIn(page);
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Add a title.")).toBeVisible();
  await page.getByLabel("Title").fill("Typed on the tube");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Couldn't reach Seto")).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Typed on the tube");
  await context.setOffline(false);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});
