import { describe, expect, it } from "vitest";
import { addDays, addMonths, friendlyDate, isDate, londonNow, monthGrid, startOfWeek } from "@/lib/dates";
import { nextDue, occurrences } from "@/lib/recurrence";
import { toLondon, wallToMs } from "@/lib/zone";

describe("dates", () => {
  it("knows today in the UK, not in UTC", () => {
    expect(londonNow(new Date("2027-07-01T23:30:00Z"))).toEqual({ date: "2027-07-02", time: "00:30" });
    expect(londonNow(new Date("2027-01-01T23:30:00Z"))).toEqual({ date: "2027-01-01", time: "23:30" });
  });
  it("adds days across clock changes and leap years", () => {
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
  it("adds months, using the last day of short ones", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2027-11-30", 3)).toBe("2028-02-29");
    expect(addMonths("2027-02-28", 1, 31)).toBe("2027-03-31");
  });
  it("starts weeks on Monday", () => {
    expect(startOfWeek("2027-01-03")).toBe("2026-12-28"); // a Sunday
    const grid = monthGrid("2027-02-10"); // February 2027 is exactly four weeks
    expect([grid[0], grid.at(-1), grid.length]).toEqual(["2027-02-01", "2027-02-28", 28]);
  });
  it("rejects dates that don't exist", () => {
    expect([isDate("2027-02-29"), isDate("2028-02-29"), isDate("nope"), isDate("2027-13-01")]).toEqual([false, true, false, false]);
  });
  it("names nearby days", () => {
    expect(friendlyDate("2027-01-01", "2026-12-31")).toBe("Tomorrow");
    expect(friendlyDate("2027-01-05", "2026-12-31")).toBe("Tue, 5 Jan 2027");
  });
  it("handles times that clocks skip or repeat", () => {
    expect(new Date(wallToMs("2027-03-28T01:30:00")).toISOString()).toBe("2027-03-28T01:30:00.000Z"); // 02:30 BST
    expect(new Date(wallToMs("2027-10-31T01:30:00")).toISOString()).toBe("2027-10-31T00:30:00.000Z"); // first 01:30
    expect(toLondon("2027-07-01T23:30:00Z")).toEqual({ date: "2027-07-02", minutes: 30 });
  });
});

describe("repeating", () => {
  it("keeps aiming for the 31st", () => {
    expect(occurrences({ start: "2027-01-31", repeat: "monthly" }, "2027-01-01", "2027-05-31")).toEqual([
      "2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31",
    ]);
    // A task ticked into February remembers it too.
    expect(nextDue({ due: "2027-02-28", repeat: "monthly", day: 31 }, "2027-02-28")).toBe("2027-03-31");
  });
  it("moves 29 February to the 28th in ordinary years", () => {
    expect(occurrences({ start: "2028-02-29", repeat: "yearly" }, "2029-01-01", "2032-12-31")).toEqual([
      "2029-02-28", "2030-02-28", "2031-02-28", "2032-02-29",
    ]);
  });
  it("respects the end date, skipped dates and window edges", () => {
    const series = { start: "2027-03-01", repeat: "weekly" as const, until: "2027-03-22", skipped: ["2027-03-08"] };
    expect(occurrences(series, "2027-01-01", "2028-01-01")).toEqual(["2027-03-01", "2027-03-15", "2027-03-22"]);
    expect(occurrences(series, "2027-03-15", "2027-03-15")).toEqual(["2027-03-15"]);
  });
  it("jumps to the right place in old series", () => {
    for (const repeat of ["daily", "weekly", "monthly", "yearly"] as const) {
      const all = occurrences({ start: "2001-01-31", repeat }, "2001-01-01", "2027-12-31");
      expect(occurrences({ start: "2001-01-31", repeat }, "2027-01-01", "2027-12-31")).toEqual(all.filter((d) => d >= "2027-01-01"));
    }
  });
  it("doesn't pile up missed days", () => {
    expect(nextDue({ due: "2027-01-04", repeat: "daily" }, "2027-01-08")).toBe("2027-01-08");
    expect(nextDue({ due: "2027-01-04", repeat: "weekly" }, "2027-01-20")).toBe("2027-01-25");
    expect(nextDue({ due: "2027-01-04", repeat: "none" }, "2027-01-08")).toBeNull();
  });
  it("moves forward when ticked early", () => {
    expect(nextDue({ due: "2027-01-10", repeat: "daily" }, "2027-01-08")).toBe("2027-01-11");
  });
});
