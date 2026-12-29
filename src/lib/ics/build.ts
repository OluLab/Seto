import { addDays, dayOfMonth, TIME_ZONE } from "../dates";
import type { Repeat } from "../recurrence";
import { wallToMs } from "../zone";

export type FeedItems = {
  events: {
    id: string; title: string; notes: string; location: string; all_day: boolean;
    starts_at: string; ends_at: string; repeat: Repeat; repeat_until: string | null; skipped_dates: string[];
  }[];
  tasks: {
    id: string; title: string; notes: string; due_date: string; due_time: string | null;
    repeat: Repeat; repeat_day: number | null;
  }[];
};

// Tells calendar apps when UK clocks change, so repeats stay at the right clock time.
const LONDON = [
  "BEGIN:VTIMEZONE", `TZID:${TIME_ZONE}`,
  "BEGIN:DAYLIGHT", "TZNAME:BST", "TZOFFSETFROM:+0000", "TZOFFSETTO:+0100",
  "DTSTART:19810329T010000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZNAME:GMT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0000",
  "DTSTART:19961027T020000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
  "END:VTIMEZONE",
];

const escape = (text: string) =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .replace(/([,;])/g, "\\$1");
const compact = (text: string) => text.replace(/[-:]/g, "").slice(0, 15);
const utc = (ms: number) => `${compact(new Date(ms).toISOString())}Z`;

/** Lines can be at most 75 bytes. Longer ones continue on the next line after a space. */
function fold(line: string) {
  const lines: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 74) {
      lines.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  return [...lines, current].join("\r\n ");
}

function rule(repeat: Repeat, start: string, day: number, until?: string) {
  if (repeat === "none") return [];
  let text = `RRULE:FREQ=${repeat.toUpperCase()}`;
  // A plain "monthly on the 31st" skips short months. Seto uses their last day, which
  // is "the last of these days that exists".
  const orEarlier = `BYMONTHDAY=${Array.from({ length: day - 27 }, (_, i) => 28 + i).join(",")};BYSETPOS=-1`;
  if (repeat === "monthly") text += day > 28 ? `;${orEarlier}` : `;BYMONTHDAY=${day}`;
  if (repeat === "yearly" && start.slice(5, 10) === "02-29") text += `;BYMONTH=2;${orEarlier}`;
  return [until ? `${text};UNTIL=${until}` : text];
}

export function buildCalendar({ events, tasks }: FeedItems, now: number) {
  const stamp = `DTSTAMP:${utc(now)}`;
  const text = (name: string, value: string) => (value ? [`${name}:${escape(value)}`] : []);
  const zoned = (wall: string) => `;TZID=${TIME_ZONE}:${compact(wall)}`;
  const dated = (date: string) => `;VALUE=DATE:${compact(date)}`;

  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Seto//Seto//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Seto", `X-WR-TIMEZONE:${TIME_ZONE}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
    ...LONDON,
  ];

  for (const e of events) {
    const [startDate, startTime] = e.starts_at.split("T");
    const until = e.repeat_until
      ? e.all_day ? compact(e.repeat_until) : utc(wallToMs(`${e.repeat_until}T23:59:59`))
      : undefined;
    lines.push(
      "BEGIN:VEVENT", `UID:event-${e.id}@seto`, stamp,
      ...(e.all_day
        ? [`DTSTART${dated(startDate)}`, `DTEND${dated(addDays(e.ends_at.slice(0, 10), 1))}`]
        : [`DTSTART${zoned(e.starts_at)}`, `DTEND${zoned(e.ends_at)}`]),
      ...rule(e.repeat, startDate, dayOfMonth(startDate), until),
      ...(e.repeat === "none" ? [] : e.skipped_dates).map(
        (date) => `EXDATE${e.all_day ? dated(date) : zoned(`${date}T${startTime}`)}`,
      ),
      ...text("SUMMARY", e.title), ...text("LOCATION", e.location), ...text("DESCRIPTION", e.notes),
      "END:VEVENT",
    );
  }

  // Tasks go out as events, because Google ignores the calendar format's own tasks.
  // TRANSPARENT stops them marking you as busy.
  for (const t of tasks) {
    lines.push(
      "BEGIN:VEVENT", `UID:task-${t.id}@seto`, stamp,
      ...(t.due_time
        ? [`DTSTART${zoned(`${t.due_date}T${t.due_time}`)}`, "DURATION:PT30M"]
        : [`DTSTART${dated(t.due_date)}`, `DTEND${dated(addDays(t.due_date, 1))}`]),
      ...rule(t.repeat, t.due_date, t.repeat_day ?? dayOfMonth(t.due_date)),
      ...text("SUMMARY", t.title), ...text("DESCRIPTION", t.notes), "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }
  return [...lines, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
