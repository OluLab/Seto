// Calendar dates as "YYYY-MM-DD" text. They have no time or time zone, so there's
// nothing for a clock change to shift. Anything involving exact moments is in zone.ts.

export const TIME_ZONE = "Europe/London";
const DAY = 86_400_000;

const parts = (iso: string) => iso.split("-").map(Number) as [number, number, number];
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = toMs(value);
  return !Number.isNaN(ms) && fromMs(ms) === value;
}

/** Today's date and time in the UK, wherever the code or the phone happens to be. */
export function londonNow(now = new Date()) {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    dateStyle: "short",
    timeStyle: "short",
  }).formatToParts(now);
  const get = (type: string) => f.find((p) => p.type === type)!.value;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}

export const addDays = (iso: string, days: number) => fromMs(toMs(iso) + days * DAY);
export const diffDays = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / DAY);
export const dayOfMonth = (iso: string) => parts(iso)[2];
export const minDate = (a: string, b: string) => (a < b ? a : b);
export const maxDate = (a: string, b: string) => (a > b ? a : b);

/** Moves by whole months, aiming for `day` and using the last day in shorter months. */
export function addMonths(iso: string, months: number, day = dayOfMonth(iso)) {
  const [y, m] = parts(iso);
  const lastDay = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return fromMs(Date.UTC(y, m - 1 + months, Math.min(day, lastDay)));
}

/** Monday = 0, Sunday = 6. */
export const weekday = (iso: string) => (new Date(toMs(iso)).getUTCDay() + 6) % 7;
export const startOfWeek = (iso: string) => addDays(iso, -weekday(iso));
export const startOfMonth = (iso: string) => `${iso.slice(0, 8)}01`;
export const weekDays = (iso: string) =>
  Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(iso), i));

/** Whole weeks covering the month, Monday first. */
export function monthGrid(iso: string) {
  const first = startOfWeek(startOfMonth(iso));
  const last = addDays(addMonths(startOfMonth(iso), 1), -1);
  const weeks = Math.ceil((diffDays(first, last) + 1) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i));
}

export function formatDate(iso: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(toMs(iso));
}

export function friendlyDate(iso: string, today: string) {
  const days = diffDays(today, iso);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return formatDate(iso, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(iso.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }),
  });
}
