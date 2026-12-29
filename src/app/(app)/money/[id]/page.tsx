import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { GoalActions, GoalButton, LogEntry } from "@/components/money/goal-forms";
import { GoalProgress, PlanText } from "@/components/money/progress";
import { TaskList } from "@/components/tasks/task-item";
import { londonNow } from "@/lib/dates";
import { loadGoals } from "@/lib/goals";
import { card } from "@/lib/styles";
import { createClient, must, requireUser } from "@/lib/supabase/server";
import { byDue, TASK_COLUMNS } from "@/lib/tasks";
import { id as idSchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Savings goal" };

export default function GoalPage({ params }: PageProps<"/money/[id]">) {
  return (
    <>
      <Link href="/money" className="-ml-1 inline-flex min-h-11 items-center gap-1 text-muted">
        <ChevronLeft size={18} aria-hidden="true" />
        Money
      </Link>
      <Suspense fallback={<Loading />}>
        <GoalDetails params={params} />
      </Suspense>
    </>
  );
}

async function GoalDetails({ params }: Pick<PageProps<"/money/[id]">, "params">) {
  await requireUser();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const today = londonNow().date;
  const supabase = await createClient();
  const [goals, log, tasks] = await Promise.all([
    loadGoals(today),
    must(supabase.from("goal_transactions").select("id, amount_pence, date, note").eq("goal_id", id).order("date", { ascending: false }).order("created_at", { ascending: false })),
    must(supabase.from("tasks").select(TASK_COLUMNS).eq("goal_id", id).is("completed_at", null)),
  ]);
  const goal = goals.find((g) => g.id === id);
  if (!goal) notFound();

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <h1 className="min-w-0 text-3xl break-words">{goal.name}</h1>
        <GoalButton goal={goal} />
      </div>
      <section className={`mt-5 p-5 ${card}`}>
        <GoalProgress goal={goal} large />
        <p className="mt-4 text-muted">
          <PlanText goal={goal} />
        </p>
        <GoalActions goalId={goal.id} goalName={goal.name} monthly={goal.plan.monthly} reached={goal.plan.status === "reached"} />
      </section>
      {tasks.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-xl">Savings tasks</h2>
          <TaskList tasks={tasks.toSorted(byDue)} today={today} showDate />
        </section>
      )}
      <section className="mt-8">
        <h2 className="mb-2 text-xl">Log</h2>
        {log.length ? (
          <ul className={card}>
            {log.map((entry) => (
              <LogEntry key={entry.id} entry={entry} />
            ))}
          </ul>
        ) : (
          <p className="text-muted">Nothing logged yet.</p>
        )}
      </section>
    </>
  );
}
