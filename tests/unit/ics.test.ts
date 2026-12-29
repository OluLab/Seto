import ICAL from "ical.js";
import { describe, expect, it } from "vitest";
import { buildCalendar } from "@/lib/ics/build";
import { CalendarError, parseCalendar } from "@/lib/ics/parse";
import { expandRule, type Rule } from "@/lib/ics/rrule";
import { occurrences, type Repeat } from "@/lib/recurrence";

const file = (body: string, head = "") => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${head}${body.trim().replace(/\n\s*/g, "\r\n")}\r\nEND:VCALENDAR\r\n`;
const event = (body: string) => `BEGIN:VEVENT\n${body}\nEND:VEVENT\n`;
const read = (text: string, from = "2027-01-01", to = "2027-12-31") =>
  parseCalendar(text, from, to).sort((a, b) => (a.starts_at ?? a.start_date).localeCompare(b.starts_at ?? b.start_date));
const starts = (text: string, from?: string, to?: string) => read(text, from, to).map((e) => e.starts_at ?? e.start_date);

describe("reading calendars", () => {
  it("Google: a weekly event stays at 9am UK time through both clock changes", () => {
    const text = file(event(`UID:a@google.com
      DTSTART;TZID=Europe/London:20270322T090000
      DTEND;TZID=Europe/London:20270322T100000
      RRULE:FREQ=WEEKLY;UNTIL=20270405T080000Z
      SUMMARY:Lecture\\, room 2
      LOCATION:Hatfield`));
    expect(read(text)).toEqual([
      expect.objectContaining({ title: "Lecture, room 2", location: "Hatfield", starts_at: "2027-03-22T09:00:00.000Z", ends_at: "2027-03-22T10:00:00.000Z" }),
      expect.objectContaining({ starts_at: "2027-03-29T08:00:00.000Z" }), // BST
      // Exactly on UNTIL, which is written in UTC. Easy to lose by an hour.
      expect.objectContaining({ starts_at: "2027-04-05T08:00:00.000Z" }),
    ]);
    const autumn = file(event("UID:b\nDTSTART;TZID=Europe/London:20271025T090000\nRRULE:FREQ=WEEKLY;COUNT=2"));
    expect(starts(autumn)).toEqual(["2027-10-25T08:00:00.000Z", "2027-11-01T09:00:00.000Z"]);
  });

  it("Apple: all-day, multi-day and all-day repeats", () => {
    const text = file(
      event("UID:a\nDTSTART;VALUE=DATE:20270501\nDTEND;VALUE=DATE:20270504\nSUMMARY:Trip") +
        event("UID:b\nDTSTART;VALUE=DATE:19990612\nRRULE:FREQ=YEARLY\nSUMMARY:Birthday"),
    );
    expect(read(text).map((e) => [e.title, e.start_date, e.end_date, e.starts_at])).toEqual([
      ["Trip", "2027-05-01", "2027-05-03", null],
      ["Birthday", "2027-06-12", "2027-06-12", null],
    ]);
  });

  it("Outlook: Windows time zone names, and zones only the file explains", () => {
    expect(starts(file(event("UID:a\nDTSTART;TZID=GMT Standard Time:20270701T090000")))).toEqual(["2027-07-01T08:00:00.000Z"]);
    const custom = `BEGIN:VTIMEZONE
      TZID:Customized Time Zone
      BEGIN:STANDARD
      DTSTART:16010101T000000
      TZOFFSETFROM:+0300
      TZOFFSETTO:+0300
      END:STANDARD
      END:VTIMEZONE`;
    expect(starts(file(custom + "\n" + event("UID:a\nDTSTART;TZID=Customized Time Zone:20270701T090000\nRRULE:FREQ=DAILY;UNTIL=20270702T060000Z")))).toEqual([
      "2027-07-01T06:00:00.000Z", "2027-07-02T06:00:00.000Z",
    ]);
  });

  it("other time zones, UTC and times with no zone", () => {
    expect(starts(file(event("UID:a\nDTSTART;TZID=America/New_York:20270701T200000")))).toEqual(["2027-07-02T00:00:00.000Z"]);
    expect(read(file(event("UID:a\nDTSTART:20270701T233000Z\nDURATION:PT1H")))[0]).toMatchObject({ start_date: "2027-07-02", end_date: "2027-07-02" });
    expect(starts(file(event("UID:a\nDTSTART:20270701T090000")))).toEqual(["2027-07-01T08:00:00.000Z"]);
  });

  it("moved, cancelled and excluded occurrences", () => {
    const text = file(
      event(`UID:a
        DTSTART;TZID=Europe/London:20270705T090000
        DTEND;TZID=Europe/London:20270705T100000
        RRULE:FREQ=WEEKLY;COUNT=4
        EXDATE;TZID=Europe/London:20270712T090000
        SUMMARY:Class`) +
        event("UID:a\nRECURRENCE-ID;TZID=Europe/London:20270719T090000\nDTSTART;TZID=Europe/London:20270720T140000\nSUMMARY:Class (moved)") +
        event("UID:a\nRECURRENCE-ID;TZID=Europe/London:20270726T090000\nDTSTART;TZID=Europe/London:20270726T090000\nSTATUS:CANCELLED") +
        event("UID:z\nDTSTART:20270701T090000Z\nSTATUS:CANCELLED"),
    );
    expect(read(text).map((e) => [e.title, e.starts_at])).toEqual([
      ["Class", "2027-07-05T08:00:00.000Z"],
      ["Class (moved)", "2027-07-20T13:00:00.000Z"],
    ]);
  });

  it("an event ending at midnight stays on its own day", () => {
    expect(read(file(event("UID:a\nDTSTART:20270110T220000Z\nDTEND:20270111T000000Z")))[0]).toMatchObject({ start_date: "2027-01-10", end_date: "2027-01-10" });
  });

  it("keeps a long event that began before the window", () => {
    expect(starts(file(event("UID:a\nDTSTART;VALUE=DATE:20261220\nDTEND;VALUE=DATE:20270105\nRRULE:FREQ=YEARLY")), "2027-01-02", "2027-01-03")).toEqual(["2026-12-20"]);
  });

  it("one broken event doesn't hide the others, and a broken file says so", () => {
    expect(starts(file(event("UID:a\nDTSTART:rubbish") + event("UID:b\nDTSTART:20270110T090000Z")))).toEqual(["2027-01-10T09:00:00.000Z"]);
    expect(() => parseCalendar("BEGIN:VCALENDAR\r\nrubbish", "2027-01-01", "2027-12-31")).toThrow(CalendarError);
  });

  it("hostile rules finish quickly", () => {
    const began = Date.now();
    expect(starts(file(event("UID:a\nDTSTART:20270101T090000Z\nRRULE:FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30")))).toEqual([]);
    const slow = event("UID:a\nDTSTART:00010101T090000Z\nRRULE:FREQ=DAILY;COUNT=999999999");
    expect(() => read(file(slow.repeat(50)))).toThrow("too complicated");
    expect(() => read(file(event("UID:a\nDTSTART:20270101T090000Z\nRRULE:FREQ=DAILY").repeat(50)))).toThrow("too big");
    expect(Date.now() - began).toBeLessThan(8000);
  });
});

describe("repeat rules agree with ical.js", () => {
  const rules = [
    "FREQ=DAILY;INTERVAL=3", "FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR", "FREQ=WEEKLY;BYDAY=TU,TH", "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,SU;WKST=SU",
    "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,SU", "FREQ=MONTHLY;BYMONTHDAY=-1", "FREQ=MONTHLY;BYMONTHDAY=31", "FREQ=MONTHLY;BYDAY=2TU",
    "FREQ=MONTHLY;BYDAY=-1FR", "FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1", "FREQ=MONTHLY;INTERVAL=5", "FREQ=YEARLY",
    "FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "FREQ=YEARLY;INTERVAL=2;BYMONTH=1,6", "FREQ=WEEKLY;COUNT=7;BYDAY=WE,FR",
  ];
  it.each(rules)("%s", (text) => {
    const recur = ICAL.Recur.fromString(text);
    const start = "2026-01-05T09:00:00";
    const iterator = recur.iterator(ICAL.Time.fromDateTimeString(start));
    const theirs: string[] = [];
    for (let t = iterator.next(); t && t.year < 2030; t = iterator.next()) theirs.push(t.toString());
    const parts = recur.parts as Record<string, (string | number)[]>;
    const rule: Rule = {
      freq: recur.freq, interval: recur.interval, count: recur.count ?? null, until: null, weekStart: (recur.wkst + 5) % 7,
      byDay: (parts.BYDAY ?? []).map(String), byMonth: (parts.BYMONTH ?? []).map(Number),
      byMonthDay: (parts.BYMONTHDAY ?? []).map(Number), bySetPos: (parts.BYSETPOS ?? []).map(Number),
    };
    const all = expandRule(rule, start, "2026-01-01", "2029-12-31", { left: 1e6 });
    expect(all).toEqual(theirs);
    const window = expandRule(rule, start, "2028-01-01", "2029-12-31", { left: 1e6 });
    expect(window).toEqual(theirs.filter((d) => d >= "2028"));
  });
});

describe("the Seto feed", () => {
  const now = Date.parse("2027-01-01T00:00:00Z");
  const base = { id: "1", title: "Gym", notes: "", location: "", all_day: false, repeat: "none" as Repeat, repeat_until: null, skipped_dates: [] as string[] };
  const build = (e: object) => buildCalendar({ events: [{ ...base, starts_at: "2027-03-22T09:00:00", ends_at: "2027-03-22T10:00:00", ...e }], tasks: [] }, now);

  it("other calendars see the same dates as Seto", () => {
    for (const [start, repeat] of [["2027-01-31", "monthly"], ["2027-01-29", "monthly"], ["2027-01-15", "monthly"], ["2028-02-29", "yearly"], ["2027-03-22", "weekly"], ["2027-01-01", "daily"]] as [string, Repeat][]) {
      const text = build({ all_day: true, starts_at: `${start}T00:00:00`, ends_at: `${start}T00:00:00`, repeat, repeat_until: "2031-12-31" });
      expect(starts(text, "2027-01-01", "2032-12-31"), `${repeat} from ${start}`).toEqual(occurrences({ start, repeat }, "2027-01-01", "2031-12-31"));
    }
  });
  it("keeps UK time, the last date and skipped dates", () => {
    const text = build({ repeat: "weekly", repeat_until: "2027-04-12", skipped_dates: ["2027-04-05"] });
    expect(starts(text)).toEqual(["2027-03-22T09:00:00.000Z", "2027-03-29T08:00:00.000Z", "2027-04-12T08:00:00.000Z"]);
  });
  it("survives awkward text and keeps lines short", () => {
    const title = `Tea; cake, and \\ "chat" ${"🎉é".repeat(40)}`;
    const text = build({ title, notes: "one\r\nBEGIN:VEVENT\ntwo", location: "A, B" });
    expect(read(text)).toHaveLength(1);
    expect(read(text)[0]).toMatchObject({ title, location: "A, B" });
    for (const line of text.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });
  it("includes tasks", () => {
    const task = { id: "t", title: "Move £50", notes: "", due_date: "2027-02-28", due_time: null, repeat: "monthly" as Repeat, repeat_day: 31 };
    const text = buildCalendar({ events: [], tasks: [task, { ...task, id: "u", due_time: "18:00:00", repeat: "none" }] }, now);
    expect(starts(text, "2027-01-01", "2027-04-30")).toEqual(["2027-02-28", "2027-02-28T18:00:00.000Z", "2027-03-31", "2027-04-30"]);
  });
});
