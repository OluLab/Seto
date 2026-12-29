import { formatDate } from "@/lib/dates";
import type { Goal } from "@/lib/goals";
import { formatPence } from "@/lib/money";

export function GoalProgress({ goal, large = false }: { goal: Goal; large?: boolean }) {
  const { plan, saved } = goal;
  return (
    <>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span>
          <b className={`font-display font-semibold ${large ? "text-4xl" : "text-2xl"}`}>{formatPence(saved)}</b>{" "}
          <span className="text-muted">of {formatPence(goal.target_pence)}</span>
        </span>
        <span className="text-muted">{plan.percent}%</span>
      </p>
      <div role="progressbar" aria-label={`${goal.name} saved`} aria-valuenow={plan.percent} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-3 overflow-hidden rounded-full bg-tint">
        <div className="h-full rounded-full bg-amber" style={{ width: `${plan.percent}%` }} />
      </div>
    </>
  );
}

/** What's left, and what to put away to get there in time. */
export function PlanText({ goal }: { goal: Goal }) {
  const { plan } = goal;
  const date = goal.target_date && formatDate(goal.target_date, { day: "numeric", month: "short", year: "numeric" });
  if (plan.status === "reached") return <>You&apos;ve reached it.</>;
  const left = `${formatPence(plan.remaining)} left`;
  if (plan.status === "no-date") return <>{left}. Add a target date to see how much to save.</>;
  if (plan.status === "past") return <>{left}. The target date, {date}, has passed.</>;
  return (
    <>
      {left}. Save <b className="font-medium text-ink">{formatPence(plan.weekly!)} a week</b> or{" "}
      <b className="font-medium text-ink">{formatPence(plan.monthly!)} a month</b> to get there by {date}.
    </>
  );
}
