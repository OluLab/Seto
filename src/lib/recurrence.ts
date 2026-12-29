import { addDays, addMonths, dayOfMonth, diffDays, maxDate } from "./dates";

export type Repeat = "none" | "daily" | "weekly" | "monthly" | "yearly";

type Series = {
  start: string;
  repeat: Repeat;
  /** The day monthly repeats aim for. Defaults to the start date's day. */
  day?: number | null;
  until?: string | null;
  skipped?: string[];
};

// Always counts from the start, never from the previous date. Otherwise the 31st
// would become the 28th in February and stay there.
function nth({ start, repeat, day }: Series, n: number) {
  switch (repeat) {
    case "daily":
      return addDays(start, n);
    case "weekly":
      return addDays(start, n * 7);
    case "monthly":
      return addMonths(start, n, day ?? dayOfMonth(start));
    case "yearly":
      return addMonths(start, n * 12);
    default:
      return start;
  }
}

/** A step number at or just before `date`, so old series don't count from the start. */
function stepNear({ start, repeat }: Series, date: string) {
  const days = diffDays(start, date);
  const length = { none: 1, daily: 1, weekly: 7, monthly: 31, yearly: 366 }[repeat];
  return Math.max(0, Math.floor(days / length) - 1);
}

/** Every date in the series from `from` to `to`, both included. */
export function occurrences(series: Series, from: string, to: string) {
  if (series.repeat === "none") {
    return series.start >= from && series.start <= to ? [series.start] : [];
  }
  const skipped = new Set(series.skipped);
  const last = series.until && series.until < to ? series.until : to;
  const dates: string[] = [];
  for (let n = stepNear(series, from); ; n++) {
    const date = nth(series, n);
    if (date > last) return dates;
    if (date >= from && !skipped.has(date)) dates.push(date);
  }
}

/** Where a repeating task goes when ticked: its next date, skipping any already missed. */
export function nextDue(task: { due: string; repeat: Repeat; day?: number | null }, today: string) {
  if (task.repeat === "none") return null;
  const series = { start: task.due, repeat: task.repeat, day: task.day };
  const from = maxDate(addDays(task.due, 1), today);
  for (let n = stepNear(series, from); ; n++) {
    const date = nth(series, n);
    if (date >= from) return date;
  }
}
