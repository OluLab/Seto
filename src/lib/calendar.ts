import type { Tables } from "./database.types";
import { addDays, diffDays, formatDate } from "./dates";
import { occurrences, type Repeat } from "./recurrence";
import type { TaskRow } from "./tasks";
import { toLondon } from "./zone";

export type EventRow = Tables<"events">;

/** One thing in one place on the calendar: an event, a task, or something from a linked calendar. */
export type CalendarItem = {
  key: string;
  title: string;
  location: string;
  colour: string;
  startDate: string;
  endDate: string;
  /** Minutes after midnight UK time, or null for all day. */
  start: number | null;
  end: number | null;
} & ({ kind: "event"; event: EventRow } | { kind: "task"; task: TaskRow } | { kind: "external"; calendar: string });

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function eventItems(rows: EventRow[], from: string, to: string): CalendarItem[] {
  return rows.flatMap((event) => {
    const start = event.starts_at.slice(0, 10);
    const length = diffDays(start, event.ends_at.slice(0, 10));
    const series = { start, repeat: event.repeat as Repeat, until: event.repeat_until, skipped: event.skipped_dates };
    // Look back by the event's length to catch one that began earlier and is still on.
    return occurrences(series, addDays(from, -length), to).map((date) => ({
      kind: "event" as const,
      key: `${event.id} ${date}`,
      title: event.title,
      location: event.location,
      colour: "lavender",
      startDate: date,
      endDate: addDays(date, length),
      start: event.all_day ? null : minutes(event.starts_at.slice(11)),
      end: event.all_day ? null : minutes(event.ends_at.slice(11)),
      event,
    }));
  });
}

export function taskItems(rows: TaskRow[], from: string, to: string): CalendarItem[] {
  return rows.flatMap((task) => {
    if (!task.due_date) return [];
    const series = { start: task.due_date, repeat: task.repeat as Repeat, day: task.repeat_day };
    const start = task.due_time ? minutes(task.due_time) : null;
    return occurrences(series, from, to).map((date) => ({
      kind: "task" as const,
      key: `${task.id} ${date}`,
      title: task.title,
      location: "",
      colour: task.categories?.colour ?? "grey",
      startDate: date,
      endDate: date,
      start,
      end: start,
      task,
    }));
  });
}

type ExternalRow = Tables<"external_events"> & { calendar_links: { name: string; colour: string } };
export function externalItems(rows: ExternalRow[]): CalendarItem[] {
  return rows.map((row) => {
    const start = row.starts_at ? toLondon(row.starts_at) : null;
    const end = row.ends_at ? toLondon(row.ends_at) : null;
    return {
      kind: "external",
      key: row.id,
      title: row.title,
      location: row.location,
      colour: row.calendar_links.colour,
      startDate: row.start_date,
      endDate: row.end_date,
      start: start && start.minutes,
      // The last day is the day before when something ends at midnight, so that's 24:00.
      end: end && (end.date > row.end_date ? 1440 : end.minutes),
      calendar: row.calendar_links.name,
    };
  });
}

export const byTime = (a: CalendarItem, b: CalendarItem) =>
  a.startDate.localeCompare(b.startDate) || (a.start ?? -1) - (b.start ?? -1) || a.title.localeCompare(b.title);

/** Everything on one day, all-day first, then by time. */
export function on(items: CalendarItem[], day: string) {
  // On its later days, an event has been going since midnight.
  const from = (i: CalendarItem) => (i.startDate < day ? -1 : (i.start ?? -1));
  return items
    .filter((i) => i.startDate <= day && i.endDate >= day)
    .sort((a, b) => from(a) - from(b) || a.title.localeCompare(b.title));
}

/** Drawn along the top of the week: all-day events, and ones lasting a day or more. */
export const isBanner = (i: CalendarItem) =>
  i.start === null || diffDays(i.startDate, i.endDate) * 1440 + i.end! - i.start >= 1440;

/** The time to show on a given day, like "09:00 – 10:30" or "until 11:00". */
export function timeLabel(item: CalendarItem, day: string) {
  if (item.start === null || item.end === null) return "All day";
  const starts = item.startDate === day;
  const ends = item.endDate === day;
  const end = clock(item.end % 1440);
  if (starts && ends) return item.end > item.start ? `${clock(item.start)} – ${end}` : clock(item.start);
  if (starts) return `from ${clock(item.start)}`;
  return ends ? `until ${end}` : "All day";
}

export function whenLabel(item: CalendarItem) {
  const date = (iso: string) => formatDate(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  if (item.startDate === item.endDate) {
    return item.start === null ? date(item.startDate) : `${date(item.startDate)}, ${timeLabel(item, item.startDate)}`;
  }
  const time = (m: number | null) => (m === null ? "" : `, ${clock(m % 1440)}`);
  return `${date(item.startDate)}${time(item.start)} – ${date(item.endDate)}${time(item.end)}`;
}

export type Block = { item: CalendarItem; top: number; height: number; column: number; columns: number };

/** Places one day's timed items side by side where they overlap. Sizes are in minutes. */
export function layoutDay(items: CalendarItem[], day: string): Block[] {
  const blocks = on(items, day)
    .filter((i) => !isBanner(i))
    .map((item) => {
      const top = Math.min(item.startDate === day ? item.start! : 0, 1410);
      const end = item.endDate === day ? item.end! : 1440;
      // Short things still need room for their title.
      return { item, top, height: Math.min(Math.max(end - top, 30), 1440 - top), column: 0, columns: 1 };
    })
    .sort((a, b) => a.top - b.top || b.height - a.height);

  let group: Block[] = [];
  let groupEnd = 0;
  const finish = () => {
    const columns = Math.max(0, ...group.map((b) => b.column + 1));
    group.forEach((b) => (b.columns = columns));
  };
  for (const block of blocks) {
    if (block.top >= groupEnd) {
      finish();
      group = [];
    }
    const taken = new Set(group.filter((b) => b.top + b.height > block.top).map((b) => b.column));
    while (taken.has(block.column)) block.column++;
    group.push(block);
    groupEnd = Math.max(groupEnd, block.top + block.height);
  }
  finish();
  return blocks;
}
