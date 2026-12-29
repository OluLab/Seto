import { PiggyBank } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { Loading } from "@/components/loading";
import { GoalButton } from "@/components/money/goal-forms";
import { GoalProgress, PlanText } from "@/components/money/progress";
import { londonNow } from "@/lib/dates";
import { loadGoals } from "@/lib/goals";
import { formatPence } from "@/lib/money";
import { card } from "@/lib/styles";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Money" };

export default function MoneyPage() {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl">Money</h1>
        <GoalButton />
      </div>
      <Suspense fallback={<Loading />}>
        <Goals />
      </Suspense>
    </>
  );
}

async function Goals() {
  await requireUser();
  const goals = await loadGoals(londonNow().date);
  if (!goals.length) {
    return (
      <EmptyState icon={PiggyBank} title="What are you saving for?">
        Add a goal and Seto works out how much to put away each week or month.
      </EmptyState>
    );
  }
  return (
    <>
      <p className="mt-1 text-muted">{formatPence(goals.reduce((sum, g) => sum + g.saved, 0))} saved in total</p>
      <ul className="mt-5 grid gap-4 md:grid-cols-2">
        {goals.map((goal) => (
          <li key={goal.id}>
            <Link href={`/money/${goal.id}`} className={`block h-full p-5 hover:border-action ${card}`}>
              <h2 className="mb-2 text-lg break-words">{goal.name}</h2>
              <GoalProgress goal={goal} />
              <p className="mt-3 text-muted">
                <PlanText goal={goal} />
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
