import { describe, expect, it } from "vitest";
import { eventItems, externalItems, isBanner, layoutDay, on, taskItems, timeLabel, whenLabel, type CalendarItem, type EventRow } from "@/lib/calendar";
import type { TaskRow } from "@/lib/tasks";

const event = (title: string, starts_at: string, ends_at: string, more = {}) =>
  ({ id: title, title, location: "", all_day: false, repeat: "none", repeat_until: null, skipped_dates: [], starts_at, ends_at, ...more }) as unknown as EventRow;
const items = (...rows: EventRow[]) => eventItems(rows, "2027-03-01", "2027-03-31");
const external = (start_date: string, end_date: string, starts_at: string | null, ends_at: string | null) =>
  externalItems([{ id: "x", title: "X", location: "", start_date, end_date, starts_at, ends_at, calendar_links: { name: "Uni", colour: "sky" } } as never])[0];

describe("placing things on the calendar", () => {
  it("puts overlapping events side by side and leaves others full width", () => {
    const day = items(
      event("a", "2027-03-02T09:00:00", "2027-03-02T11:00:00"),
      event("b", "2027-03-02T10:00:00", "2027-03-02T12:00:00"),
      event("c", "2027-03-02T11:00:00", "2027-03-02T12:00:00"),
      event("d", "2027-03-02T12:00:00", "2027-03-02T13:00:00"),
    );
    expect(layoutDay(day, "2027-03-02").map((b) => [b.item.title, b.column, b.columns])).toEqual([["a", 0, 2], ["b", 1, 2], ["c", 0, 2], ["d", 0, 1]]);
  });
  it("never overlaps two boxes, however messy the day", () => {
    const rows = Array.from({ length: 40 }, (_, i) => {
      const start = (i * 137) % 1380;
      const time = (m: number) => `2027-03-02T${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00`;
      return event(`e${i}`, time(start), time(Math.min(1439, start + ((i * 53) % 200))));
    });
    const blocks = layoutDay(items(...rows), "2027-03-02");
    expect(blocks).toHaveLength(40);
    for (const a of blocks) for (const b of blocks) {
      if (a !== b && a.top < b.top + b.height && b.top < a.top + a.height) expect(a.column).not.toBe(b.column);
      expect(a.top + a.height).toBeLessThanOrEqual(1440);
    }
  });
  it("splits an overnight event across both days", () => {
    const [night] = items(event("night", "2027-03-02T22:00:00", "2027-03-03T02:00:00"));
    expect(isBanner(night)).toBe(false);
    expect(layoutDay([night], "2027-03-02")[0]).toMatchObject({ top: 1320, height: 120 });
    expect(layoutDay([night], "2027-03-03")[0]).toMatchObject({ top: 0, height: 120 });
    expect([timeLabel(night, "2027-03-02"), timeLabel(night, "2027-03-03")]).toEqual(["from 22:00", "until 02:00"]);
  });
  it("finds a repeat that began before the window and is still going", () => {
    const trip = event("trip", "2027-01-30T00:00:00", "2027-02-02T00:00:00", { all_day: true, repeat: "monthly" });
    expect(eventItems([trip], "2027-03-01", "2027-03-31").map((i) => i.startDate)).toEqual(["2027-02-28", "2027-03-30"]);
    expect(on(eventItems([trip], "2027-04-01", "2027-04-02"), "2027-04-02")).toHaveLength(1);
    expect(isBanner(items(trip)[0])).toBe(true);
  });
  it("shows linked events on the UK clock, in summer too", () => {
    const lab = external("2027-07-01", "2027-07-01", "2027-07-01T08:00:00+00:00", "2027-07-01T09:30:00+00:00");
    expect(whenLabel(lab)).toBe("Thu, 1 Jul 2027, 09:00 – 10:30");
  });
  it("handles ending at midnight, and having no length", () => {
    const late = external("2027-01-10", "2027-01-10", "2027-01-10T22:00:00+00:00", "2027-01-11T00:00:00+00:00");
    expect(layoutDay([late], "2027-01-10")[0]).toMatchObject({ top: 1320, height: 120 });
    expect(timeLabel(late, "2027-01-10")).toBe("22:00 – 00:00");
    const midnight = external("2027-01-10", "2027-01-10", "2027-01-10T00:00:00+00:00", "2027-01-10T00:00:00+00:00");
    expect(timeLabel(midnight, "2027-01-10")).toBe("00:00");
  });
  it("shows a repeating task on each of its dates", () => {
    const task = { id: "t", title: "Pay in", due_date: "2027-03-05", due_time: null, repeat: "weekly", repeat_day: 5, categories: null } as unknown as TaskRow;
    expect(taskItems([task], "2027-03-01", "2027-03-20").map((i: CalendarItem) => i.startDate)).toEqual(["2027-03-05", "2027-03-12", "2027-03-19"]);
  });
});
