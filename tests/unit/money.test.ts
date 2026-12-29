import { describe, expect, it } from "vitest";
import { addDays, addMonths } from "@/lib/dates";
import { formatPence, parsePounds } from "@/lib/money";
import { savingsPlan } from "@/lib/savings";

describe("pounds and pence", () => {
  it("reads amounts exactly", () => {
    const cases: [string, number | null][] = [
      ["50", 5000], ["£1,250.50", 125050], ["19.99", 1999], ["0.1", 10], ["1.005", null], ["0", null],
      ["-5", null], ["1,25", null], ["abc", null], ["", null], ["1e3", null], ["9999999999999", null],
    ];
    for (const [text, pence] of cases) expect(parsePounds(text), text).toBe(pence);
  });
  it("shows pence only when there are some", () => {
    expect([formatPence(5000), formatPence(125050), formatPence(-5)]).toEqual(["£50", "£1,250.50", "-£0.05"]);
  });
});

describe("savings plan", () => {
  const today = "2027-01-01";
  it("splits what's left", () => {
    const plan = savingsPlan({ target: 120000, saved: 20000, date: "2027-11-01" }, today);
    expect(plan).toMatchObject({ remaining: 100000, percent: 16, monthly: 10000, status: "on-track" });
    expect(plan.weekly).toBe(Math.ceil(100000 / 44)); // 304 days
  });
  it("always reaches the target if you follow it", () => {
    for (const days of [0, 1, 6, 7, 8, 30, 31, 59, 365, 1000]) {
      const date = addDays(today, days);
      const { weekly, monthly } = savingsPlan({ target: 99999, saved: 0, date }, today);
      let byWeek = 0;
      let byMonth = 0;
      for (let d = today, n = 0; n === 0 || d < date; d = addDays(today, 7 * ++n)) byWeek += weekly!;
      for (let d = today, n = 0; n === 0 || d < date; d = addMonths(today, ++n)) byMonth += monthly!;
      expect(byWeek, `${days} days weekly`).toBeGreaterThanOrEqual(99999);
      expect(byMonth, `${days} days monthly`).toBeGreaterThanOrEqual(99999);
    }
  });
  it("handles finished, undated, past and nearly-there goals", () => {
    expect(savingsPlan({ target: 100, saved: 150, date: null }, today)).toEqual({ remaining: 0, percent: 100, status: "reached" });
    expect(savingsPlan({ target: 100, saved: 0, date: null }, today).status).toBe("no-date");
    expect(savingsPlan({ target: 100, saved: 0, date: "2026-12-31" }, today).status).toBe("past");
    expect(savingsPlan({ target: 100000, saved: 99999, date: null }, today).percent).toBe(99);
  });
});
