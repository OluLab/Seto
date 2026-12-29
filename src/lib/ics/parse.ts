import ICAL from "ical.js";
import { addDays, TIME_ZONE } from "../dates";
import { isZone, msToWall, toLondon, wallToMs } from "../zone";
import { expandRule, TooMuchWork, type Budget, type Rule } from "./rrule";

export type LinkedEvent = {
  title: string;
  location: string;
  /** UK dates of the first and last day. */
  start_date: string;
  end_date: string;
  /** Exact moments, or null for all-day events. */
  starts_at: string | null;
  ends_at: string | null;
};

export class CalendarError extends Error {}

const MAX_EVENTS = 5000;

// Outlook files often use Windows names for time zones.
const WINDOWS_ZONES: Record<string, string> = {
  "GMT Standard Time": "Europe/London",
  "Greenwich Standard Time": "Atlantic/Reykjavik",
  "W. Europe Standard Time": "Europe/Berlin",
  "Romance Standard Time": "Europe/Paris",
  "Central Europe Standard Time": "Europe/Budapest",
  "Central European Standard Time": "Europe/Warsaw",
  "E. Europe Standard Time": "Europe/Chisinau",
  "GTB Standard Time": "Europe/Bucharest",
  "FLE Standard Time": "Europe/Kiev",
  "Turkey Standard Time": "Europe/Istanbul",
  "W. Central Africa Standard Time": "Africa/Lagos",
  "South Africa Standard Time": "Africa/Johannesburg",
  "Eastern Standard Time": "America/New_York",
  "Central Standard Time": "America/Chicago",
  "Mountain Standard Time": "America/Denver",
  "Pacific Standard Time": "America/Los_Angeles",
  "Arabian Standard Time": "Asia/Dubai",
  "India Standard Time": "Asia/Kolkata",
  "China Standard Time": "Asia/Shanghai",
  "Tokyo Standard Time": "Asia/Tokyo",
  "AUS Eastern Standard Time": "Australia/Sydney",
};

type Zone = { toMs(wall: string): number; toWall(ms: number): string };
const named = (zone: string): Zone => ({
  toMs: (wall) => wallToMs(wall, zone),
  toWall: (ms) => msToWall(ms, zone),
});

/** Finds what a TZID means: a standard name, a Windows name, or rules inside the file. */
function zoneFinder(calendar: ICAL.Component) {
  const cache = new Map<string, Zone>();
  return (tzid: string | undefined): Zone => {
    const key = tzid ?? "";
    let zone = cache.get(key);
    if (!zone) cache.set(key, (zone = find(key)));
    return zone;
  };
  function find(tzid: string): Zone {
    const name = tzid.replace(/^"|"$/g, "");
    if (!name) return named(TIME_ZONE); // "floating": whatever your own clock says
    if (WINDOWS_ZONES[name]) return named(WINDOWS_ZONES[name]);
    // Some apps prefix it, e.g. /freeassociation.sourceforge.net/Europe/London
    const tail = name.split("/").slice(-2).join("/");
    for (const option of [name, tail]) if (isZone(option)) return named(option);

    const rules = calendar
      .getAllSubcomponents("vtimezone")
      .find((c) => c.getFirstPropertyValue("tzid") === name);
    if (!rules) return named(TIME_ZONE);
    const custom = new ICAL.Timezone({ component: rules, tzid: name });
    return {
      toMs(wall) {
        const time = ICAL.Time.fromDateTimeString(wall);
        time.zone = custom;
        return time.toUnixTime() * 1000;
      },
      toWall: (ms) => wallOf(ICAL.Time.fromJSDate(new Date(ms), true).convertToZone(custom)),
    };
  }
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");
const wallOf = (t: ICAL.Time) =>
  `${pad(t.year, 4)}-${pad(t.month)}-${pad(t.day)}T${pad(t.hour)}:${pad(t.minute)}:${pad(t.second)}`;

type Moment = { wall: string; ms: number; allDay: boolean };

function parseFile(text: string) {
  let parsed;
  try {
    parsed = ICAL.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new CalendarError("That link opened, but the calendar in it is damaged.");
  }
  // A file can hold several calendars, in which case each entry is itself an array.
  const list = (typeof parsed[0] === "string" ? [parsed] : parsed) as ConstructorParameters<typeof ICAL.Component>[0][];
  return list.map((entry) => new ICAL.Component(entry)).filter((c) => c.name === "vcalendar");
}

/** Every event between two dates, with repeats written out one by one. */
export function parseCalendar(text: string, from: string, to: string): LinkedEvent[] {
  const events: LinkedEvent[] = [];
  const budget: Budget = { left: 5_000_000 };
  for (const calendar of parseFile(text)) readCalendar(calendar, from, to, events, budget);
  return events;
}

function readCalendar(calendar: ICAL.Component, from: string, to: string, out: LinkedEvent[], budget: Budget) {
  const zoneFor = zoneFinder(calendar);

  function moments(property: ICAL.Property): Moment[] {
    const zone = zoneFor(property.getFirstParameter("tzid") || undefined);
    return property.getValues().flatMap((value: unknown): Moment[] => {
      const time = value instanceof ICAL.Period ? value.start : value;
      if (!(time instanceof ICAL.Time)) return [];
      const wall = wallOf(time);
      if (time.isDate) return [{ wall, ms: Date.parse(`${wall}Z`), allDay: true }];
      if (time.zone === ICAL.Timezone.utcTimezone) return [{ wall, ms: Date.parse(`${wall}Z`), allDay: false }];
      return [{ wall, ms: zone.toMs(wall), allDay: false }];
    });
  }
  const moment = (event: ICAL.Component, name: string) => {
    const property = event.getFirstProperty(name);
    return property ? moments(property)[0] : undefined;
  };
  // Dates that leave the series. Some apps give only the day, even for a timed event.
  const matches = (list: Moment[], at: Moment) =>
    list.some((x) => (x.allDay || at.allDay ? x.wall.slice(0, 10) === at.wall.slice(0, 10) : x.ms === at.ms));

  function length(event: ICAL.Component, start: Moment) {
    const end = moment(event, "dtend");
    if (end) return Math.max(0, end.ms - start.ms);
    const duration = event.getFirstPropertyValue("duration");
    if (duration instanceof ICAL.Duration) return Math.max(0, duration.toSeconds() * 1000);
    return 0;
  }

  function add(event: ICAL.Component, start: Moment, ms: number) {
    // The database rejects null characters and emoji cut in half.
    const text = (name: string) =>
      String(event.getFirstPropertyValue(name) ?? "").replaceAll("\0", "").trim().slice(0, 300).toWellFormed();
    const details = { title: text("summary") || "Untitled", location: text("location") };
    let row: LinkedEvent;
    if (start.allDay) {
      const date = start.wall.slice(0, 10);
      // The file gives the day after the last one; Seto keeps the last day itself.
      const days = Math.max(1, Math.round(ms / 86_400_000));
      row = { ...details, start_date: date, end_date: addDays(date, days - 1), starts_at: null, ends_at: null };
    } else {
      const end = start.ms + ms;
      row = {
        ...details,
        start_date: toLondon(start.ms).date,
        // An event ending at midnight belongs to the day before.
        end_date: toLondon(ms > 0 ? end - 1 : end).date,
        starts_at: new Date(start.ms).toISOString(),
        ends_at: new Date(end).toISOString(),
      };
    }
    if (row.end_date < from || row.start_date > to) return;
    if (out.length >= MAX_EVENTS) throw new CalendarError("That calendar is too big for Seto.");
    out.push(row);
  }

  const all = calendar.getAllSubcomponents("vevent");
  const cancelled = (e: ICAL.Component) => String(e.getFirstPropertyValue("status")).toUpperCase() === "CANCELLED";
  const uid = (e: ICAL.Component) => String(e.getFirstPropertyValue("uid"));

  // Single occurrences that were moved, changed or cancelled.
  const changed = new Map<string, Moment[]>();
  for (const event of all) {
    try {
      const original = moment(event, "recurrence-id");
      if (!original) continue;
      changed.set(uid(event), [...(changed.get(uid(event)) ?? []), original]);
    } catch {
      // Unreadable; the event itself is skipped below.
    }
  }

  for (const event of all) {
    try {
      if (cancelled(event)) continue;
      const start = moment(event, "dtstart");
      if (!start) continue;
      const ms = length(event, start);
      if (event.hasProperty("recurrence-id")) {
        add(event, start, ms);
        continue;
      }

      const property = event.getFirstProperty("dtstart")!;
      const isUtc = (property.getFirstValue() as ICAL.Time).zone === ICAL.Timezone.utcTimezone;
      const zone: Zone = isUtc ? named("UTC") : zoneFor(property.getFirstParameter("tzid") || undefined);
      const at = (wall: string): Moment => ({
        wall,
        allDay: start.allDay,
        ms: start.allDay ? Date.parse(`${wall}Z`) : zone.toMs(wall),
      });

      const dates = new Map<number, Moment>();
      const rules = event.getAllProperties("rrule").map((p) => p.getFirstValue() as ICAL.Recur);
      if (!rules.length) dates.set(start.ms, start);
      // Look back far enough to catch an event that started earlier and is still going.
      const windowStart = addDays(from, -Math.min(366, Math.ceil(ms / 86_400_000) + 1));
      for (const recur of rules) {
        const rule = readRule(recur, start.allDay, zone);
        if (!rule) dates.set(start.ms, start);
        else {
          for (const wall of expandRule(rule, start.wall, windowStart, addDays(to, 1), budget)) {
            const occurrence = at(wall);
            dates.set(occurrence.ms, occurrence);
          }
        }
      }
      for (const extra of event.getAllProperties("rdate").flatMap(moments)) dates.set(extra.ms, extra);

      const removed = [...event.getAllProperties("exdate").flatMap(moments), ...(changed.get(uid(event)) ?? [])];
      for (const occurrence of dates.values()) if (!matches(removed, occurrence)) add(event, occurrence, ms);
    } catch (error) {
      if (error instanceof TooMuchWork) throw new CalendarError("That calendar is too complicated for Seto.");
      if (error instanceof CalendarError) throw error;
      // One broken event shouldn't hide the rest of the calendar.
    }
  }
}

/** Null when it's a kind of rule Seto doesn't expand; the first date still shows. */
function readRule(recur: ICAL.Recur, allDay: boolean, zone: Zone): Rule | null {
  const parts = recur.parts as Record<string, (string | number)[] | undefined>;
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(recur.freq)) return null;
  if (parts.BYWEEKNO || parts.BYYEARDAY || (parts.BYHOUR?.length ?? 0) > 1 || (parts.BYMINUTE?.length ?? 0) > 1) return null;
  const numbers = (name: string) => (parts[name] ?? []).map(Number);

  let until: string | null = null;
  if (recur.until) {
    const wall = wallOf(recur.until);
    // "Until" is usually in UTC. Compare it on the event's own clock, or a summer
    // event's last occurrence would be dropped by an hour.
    if (recur.until.isDate || allDay) until = `${wall.slice(0, 10)}T23:59:59`;
    else until = recur.until.zone === ICAL.Timezone.utcTimezone ? zone.toWall(Date.parse(`${wall}Z`)) : wall;
  }
  return {
    freq: recur.freq,
    interval: recur.interval || 1,
    count: recur.count ?? null,
    until,
    weekStart: (recur.wkst + 5) % 7, // ical.js counts Sunday as 1
    byDay: (parts.BYDAY ?? []).map(String),
    byMonth: numbers("BYMONTH"),
    byMonthDay: numbers("BYMONTHDAY"),
    bySetPos: numbers("BYSETPOS"),
  };
}

