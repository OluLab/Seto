import { addMonths, diffDays } from "./dates";

export type SavingsPlan = {
  remaining: number;
  /** 0 to 100, rounded down so it only says 100 when you're really there. */
  percent: number;
  status: "reached" | "no-date" | "past" | "on-track";
  weekly?: number;
  monthly?: number;
};

/**
 * Splits what's left into equal payments starting today, with the last one before the
 * target date. Rounds up to the penny: rounding down would leave you short.
 */
export function savingsPlan(goal: { target: number; saved: number; date: string | null }, today: string): SavingsPlan {
  const remaining = Math.max(0, goal.target - goal.saved);
  const percent = Math.min(100, Math.floor((goal.saved * 100) / goal.target));
  if (remaining === 0) return { remaining, percent, status: "reached" };
  if (!goal.date) return { remaining, percent, status: "no-date" };

  const days = diffDays(today, goal.date);
  if (days < 0) return { remaining, percent, status: "past" };

  const weeks = Math.max(1, Math.ceil(days / 7));
  let months = 1;
  while (addMonths(today, months) < goal.date) months++;
  return {
    remaining,
    percent,
    status: "on-track",
    weekly: Math.ceil(remaining / weeks),
    monthly: Math.ceil(remaining / months),
  };
}
