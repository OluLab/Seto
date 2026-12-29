import { expect, test, type Page } from "@playwright/test";
import { addDays, formatDate, londonNow } from "../../src/lib/dates";
import { addTask, database, noSidewaysScroll, signUpAndLogIn } from "./helpers";

const long = (day: string) => formatDate(day, { weekday: "long", day: "numeric", month: "long" });
const item = (page: Page, name: string | RegExp) => page.getByRole("main").getByRole("button", { name }).filter({ visible: true });

async function addEvent(page: Page, title: string, fill?: () => Promise<void>) {
  await page.getByRole("button", { name: "New event" }).click();
  await page.getByLabel("Title").fill(title);
  await fill?.();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

test("events and tasks sit together, repeat, and can be deleted one at a time", async ({ page, isMobile }, info) => {
  await signUpAndLogIn(page);
  const day = "2027-03-22"; // a Monday, the week before clocks go forward
  await page.goto(`/calendar?view=week&date=${day}`);
  await addTask(page, "Hand in report", () => page.getByLabel("Due date").fill(day));
  await addEvent(page, "Muay Thai", async () => {
    await page.getByLabel("Start time").fill("18:00");
    await expect(page.getByLabel("End time")).toHaveValue("19:00");
    await page.getByLabel("Repeat").selectOption("weekly");
    await page.getByLabel("Location").fill("Gym");
  });
  await expect(item(page, /Hand in report/)).toHaveCount(1);
  await expect(item(page, /Muay Thai.*18:00 – 19:00/).first()).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: info.outputPath("week.png") });

  // Still 18:00 after the clocks change.
  await page.goto(`/calendar?view=week&date=2027-03-29`);
  await expect(item(page, /Muay Thai.*18:00 – 19:00/).first()).toBeVisible();

  await item(page, /Muay Thai/).first().click();
  await expect(page.getByText("Changes apply to every repeat")).toBeVisible();
  await page.getByRole("button", { name: "Delete this one" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  if (!isMobile) await expect(item(page, /Muay Thai/)).toHaveCount(0);
  else await expect(page.getByText("Nothing on.").filter({ visible: true })).toBeVisible();

  await page.goto(`/calendar?view=month&date=2027-04-05`);
  await expect(item(page, /Muay Thai/).first()).toBeVisible();
  await item(page, /Muay Thai/).first().click();
  await page.getByRole("button", { name: "Delete all" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(item(page, /Muay Thai/)).toHaveCount(0);
});

test("getting around", async ({ page, isMobile }) => {
  await signUpAndLogIn(page);
  const today = londonNow().date;
  await page.goto("/calendar");
  if (isMobile) {
    await expect(page.getByRole("link", { name: long(today) }).filter({ visible: true })).toHaveAttribute("aria-current", "date");
    await page.getByRole("link", { name: "Next week" }).click();
    await expect(page.getByRole("link", { name: long(addDays(today, 7)) }).filter({ visible: true })).toHaveAttribute("aria-current", "date");
  } else {
    await expect(page.getByRole("heading", { name: formatDate(today, { month: "long", year: "numeric" }) }).filter({ visible: true })).toBeVisible();
    await page.getByRole("link", { name: "week", exact: true }).click();
    await page.locator(`[data-day="${today}"]`).click({ position: { x: 20, y: 14 * 48 + 10 } });
    await expect(page.getByLabel("Start time")).toHaveValue("14:00");
    await expect(page.getByLabel("Starts")).toHaveValue(today);
  }
  await page.goto("/calendar?date=2027-02-31&view=nonsense");
  await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();
});

test("linked calendars show, hide and explain problems", async ({ page }, info) => {
  const email = await signUpAndLogIn(page);
  await page.goto("/settings");
  for (const [url, message] of [
    ["https://169.254.169.254/latest/meta-data", "private addresses"],
    ["https://localhost/calendar.ics", "private addresses"],
    ["http://example.com/calendar.ics", "https://"],
  ]) {
    await page.getByRole("button", { name: "Link a calendar" }).click();
    await page.getByLabel("Name").fill("Bad");
    await page.getByLabel("Calendar link").fill(url);
    await page.getByRole("button", { name: "Link calendar" }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText(message);
    await page.getByRole("button", { name: "Close" }).click();
  }

  // A test can't host a public calendar, so this puts one in as if it had been fetched.
  const db = await database(email);
  const { data: link } = await db.from("calendar_links").insert({ name: "Uni timetable", colour: "teal", url_encrypted: "v1.not.real.data" }).select().single();
  await db.rpc("replace_external_events", {
    p_link: link!.id,
    p_events: [
      { title: "VLSI lecture", location: "Room C152", start_date: "2027-07-01", end_date: "2027-07-01", starts_at: "2027-07-01T08:00:00Z", ends_at: "2027-07-01T10:00:00Z" },
      { title: "Open day", location: "", start_date: "2027-07-01", end_date: "2027-07-02", starts_at: null, ends_at: null },
    ],
  });
  await page.goto("/calendar?view=week&date=2027-07-01");
  await item(page, /VLSI lecture/).first().click();
  await expect(page.getByText("Thu, 1 Jul 2027, 09:00 – 11:00")).toBeVisible();
  await expect(page.getByText("From Uni timetable")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(item(page, /Open day/).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath("linked.png") });

  await page.goto("/settings");
  expect(await page.content()).not.toContain("not.real.data");
  await page.getByRole("button", { name: "Refresh Uni timetable" }).click();
  await expect(page.getByText("Seto couldn't read that calendar")).toBeVisible();
  await page.goto("/calendar?view=week&date=2027-07-01");
  await expect(item(page, /VLSI lecture/).first()).toBeVisible(); // a failed refresh keeps what was there
  await expect(page.getByText("didn't update")).toBeVisible();

  await page.goto("/settings");
  await page.getByRole("button", { name: "Hide Uni timetable" }).click();
  await expect(page.getByRole("button", { name: "Show Uni timetable" })).toBeVisible();
  await page.goto("/calendar?view=week&date=2027-07-01");
  await expect(item(page, /VLSI lecture/)).toHaveCount(0);

  await page.goto("/settings");
  await page.getByRole("button", { name: /^Uni timetable/ }).click();
  await page.getByRole("button", { name: "Remove calendar" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("Uni timetable")).toHaveCount(0);
});

test("the private feed works without logging in, until it's reset", async ({ page, playwright }, info) => {
  await signUpAndLogIn(page);
  await addTask(page, "Buy a mouthguard");
  await page.goto("/settings");
  await page.getByRole("button", { name: "Create private link" }).click();
  const box = page.getByLabel("Private calendar link");
  const url = await box.inputValue();
  expect(url).toMatch(/\/feed\/[\w-]{43}\.ics$/);
  await noSidewaysScroll(page);
  await page.screenshot({ path: info.outputPath("settings.png"), fullPage: true });

  const calendarApp = await playwright.request.newContext();
  const feed = await calendarApp.get(url);
  expect(feed.headers()["content-type"]).toContain("text/calendar");
  expect(feed.headers()["cache-control"]).toContain("no-store");
  expect(await feed.text()).toContain("SUMMARY:Buy a mouthguard");
  expect((await calendarApp.get(url.replace(/.{5}\.ics$/, "AAAAA.ics"))).status()).toBe(404);

  await page.getByRole("button", { name: "Reset link" }).click();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(box).not.toHaveValue(url);
  expect((await calendarApp.get(url)).status()).toBe(404);
  expect((await calendarApp.get(await box.inputValue())).status()).toBe(200);
  // Refreshing links is private, though.
  expect((await calendarApp.post(new URL("/calendar-links/refresh", url).href, { data: {}, maxRedirects: 0 })).status()).toBe(307);
});
