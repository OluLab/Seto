import { expect, test } from "@playwright/test";
import { addDays, dayOfMonth, londonNow } from "../../src/lib/dates";
import { database, noSidewaysScroll, signUpAndLogIn } from "./helpers";

test("home shows the day, and full screens fit in light and dark", async ({ page }, info) => {
  const email = await signUpAndLogIn(page);
  const today = londonNow().date;
  const db = await database(email);
  const long = "A very long name that goes on and on without stopping ".repeat(2).trim();
  const { data: goal } = await db.from("goals").insert({ name: "New laptop", target_pence: 120000, target_date: addDays(today, 200) }).select().single();
  const { data: category } = await db.from("categories").insert({ name: "Uni", colour: "sky" }).select().single();
  const results = await Promise.all([
    db.from("goal_transactions").insert({ goal_id: goal!.id, amount_pence: 45000, date: today }),
    db.from("tasks").insert([
      { title: "Finish VLSI notes", due_date: today, category_id: category!.id, priority: 3 },
      { title: "Move £50 on payday", due_date: today, repeat: "monthly", repeat_day: dayOfMonth(today), goal_id: goal!.id, amount_pence: 5000 },
      { title: long, due_date: addDays(today, -1) },
      { title: "x".repeat(120), due_date: addDays(today, 1) },
    ] as never, { defaultToNull: false }),
    db.from("events").insert([
      { title: "Muay Thai", location: "New Cross", starts_at: `${addDays(today, 1)}T18:00`, ends_at: `${addDays(today, 1)}T19:30`, repeat: "weekly" },
      { title: long, starts_at: `${addDays(today, 1)}T18:30`, ends_at: `${addDays(today, 1)}T20:00` },
      { title: "Reading week", all_day: true, starts_at: `${today}T00:00`, ends_at: `${addDays(today, 3)}T00:00` },
    ] as never, { defaultToNull: false }),
  ]);
  for (const { error } of results) expect(error).toBeNull();

  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    for (const [name, path] of Object.entries({
      home: "/", today: "/tasks", upcoming: "/tasks?view=upcoming", month: "/calendar", week: "/calendar?view=week",
      money: "/money", goal: `/money/${goal!.id}`, settings: "/settings",
    })) {
      await page.goto(path);
      await expect(page.getByRole("status")).toHaveCount(0); // finished loading
      await noSidewaysScroll(page);
      await page.screenshot({ path: info.outputPath(`${name}-${theme}.png`) });
    }
  }

  await page.goto("/");
  await expect(page.getByText("Finish VLSI notes")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Overdue" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Muay Thai.*Tomorrow/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /New laptop.*£450/ })).toBeVisible();
  await page.goto("/money/not-a-goal");
  await expect(page.getByText(/not.*found/i).first()).toBeVisible();
});
