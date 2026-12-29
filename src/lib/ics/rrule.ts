// Expands the repeat rules found in calendar files (RFC 5545).
//
// ical.js can do this too, but it loops forever on rules that never match, such as
// "daily, on 30 February". Files come from outside, so that would let a bad link hang
// the server. This version walks one day, week, month or year at a time and always
// stops at the end of the window.

const DAY = 86_400_000;
const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

export type Rule = {
  freq: string;
  interval: number;
  count: number | null;
  /** Last allowed clock time, "YYYY-MM-DDTHH:mm:ss", in the event's own zone. */
  until: string | null;
  weekStart: number; // Monday = 0
  byDay: string[];
  byMonth: number[];
  byMonthDay: number[];
  bySetPos: number[];
};

/** Shared by every rule in a file, so many slow rules can't add up. */
export type Budget = { left: number };
export class TooMuchWork extends Error {}

const epochDay = (y: number, m: number, d: number) => Date.UTC(y, m, d) / DAY;
const weekdayOf = (day: number) => (((day + 3) % 7) + 7) % 7; // 1 Jan 1970 was a Thursday
const iso = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

export function expandRule(rule: Rule, start: string, from: string, to: string, budget: Budget) {
  const [date, time] = start.split("T");
  const first = Date.parse(`${date}T00:00:00Z`) / DAY;
  const fromDay = Date.parse(`${from}T00:00:00Z`) / DAY;
  const toDay = Date.parse(`${to}T00:00:00Z`) / DAY;
  const begin = new Date(first * DAY);
  const [y, m, d] = [begin.getUTCFullYear(), begin.getUTCMonth(), begin.getUTCDate()];
  const step = Math.max(1, rule.interval);
  const wanted = rule.byDay.flatMap((value) => {
    const match = value.match(/^([+-]?\d+)?(MO|TU|WE|TH|FR|SA|SU)$/);
    return match ? [{ nth: Number(match[1] ?? 0), day: WEEKDAYS.indexOf(match[2]) }] : [];
  });

  /** Does `day` fit BYDAY, where "2TU" counts within first..end? */
  const fitsDay = (day: number, start: number, end: number) =>
    wanted.some(({ nth, day: w }) => {
      if (weekdayOf(day) !== w) return false;
      if (nth === 0) return true;
      return nth > 0
        ? Math.floor((day - start) / 7) + 1 === nth
        : Math.floor((end - 1 - day) / 7) + 1 === -nth;
    });
  const fitsMonth = (day: number) =>
    !rule.byMonth.length || rule.byMonth.includes(new Date(day * DAY).getUTCMonth() + 1);
  const fitsMonthDay = (day: number) => {
    const t = new Date(day * DAY);
    const length = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    return rule.byMonthDay.some((n) => (n > 0 ? n : length + n + 1) === t.getUTCDate());
  };

  /** All matching days in period `n`, and the day that period begins. */
  function period(n: number): [begins: number, days: number[]] {
    const k = n * step;
    switch (rule.freq) {
      case "DAILY": {
        const day = first + k;
        const ok =
          fitsMonth(day) &&
          (!rule.byMonthDay.length || fitsMonthDay(day)) &&
          (!wanted.length || wanted.some((w) => w.day === weekdayOf(day)));
        return [day, ok ? [day] : []];
      }
      case "WEEKLY": {
        const begins = first - ((weekdayOf(first) - rule.weekStart + 7) % 7) + k * 7;
        const days = wanted.length ? wanted.map((w) => w.day) : [weekdayOf(first)];
        return [begins, range(begins, begins + 7).filter((x) => days.includes(weekdayOf(x)) && fitsMonth(x))];
      }
      case "MONTHLY": {
        const begins = epochDay(y, m + k, 1);
        const end = epochDay(y, m + k + 1, 1);
        if (!fitsMonth(begins)) return [begins, []];
        return [
          begins,
          range(begins, end).filter((x) =>
            wanted.length || rule.byMonthDay.length
              ? (!wanted.length || fitsDay(x, begins, end)) && (!rule.byMonthDay.length || fitsMonthDay(x))
              : x === begins + d - 1,
          ),
        ];
      }
      default: {
        const begins = epochDay(y + k, 0, 1);
        const end = epochDay(y + k + 1, 0, 1);
        const plain = !wanted.length && !rule.byMonthDay.length;
        return [
          begins,
          range(begins, end).filter((x) => {
            const t = new Date(x * DAY);
            if (rule.byMonth.length ? !fitsMonth(x) : plain && t.getUTCMonth() !== m) return false;
            if (plain) return t.getUTCDate() === d;
            if (rule.byMonthDay.length && !fitsMonthDay(x)) return false;
            if (!wanted.length) return true;
            return rule.byMonth.length
              ? fitsDay(x, epochDay(y + k, t.getUTCMonth(), 1), epochDay(y + k, t.getUTCMonth() + 1, 1))
              : fitsDay(x, begins, end);
          }),
        ];
      }
    }
  }

  // Without COUNT the past can be skipped. With it, every occurrence has to be counted.
  const span = { DAILY: 1, WEEKLY: 7, MONTHLY: 31, YEARLY: 366 }[rule.freq]! * step;
  let n = rule.count === null ? Math.max(0, Math.floor((fromDay - first) / span) - 1) : 0;
  const cost = { DAILY: 1, WEEKLY: 7, MONTHLY: 31, YEARLY: 366 }[rule.freq]!;
  const found: string[] = [];
  let seen = 0;
  for (; ; n++) {
    if ((budget.left -= cost) < 0) throw new TooMuchWork();
    const [begins, all] = period(n);
    if (begins > toDay) return found;
    const days = rule.bySetPos.length
      ? all.filter((_, i) => rule.bySetPos.includes(i + 1) || rule.bySetPos.includes(i - all.length))
      : all;
    for (const day of days) {
      if (day < first) continue;
      const wall = `${iso(day)}T${time}`;
      if (rule.until && wall > rule.until) return found;
      if (rule.count !== null && ++seen > rule.count) return found;
      if (day >= fromDay && day <= toDay) found.push(wall);
    }
  }
}
